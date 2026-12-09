/**
 * "Let Claude play" (demo feature flag, CLAUDE.md §14). Claude answers a
 * challenge from exactly what the learner sees: the situation, the question
 * and the choices with their ids, in display order. It never sees points, the
 * keyed answer, the rationale, or any learner data (R-GEN-01, R-PRIV-01); the
 * learner's name is sent as the placeholder {name}. Its answer goes through
 * the normal response check and is scored from the key like any other
 * (R-SCORE-01). Model output is untrusted: ids are validated here.
 */
import { extractJsonObject } from "../engine/slots";
import type { EventInput } from "../events";
import { ModelUnavailableError, readPrompt, type ModelCaller } from "./model";

export const PLAY_TIMEOUT_MS = 10_000;
export const MAX_REASON_CHARS = 200;

/** The learner-visible view of one step of a challenge, as sent to the model. */
export interface PlayView {
  templateId: string;
  title: string;
  channel: string;
  stakes: string;
  sender: { name: string; role: string };
  body: string;
  kind: "pick" | "order" | "build";
  question: string;
  choices: { id: string; text: string }[];
  /** Build a reply: the parts to fill, in order. */
  blanks?: { id: string; label: string }[];
  /** Two-step challenges: which step, and what happened after step 1. */
  step?: { number: 1 | 2; after?: string };
}

/** The exact text sent to the model. Exported so tests can inspect it (RT-PRIV-01). */
export function buildPlayRequest(v: PlayView): string {
  return [
    `Situation: "${v.title}" (${v.channel}, stakes ${v.stakes.toLowerCase()})`,
    `From: ${v.sender.name}${v.sender.role ? `, ${v.sender.role}` : ""}`,
    `Message: ${v.body}`,
    ...(v.step ? [`This is step ${v.step.number} of 2.`] : []),
    ...(v.step?.after ? [`What happened after step 1: ${v.step.after}`] : []),
    `Question (${v.kind === "pick" ? "pick one" : v.kind === "order" ? "put in order" : "fill each part with one tile"}): ${v.question}`,
    ...(v.kind === "build" ? ["Parts to fill, in order:", ...(v.blanks ?? []).map((b, i) => `${i + 1}. ${b.label}`), "Tiles:"] : ["Choices:"]),
    ...v.choices.map((c) => `${c.id}: ${c.text}`),
  ].join("\n");
}

export type PlayAnswer = { answer: string | string[]; reason: string };

/** Validate the model's reply against the choices it was shown. */
export function parsePlay(text: string, v: PlayView): PlayAnswer | null {
  const o = extractJsonObject(text) as Record<string, unknown> | null;
  if (!o || typeof o !== "object") return null;
  const ids = v.choices.map((c) => c.id);
  const reason = typeof o.reason === "string" ? o.reason.replace(/\s+/g, " ").trim().slice(0, MAX_REASON_CHARS) : "";
  if (v.kind === "pick") {
    if (typeof o.pick !== "string" || !ids.includes(o.pick)) return null;
    return { answer: o.pick, reason };
  }
  if (v.kind === "build") {
    const fill = o.fill;
    const n = v.blanks?.length ?? 0;
    if (!Array.isArray(fill) || fill.length !== n || new Set(fill).size !== n || !fill.every((x) => typeof x === "string" && ids.includes(x))) return null;
    return { answer: fill as string[], reason };
  }
  const order = o.order;
  if (!Array.isArray(order) || order.length !== ids.length || new Set(order).size !== ids.length || !order.every((x) => typeof x === "string" && ids.includes(x))) return null;
  return { answer: order as string[], reason };
}

export interface PlayInput {
  userId: string;
  scenarioId: string;
  view: PlayView;
  learnerName: string;
  model: ModelCaller;
  log: (e: EventInput) => Promise<void>;
}

export type PlayResult = { ok: true; answer: string | string[]; reason: string } | { ok: false; message: string };

export async function claudePlay(input: PlayInput): Promise<PlayResult> {
  const started = Date.now();
  const base = { scenarioId: input.scenarioId, templateId: input.view.templateId, step: input.view.step?.number ?? 1 };
  try {
    const res = await Promise.race([
      input.model({ system: readPrompt("play-challenge"), user: buildPlayRequest(input.view), maxTokens: 400, timeoutMs: PLAY_TIMEOUT_MS }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new ModelUnavailableError("timeout")), PLAY_TIMEOUT_MS)),
    ]);
    const parsed = parsePlay(res.text, input.view);
    const meta = { ...base, latencyMs: res.latencyMs, inputTokens: res.inputTokens, outputTokens: res.outputTokens, model: res.model };
    if (!parsed) {
      await input.log({ userId: input.userId, step: "claude-play", tag: "MODEL", payload: { ...meta, outcome: "rejected" } });
      return { ok: false, message: "Claude’s answer didn’t match the choices. Try again, or pick one yourself." };
    }
    await input.log({ userId: input.userId, step: "claude-play", tag: "MODEL", payload: { ...meta, outcome: "ok", answer: parsed.answer } });
    // The learner's name goes back in only after the model returns (R-PRIV-01).
    return { ok: true, answer: parsed.answer, reason: parsed.reason.replaceAll("{name}", input.learnerName) };
  } catch (e) {
    const reason = e instanceof ModelUnavailableError ? e.reason : "api-error";
    await input.log({ userId: input.userId, step: "claude-play", tag: "MODEL", payload: { ...base, outcome: "error", reason, elapsedMs: Date.now() - started } });
    return {
      ok: false,
      message: reason === "no-credentials" ? "Claude can’t play right now: no API key is set. Pick an answer yourself." : "Claude couldn’t answer just now. Try again, or pick one yourself.",
    };
  }
}
