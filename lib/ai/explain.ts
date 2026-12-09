/**
 * Step 7, explain score (MODEL, R-EXPL-01). The model writes at most 3 plain,
 * friendly sentences from the key's own rationale. Our code validates the
 * text; on any failure or timeout the learner sees the key's rationale
 * instead and explanationSource is "fallback".
 */
import type { Template } from "../content/schema";
import type { LearnerResponse } from "../engine/scoring";
import type { EventInput } from "../events";
import { ModelUnavailableError, readPrompt, type ModelCaller } from "./model";

export const EXPLAIN_TIMEOUT_MS = 4000;
export const MAX_SENTENCES = 3;
export const MAX_CHARS = 400;

const strip = (s: string) => s.replace(/^[“"]|[”"]$/g, "");

const tileText = (t: Extract<Template, { format: "build" }>, id: string) => strip(t.tiles.find((x) => x.id === id)!.text);

/** What the learner chose, as text. */
export function describeResponse(t: Template, r: LearnerResponse): string {
  if (t.format === "mc") return strip(t.options.find((o) => o.id === r)!.text);
  if (t.format === "order") return (r as string[]).map((id, i) => `${i + 1}. ${t.items.find((x) => x.id === id)!.text}`).join(" ");
  if (t.format === "build") return t.blanks.map((b, i) => `${b.label}: ${tileText(t, (r as string[])[i])}`).join(" | ");
  const [a, b] = r as [string, string];
  return `Step 1: ${strip(t.steps[0].options.find((o) => o.id === a)!.text)} Step 2: ${strip(t.steps[1].options.find((o) => o.id === b)!.text)}`;
}

/** The keyed best answer, as text. */
export function describeBest(t: Template): string {
  if (t.format === "mc") return strip(t.options.find((o) => o.id === t.best)!.text);
  if (t.format === "order") return t.correct.map((id, i) => `${i + 1}. ${t.items.find((x) => x.id === id)!.text}`).join(" ");
  if (t.format === "build") return t.blanks.map((b) => `${b.label}: ${tileText(t, b.best)}`).join(" | ");
  return t.steps.map((s, i) => `Step ${i + 1}: ${strip(s.options.find((o) => o.id === s.best)!.text)}`).join(" ");
}

/** The key's rationale relevant to this response. This is also the fallback explanation. */
export function keyRationale(t: Template, r: LearnerResponse): string {
  if (t.format === "mc") {
    const mine = t.options.find((o) => o.id === r)!;
    const best = t.options.find((o) => o.id === t.best)!;
    return mine.id === best.id ? mine.why : `${mine.why} ${best.why}`;
  }
  if (t.format === "order") {
    const order = r as string[];
    const right = order.filter((id, i) => t.correct[i] === id).length;
    const lead = right === t.correct.length ? "Every part is in the right place." : `${right} of ${t.correct.length} parts were in the right spot.`;
    return `${lead} ${t.whyOrder}`;
  }
  if (t.format === "build") {
    const fill = r as string[];
    const wrong = t.blanks.filter((b, i) => fill[i] !== b.best);
    if (!wrong.length) return `Every part is the best fit. ${t.whyReply}`;
    const lead = `${t.blanks.length - wrong.length} of ${t.blanks.length} parts were the best fit.`;
    // For each part that missed, the key's reason for its best tile.
    const reasons = wrong.map((b) => `${b.label}: ${t.tiles.find((x) => x.id === b.best)!.why}`);
    return [lead, ...reasons, t.whyReply].join(" ");
  }
  const [a, b] = r as [string, string];
  return [a, b].map((id, i) => t.steps[i].options.find((o) => o.id === id)!.why).join(" ");
}

export function buildExplainRequest(t: Template, sender: { name: string; role: string }, r: LearnerResponse, score: number): string {
  const prompt = t.format === "branch" ? t.steps.map((s, i) => `Step ${i + 1}: ${s.prompt}`).join(" ") : t.prompt;
  return [
    `Scenario: "${t.title}" (${t.channel}, stakes ${t.stakes.toLowerCase()})`,
    `From: ${sender.name}${sender.role ? `, ${sender.role}` : ""}`,
    `Message: ${t.body}`,
    `Question: ${prompt}`,
    `Learner's answer: ${describeResponse(t, r)}`,
    `Score: ${score} out of 10`,
    `Best answer (approved key): ${describeBest(t)}`,
    `Key's reasoning: ${keyRationale(t, r)}`,
  ].join("\n");
}

export const sentences = (s: string) =>
  s
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z“"‘'(0-9])/)
    .filter((x) => x.trim().length > 0);

const SHAMING = /\b(stupid|dumb|lazy|idiot|terrible|awful|pathetic|embarrass\w*|careless|you failed|failure|obviously|clearly you|should have known|rookie)\b/i;
const BEST_WORDS = /\b(best|right (answer|choice|call|move)|correct|ideal|strongest|stronger|should have|better choice|go-to)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;

/** Keyed and non-keyed options, for the "never names a non-keyed option as best" check. */
function optionGroups(t: Template): { keyed: string[]; others: { id: string; text: string }[] } {
  if (t.format === "mc") return { keyed: [t.options.find((o) => o.id === t.best)!.text], others: t.options.filter((o) => o.id !== t.best) };
  if (t.format === "build") {
    const bests = new Set(t.blanks.map((b) => b.best));
    return { keyed: t.tiles.filter((x) => bests.has(x.id)).map((x) => x.text), others: t.tiles.filter((x) => !bests.has(x.id)) };
  }
  if (t.format === "branch")
    return {
      keyed: t.steps.map((s) => s.options.find((o) => o.id === s.best)!.text),
      others: t.steps.flatMap((s) => s.options.filter((o) => o.id !== s.best)),
    };
  return { keyed: [], others: [] };
}

// Praise words are left out too: every "best" sentence has one, and a tile like "Best, {name}" would otherwise match it.
const STOP = new Set(["that", "this", "with", "your", "they", "them", "their", "have", "from", "what", "when", "just", "into", "then", "than", "about", "would", "could", "there", "it’s", "it's", "you’re", "best", "better", "correct", "ideal", "strongest", "stronger"]);
const norm = (s: string) => s.toLowerCase().replace(/[“”"‘’'.,:;!?()]/g, " ").replace(/\s+/g, " ").trim();
/** Distinctive words (4+ letters, crude stem) of a text. */
const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length >= 4 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, "")));
/** Share of an option's distinctive words that appear in a sentence. */
function overlap(option: string, sentence: string): number {
  const o = words(option);
  if (!o.size) return 0;
  const s = words(sentence);
  return [...o].filter((w) => s.has(w)).length / o.size;
}

/** R-EXPL-01 validation. Returns problems; empty means the explanation may be shown. */
export function explanationProblems(text: string, t: Template, score: number, people: string[]): string[] {
  const p: string[] = [];
  const ss = sentences(text);
  if (!text.trim()) p.push("empty");
  if (ss.length > MAX_SENTENCES) p.push(`${ss.length} sentences (max ${MAX_SENTENCES})`);
  if (text.length >= MAX_CHARS) p.push(`${text.length} characters (max ${MAX_CHARS - 1})`);
  if (EMOJI.test(text)) p.push("contains emoji");
  if (SHAMING.test(text)) p.push("shaming language");
  if (/[#*`]|^\s*[-•]/m.test(text)) p.push("formatting or lists");
  if (people.length && !people.some((n) => text.includes(n))) p.push("doesn't name the scenario's people");
  if (/\{(?!name\})\w+\}/.test(text)) p.push("unfilled placeholder");
  if (score < 10 && /\b(perfect|spot on|exactly right|nailed it|flawless)\b/i.test(text)) p.push("praises a non-perfect answer as perfect");
  // Never name a non-keyed option as best (CLAUDE.md §9): a sentence praising something as best
  // must not mostly restate a non-keyed option (more than it restates the keyed one).
  const { keyed, others } = optionGroups(t);
  for (const s of ss) {
    if (!BEST_WORDS.test(s) || /\b(not|n’t|n't|instead of|rather than)\b/i.test(s)) continue;
    const keyedScore = Math.max(0, ...keyed.map((k) => overlap(k, s)));
    for (const o of others) {
      const byLetter = new RegExp(`\\b(option|answer|choice)\\s*\\(?${o.id}\\)?(?![\\w’'])`, "i").test(s);
      const ov = overlap(o.text, s);
      if (byLetter || (ov >= 0.5 && ov > keyedScore)) p.push(`names non-keyed option "${o.id}" as best`);
    }
  }
  return [...new Set(p)];
}

export interface ExplainInput {
  userId: string | null;
  /** The scenario filled with "{name}" kept as a placeholder (R-PRIV-01). */
  scenarioForModel: Template;
  sender: { name: string; role: string };
  response: LearnerResponse;
  score: number;
  people: string[];
  learnerName: string;
  model: ModelCaller;
  log: (e: EventInput) => Promise<void>;
}

export interface Explanation {
  text: string;
  source: "model" | "fallback";
  problems: string[];
}

const withName = (s: string, name: string) => s.replaceAll("{name}", name);

export async function explainScore(input: ExplainInput): Promise<Explanation> {
  const t = input.scenarioForModel;
  const fallback = withName(keyRationale(t, input.response), input.learnerName);
  const started = Date.now();
  try {
    const res = await Promise.race([
      input.model({ system: readPrompt("explain-score"), user: buildExplainRequest(t, input.sender, input.response, input.score), maxTokens: 512, timeoutMs: EXPLAIN_TIMEOUT_MS }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new ModelUnavailableError("timeout")), EXPLAIN_TIMEOUT_MS)),
    ]);
    const text = res.text.trim();
    const problems = explanationProblems(text, t, input.score, input.people);
    const base = { templateId: t.id, latencyMs: res.latencyMs, inputTokens: res.inputTokens, outputTokens: res.outputTokens, model: res.model };
    if (problems.length) {
      await input.log({ userId: input.userId, step: "s7", tag: "MODEL", ruleId: "R-EXPL-01", payload: { ...base, source: "fallback", reason: "failed validation", problems } });
      return { text: fallback, source: "fallback", problems };
    }
    // The learner's first name is inserted by our code only after the model returns (R-PRIV-01).
    await input.log({ userId: input.userId, step: "s7", tag: "MODEL", ruleId: "R-EXPL-01", payload: { ...base, source: "model" } });
    return { text: withName(text, input.learnerName), source: "model", problems: [] };
  } catch (e) {
    const reason = e instanceof ModelUnavailableError ? e.reason : "api-error";
    await input.log({
      userId: input.userId,
      step: "s7",
      tag: "MODEL",
      ruleId: reason === "timeout" ? "R-PERF-01" : "R-EXPL-01",
      payload: { templateId: t.id, source: "fallback", reason, elapsedMs: Date.now() - started },
    });
    return { text: fallback, source: "fallback", problems: [reason] };
  }
}
