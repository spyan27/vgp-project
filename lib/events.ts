/**
 * Event logger: the in-app trace (CLAUDE.md §12). Every step in §5 writes an
 * event with its step key, tag, rule ID and a JSON payload.
 *
 * Payloads never carry the learner's email, writing goals or other free text:
 * those keys are redacted before anything is stored (R-PRIV-01).
 */
import { prisma } from "./db";
import { toJson } from "./json";

export const EVENT_TAGS = ["RULE", "MODEL", "PERSON", "INPUT", "OUTPUT"] as const;
export type EventTag = (typeof EVENT_TAGS)[number];

export const STEPS = {
  signup: "Learner sign-up",
  auth: "Sign-in",
  s1: "1 · Choose skills",
  s2a: "2a · Rate yourself",
  s2b: "2b · Baseline test",
  s3: "3 · Start challenge",
  s4a: "4a · Plan scenario",
  s4b: "4b · Write scenario",
  s4c: "4c · Quality check",
  resp: "Learner response",
  s5: "5 · Check response",
  s6: "6 · Score attempt",
  s7: "7 · Explain score",
  s8: "8 · Update skills",
  s9: "9 · Award XP",
  dash: "Progress dashboard",
  mast: "Mastered?",
  s10: "10 · Unlock levels",
  s11: "11 · Choose level",
  asmt: "Week-four assessment",
  "claude-play": "Let Claude play (demo flag)",
  report: "This answer seems wrong",
  store: "XP store",
  scene: "Cutscene",
  system: "System",
} as const;
export type StepKey = keyof typeof STEPS;

/** Keys whose values must never be stored in an event payload (R-PRIV-01). */
export const REDACTED_KEYS = ["email", "writingGoals", "note", "freeText", "password", "accessCode"] as const;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = (REDACTED_KEYS as readonly string[]).includes(k) ? "[redacted]" : redact(v);
    }
    return out;
  }
  return value;
}

export interface EventInput {
  userId?: string | null;
  step: StepKey;
  tag: EventTag;
  ruleId?: string | null;
  payload?: Record<string, unknown>;
}

const RULE_ID_RE = /^R-[A-Z0-9]+-\d{2}$/;

/** Validates and normalizes an event (pure; used by logEvent and in tests). */
export function buildEvent(e: EventInput) {
  if (!(e.step in STEPS)) throw new Error(`Unknown event step "${e.step}"`);
  if (!EVENT_TAGS.includes(e.tag)) throw new Error(`Unknown event tag "${e.tag}"`);
  if (e.ruleId && !RULE_ID_RE.test(e.ruleId)) throw new Error(`Malformed rule id "${e.ruleId}"`);
  return {
    userId: e.userId ?? null,
    step: e.step,
    tag: e.tag,
    ruleId: e.ruleId ?? null,
    payload: toJson(redact(e.payload ?? {})),
  };
}

/** Write one event. Logging never breaks the learner's flow: failures go to stderr. */
export async function logEvent(e: EventInput): Promise<void> {
  const data = buildEvent(e);
  try {
    await prisma.event.create({ data });
  } catch (err) {
    console.error("[event] failed to write", data.step, data.ruleId, err);
  }
}
