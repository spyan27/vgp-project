/**
 * The challenge loop's server side: start (steps 3, 4a, 4b, 4c), show the
 * scenario, branching follow-up, timeout and retry (step 5, R-RESP-01).
 * Scoring and progress are in attempt.ts.
 */
import { prisma } from "../db";
import { getContent } from "../content/load";
import type { Level, Skill, Template } from "../content/schema";
import { fillTemplate, type SlotValues } from "../engine/slots";
import { logEvent, type EventInput } from "../events";
import { fromJson, toJson } from "../json";
import { TIME_LIMIT_SECONDS } from "../types";
import { anthropicCaller, type ModelCaller } from "../ai/model";
import { writeScenario } from "../ai/write-scenario";
import { claudePlay, type PlayResult, type PlayView } from "../ai/play";
import { planNext, type PlanResult } from "./plan";
import { nextRoundSlot, previousMixSkill } from "./mix";
import { optionOrder, seededShuffle } from "../engine/shuffle";

export { optionOrder, seededShuffle };

export interface Deps {
  model: ModelCaller;
  log: (e: EventInput) => Promise<void>;
  random: () => number;
  now: () => Date;
}
export const defaultDeps = (): Deps => ({ model: anthropicCaller, log: logEvent, random: Math.random, now: () => new Date() });

/** Grace period for network latency when the server enforces the 120 s limit. */
export const TIME_GRACE_SECONDS = 5;

export type StartResult = { ok: true; scenarioId: string; source: "model" | "fallback"; elapsedMs: number } | Extract<PlanResult, { ok: false }>;

/** `requested`: a unit the learner chose from the path, or `{ mode: "mix" }` for the Mix tab; omitted, the engine picks (R-SEL-01). */
export async function startChallenge(userId: string, requested?: { skill?: string; level?: number } | { mode: "mix" }, deps: Deps = defaultDeps()): Promise<StartResult> {
  const mix = !!requested && "mode" in requested;
  const plan = await planNext(userId, mix ? { mode: "mix", previousSkill: await previousMixSkill(userId) } : (requested as { skill?: string; level?: number } | undefined), deps.random);
  if (!plan.ok) return plan;
  const slot = mix ? await nextRoundSlot(userId) : null;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const previous = await prisma.scenarioInstance.findFirst({ where: { userId, templateId: plan.template.id }, orderBy: { createdAt: "desc" } });
  const content = getContent();
  const written = await writeScenario({
    userId,
    template: plan.template,
    slots: content.slots,
    teamType: user.teamType,
    previousSignature: previous?.slotSignature ?? null,
    learnerName: user.firstName,
    model: deps.model,
    log: deps.log,
    random: deps.random,
  });
  const si = await prisma.scenarioInstance.create({
    data: {
      userId,
      templateId: plan.template.id,
      contentVersion: content.version,
      slotValues: toJson(written.values),
      slotSignature: written.signature,
      source: written.source,
      qcPassed: written.qc.passed,
      servedAt: deps.now(),
      ...(slot ? { mode: "mix", roundId: slot.roundId, roundIndex: slot.roundIndex } : {}),
    },
  });
  if (slot) await deps.log({ userId, step: "s3", tag: "RULE", ruleId: "R-SEL-04", payload: { mode: "mix", scenarioId: si.id, roundId: slot.roundId, roundIndex: slot.roundIndex, newRound: slot.newRound } });
  return { ok: true, scenarioId: si.id, source: written.source, elapsedMs: written.elapsedMs };
}

/** Deterministic shuffle seeded by the scenario id, never equal to the correct order. */
export function tileOrder(ids: string[], correct: string[], seed: string): string[] {
  const a = seededShuffle(ids, seed);
  if (a.join() === correct.join()) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

/** Build a reply as the learner sees it: part labels in order, and the tiles in an order seeded by the scenario (stable on reload). */
export function buildBank(t: Extract<Template, { format: "build" }>, seed: string) {
  return { blanks: t.blanks.map((b) => ({ id: b.id, label: b.label })), tiles: seededShuffle(t.tiles, seed).map((x) => ({ id: x.id, text: x.text })) };
}

/** What the browser sees: text and ids only. No points, rationale, best answer or follow-ups. */
export interface ScenarioView {
  scenarioId: string;
  templateId: string;
  skill: Skill;
  level: Level;
  format: Template["format"];
  title: string;
  channel: string;
  stakes: string;
  sender: { name: string; role: string };
  body: string;
  /** Email subject line, when the template has one. */
  subject?: string;
  prompt?: string;
  options?: { id: string; text: string }[];
  items?: { id: string; text: string }[];
  steps?: { prompt: string; options: { id: string; text: string }[] }[];
  /** Build a reply: the parts to fill, in order, and the tile bank (shuffled by scenario). */
  blanks?: { id: string; label: string }[];
  tiles?: { id: string; text: string }[];
  secondsLeft: number;
  timeLimit: number;
  scored: boolean;
  /** Where the learner came from: the lesson path, or a Mix round (links lead back there). */
  mode: "path" | "mix";
  /** "Let Claude play" button (demo feature flag). */
  claudePlayer: boolean;
}

/**
 * Demo feature flag: CLAUDE_PLAYER=true shows "Let Claude play". In production
 * it is limited to the demo learner, so real pilot learners never see it.
 */
export function claudePlayerEnabled(user: { isDemo: boolean }, env: NodeJS.ProcessEnv = process.env): boolean {
  return env.CLAUDE_PLAYER === "true" && (env.NODE_ENV !== "production" || user.isDemo);
}

export async function loadScenario(userId: string, scenarioId: string) {
  const si = await prisma.scenarioInstance.findFirst({ where: { id: scenarioId, userId }, include: { attempts: true } });
  if (!si) return null;
  const template = getContent().templates.find((t) => t.id === si.templateId);
  if (!template) return null;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const values = fromJson<SlotValues>(si.slotValues, {});
  const display = fillTemplate(template, values, getContent().slots, user.firstName);
  return { si, template, user, values, display };
}

export async function getScenarioView(userId: string, scenarioId: string, now = new Date()): Promise<ScenarioView | null> {
  const l = await loadScenario(userId, scenarioId);
  if (!l) return null;
  const t = l.display.filled;
  const elapsed = (now.getTime() - l.si.servedAt.getTime()) / 1000;
  const view: ScenarioView = {
    scenarioId,
    templateId: t.id,
    skill: t.skill,
    level: t.level,
    format: t.format,
    title: t.title,
    channel: t.channel,
    stakes: t.stakes,
    sender: l.display.sender,
    body: t.body,
    ...(t.subject ? { subject: t.subject } : {}),
    secondsLeft: Math.max(0, Math.round(TIME_LIMIT_SECONDS - elapsed)),
    timeLimit: TIME_LIMIT_SECONDS,
    scored: l.si.attempts.length > 0,
    mode: l.si.mode === "mix" ? "mix" : "path",
    claudePlayer: claudePlayerEnabled(l.user),
  };
  if (t.format === "mc") Object.assign(view, { prompt: t.prompt, options: optionOrder(t.options, scenarioId).map((o) => ({ id: o.id, text: o.text })) });
  if (t.format === "order") {
    const byId = new Map(t.items.map((i) => [i.id, i]));
    view.prompt = t.prompt;
    view.items = tileOrder(t.items.map((i) => i.id), t.correct, scenarioId).map((id) => ({ id, text: byId.get(id)!.text }));
  }
  if (t.format === "branch") view.steps = t.steps.map((s, i) => ({ prompt: s.prompt, options: optionOrder(s.options, `${scenarioId}:${i}`).map((o) => ({ id: o.id, text: o.text })) }));
  if (t.format === "build") Object.assign(view, { prompt: t.prompt, ...buildBank(t, scenarioId) });
  return view;
}

/** Branching: the "what happened next" text for a step-1 choice. */
export async function branchFollowUp(userId: string, scenarioId: string, optionId: string): Promise<{ ok: true; after: string } | { ok: false; error: string }> {
  const l = await loadScenario(userId, scenarioId);
  if (!l || l.display.filled.format !== "branch") return { ok: false, error: "That challenge isn’t available. Head back to the path." };
  const o = l.display.filled.steps[0].options.find((x) => x.id === optionId);
  if (!o) {
    await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, blank: true, step: 1 } });
    return { ok: false, error: "Pick an option to continue." };
  }
  await logEvent({ userId, step: "resp", tag: "INPUT", payload: { scenarioId, step: 1, choice: optionId } });
  return { ok: true, after: o.after ?? "" };
}

/** R-RESP-01: the timer ran out. Not scored; no attempt; a retry is offered. */
export async function recordTimeout(userId: string, scenarioId: string) {
  const si = await prisma.scenarioInstance.findFirst({ where: { id: scenarioId, userId } });
  if (!si) return;
  await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, timedOut: true, limitSeconds: TIME_LIMIT_SECONDS, scored: false } });
}

/** R-RESP-01: retry the same scenario with a fresh timer. */
export async function retryScenario(userId: string, scenarioId: string, now = new Date()): Promise<boolean> {
  const si = await prisma.scenarioInstance.findFirst({ where: { id: scenarioId, userId }, include: { attempts: true } });
  if (!si || si.attempts.length) return false;
  await prisma.scenarioInstance.update({ where: { id: si.id }, data: { servedAt: now } });
  await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, retry: true, sameScenario: true } });
  return true;
}

/**
 * "Let Claude play": Claude answers one step from the learner's view only.
 * The scenario is marked claudeAssisted so the attempt is recorded as
 * answeredBy "claude" and left out of the pilot metrics.
 */
export async function claudePick(userId: string, scenarioId: string, step1Choice: string | null, deps: Deps = defaultDeps()): Promise<PlayResult> {
  const l = await loadScenario(userId, scenarioId);
  if (!l || l.si.attempts.length) return { ok: false, message: "That challenge isn’t available. Head back to the path." };
  if (!claudePlayerEnabled(l.user)) return { ok: false, message: "Claude can’t play here." };
  // The model gets the scenario with the learner's name as {name} (R-PRIV-01), in the same order the learner sees.
  const { filled: t, sender } = fillTemplate(l.template, l.values, getContent().slots, "{name}");
  const common = { templateId: t.id, title: t.title, channel: t.channel, stakes: t.stakes, sender, body: t.body };
  let view: PlayView;
  if (t.format === "mc") {
    view = { ...common, kind: "pick", question: t.prompt, choices: optionOrder(t.options, scenarioId).map((o) => ({ id: o.id, text: o.text })) };
  } else if (t.format === "order") {
    const byId = new Map(t.items.map((i) => [i.id, i]));
    view = { ...common, kind: "order", question: t.prompt, choices: tileOrder(t.items.map((i) => i.id), t.correct, scenarioId).map((id) => ({ id, text: byId.get(id)!.text })) };
  } else if (t.format === "build") {
    const bank = buildBank(t, scenarioId);
    view = { ...common, kind: "build", question: t.prompt, blanks: bank.blanks, choices: bank.tiles };
  } else {
    const n = step1Choice ? 1 : 0;
    const after = step1Choice ? t.steps[0].options.find((o) => o.id === step1Choice)?.after : undefined;
    if (step1Choice && after === undefined) return { ok: false, message: "Pick step 1 first." };
    view = {
      ...common,
      kind: "pick",
      question: t.steps[n].prompt,
      choices: optionOrder(t.steps[n].options, `${scenarioId}:${n}`).map((o) => ({ id: o.id, text: o.text })),
      step: { number: (n + 1) as 1 | 2, ...(after ? { after } : {}) },
    };
  }
  if (!l.si.claudeAssisted) await prisma.scenarioInstance.update({ where: { id: l.si.id }, data: { claudeAssisted: true } });
  return claudePlay({ userId, scenarioId, view, learnerName: l.user.firstName, model: deps.model, log: deps.log });
}
