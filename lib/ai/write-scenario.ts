/**
 * Step 4b, write scenario (MODEL, R-GEN-01), and step 4c, quality check
 * (RULE, R-QC-01), with the deterministic fallback (R-PERF-01).
 *
 * The model sees only the template's skill, level, title, body and prompt(s)
 * with slots shown as {slot}, the allowed values, the learner's team type and
 * the previous signature. Never options, points, the key, or anything the
 * learner typed (R-GEN-01, R-PRIV-01).
 */
import { LEVEL_NAMES, SKILL_NAMES, type Slots, type Template } from "../content/schema";
import { qualityCheck, type QcResult } from "../engine/qc";
import {
  allowedValues,
  extractJsonObject,
  fillTemplate,
  neededSlots,
  randomSlotValues,
  slotSignature,
  validateSlotValues,
  type AllowedValues,
  type Sender,
  type SlotValues,
} from "../engine/slots";
import type { EventInput } from "../events";
import { ModelUnavailableError, readPrompt, type ModelCaller, type ModelRequest } from "./model";

export const SCENARIO_BUDGET_MS = 3000;

export interface WriteScenarioInput {
  userId: string | null;
  template: Template;
  slots: Slots;
  teamType: string;
  previousSignature: string | null;
  learnerName: string;
  model: ModelCaller;
  log: (e: EventInput) => Promise<void>;
  random?: () => number;
  budgetMs?: number;
}

export interface WrittenScenario {
  values: SlotValues;
  signature: string;
  source: "model" | "fallback";
  filled: Template;
  sender: Sender;
  qc: QcResult;
  elapsedMs: number;
  fallbackReason?: string;
}

/** The exact text sent to the model for step 4b. Exported so tests can inspect it (RT-PRIV-01). */
export function buildScenarioRequest(t: Template, allowed: AllowedValues, teamType: string, previousSignature: string | null): string {
  const prompts = t.format === "branch" ? t.steps.map((s, i) => `Step ${i + 1}: ${s.prompt}`).join("\n") : t.prompt;
  return [
    `Skill: ${SKILL_NAMES[t.skill]} (${LEVEL_NAMES[t.level]})`,
    `Title: ${t.title}`,
    `Channel: ${t.channel}`,
    ...(t.subject ? [`Email subject: ${t.subject}`] : []),
    `Message from: ${t.from === "self" ? "the learner (a note to self)" : `{${t.from}}`}`,
    `Scenario: ${t.body}`,
    `Question: ${prompts}`,
    `Learner's team type: ${teamType}`,
    "",
    "Allowed values (choose exactly one per placeholder):",
    JSON.stringify(allowed, null, 2),
    "",
    `Previous combination: ${previousSignature ?? "none"}`,
  ].join("\n");
}

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ModelUnavailableError("timeout")), Math.max(0, ms));
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

export async function writeScenario(input: WriteScenarioInput): Promise<WrittenScenario> {
  const { template: t, slots, userId, log } = input;
  const random = input.random ?? Math.random;
  const budget = input.budgetMs ?? SCENARIO_BUDGET_MS;
  const started = Date.now();
  const remaining = () => budget - (Date.now() - started);
  const needed = neededSlots(t);
  const allowed = allowedValues(t, slots, input.teamType);

  const finish = async (values: SlotValues, source: "model" | "fallback", tryNo: number) => {
    const { filled, sender } = fillTemplate(t, values, slots, input.learnerName);
    const qc = qualityCheck(filled, t, { chatTools: slots.chatTools });
    await log({
      userId,
      step: "s4c",
      tag: "RULE",
      ruleId: "R-QC-01",
      payload: { templateId: t.id, source, try: tryNo, passed: qc.passed, checks: qc.checks, problems: qc.problems },
    });
    return { values, filled, sender, qc };
  };

  let fallbackReason = "no-attempt";
  let ruleForFallback: "R-PERF-01" | "R-GEN-01" | "R-QC-01" = "R-PERF-01";
  const system = readPrompt("write-scenario");
  const user = buildScenarioRequest(t, allowed, input.teamType, input.previousSignature);

  // Up to two model tries (R-QC-01: regenerate once), always inside the 3 s budget (R-PERF-01).
  for (let tryNo = 1; tryNo <= 2; tryNo++) {
    const timeLeft = remaining() - 250; // keep time to fill, check and save
    if (timeLeft < 400) {
      fallbackReason = tryNo === 1 ? "no time budget" : fallbackReason;
      break;
    }
    const req: ModelRequest = { system, user, maxTokens: 1024, timeoutMs: Math.min(2400, timeLeft) };
    try {
      const res = await withDeadline(input.model(req), req.timeoutMs);
      const parsed = extractJsonObject(res.text);
      const checked = validateSlotValues(parsed, allowed);
      const base = { templateId: t.id, try: tryNo, latencyMs: res.latencyMs, inputTokens: res.inputTokens, outputTokens: res.outputTokens, model: res.model };
      if (!checked.ok) {
        fallbackReason = `rejected model output: ${checked.reason}`;
        ruleForFallback = "R-GEN-01";
        await log({ userId, step: "s4b", tag: "MODEL", ruleId: "R-GEN-01", payload: { ...base, outcome: "rejected", reason: checked.reason } });
        continue;
      }
      const sig = slotSignature(checked.values, needed);
      if (input.previousSignature && sig === input.previousSignature) {
        fallbackReason = "model repeated the previous slot signature";
        ruleForFallback = "R-GEN-01";
        await log({ userId, step: "s4b", tag: "MODEL", ruleId: "R-GEN-01", payload: { ...base, outcome: "rejected", reason: "same signature as last time" } });
        continue;
      }
      await log({ userId, step: "s4b", tag: "MODEL", ruleId: "R-GEN-01", payload: { ...base, outcome: "accepted", slotValues: checked.values } });
      const done = await finish(checked.values, "model", tryNo);
      if (done.qc.passed) return { ...done, signature: sig, source: "model", elapsedMs: Date.now() - started };
      fallbackReason = `quality check failed: ${done.qc.problems.join("; ")}`;
      ruleForFallback = "R-QC-01";
    } catch (e) {
      const reason = e instanceof ModelUnavailableError ? e.reason : "api-error";
      fallbackReason = reason;
      ruleForFallback = "R-PERF-01";
      await log({
        userId,
        step: "s4b",
        tag: "MODEL",
        ruleId: "R-PERF-01",
        payload: { templateId: t.id, try: tryNo, outcome: "failed", reason, elapsedMs: Date.now() - started },
      });
      // A timeout or missing credentials won't get better on a second try.
      if (reason === "timeout" || reason === "no-credentials") break;
    }
  }

  // Deterministic fallback: random allowed values, new signature where possible.
  const values = randomSlotValues(allowed, random, input.previousSignature);
  const done = await finish(values, "fallback", 0);
  if (!done.qc.passed) throw new Error(`Template ${t.id} fails its quality check even with fallback slots: ${done.qc.problems.join("; ")}`);
  await log({
    userId,
    step: "s4b",
    tag: "MODEL",
    ruleId: ruleForFallback,
    payload: { templateId: t.id, outcome: "fallback", reason: fallbackReason, slotValues: values, elapsedMs: Date.now() - started },
  });
  return { ...done, signature: slotSignature(values, needed), source: "fallback", elapsedMs: Date.now() - started, fallbackReason };
}
