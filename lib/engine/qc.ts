/**
 * Step 4c quality check (R-QC-01): before a learner sees a scenario, confirm no
 * unfilled {slot} remains, all text is within length limits, the keyed answer
 * is still the unique top score with the key unchanged from the template, and
 * the channel is still the template's (a "{chat}" channel may only become a
 * chat tool, never email; CLAUDE.md §14, Module 20).
 */
import { answerKeyProblems, CHANNEL_SLOT, type Template } from "../content/schema";

export const LENGTH_LIMITS = { title: 80, channel: 40, label: 40, subject: 120, body: 400, prompt: 300, option: 300, why: 400, after: 300, item: 300, whyOrder: 500 } as const;

export interface QcResult {
  passed: boolean;
  checks: { slotsFilled: boolean; lengthsOk: boolean; keyedAnswerUniqueTop: boolean; keyUnchanged: boolean; channelOk: boolean };
  problems: string[];
}

/** Chat tools a "{chat}" channel may become (slots.json `chatTools`). */
export interface QcOptions {
  chatTools?: readonly string[];
}

/** The answer-key skeleton: ids, points, best and order, with all text removed. */
export function keySkeleton(t: Template): unknown {
  if (t.format === "mc") return { best: t.best, options: t.options.map((o) => [o.id, o.pts]) };
  if (t.format === "order") return { items: t.items.map((i) => i.id), correct: t.correct };
  if (t.format === "build")
    return { tiles: t.tiles.map((x) => x.id), blanks: t.blanks.map((b) => [b.id, b.best, Object.entries(b.pts).sort(([a], [b2]) => a.localeCompare(b2))]) };
  return { steps: t.steps.map((s) => ({ best: s.best, options: s.options.map((o) => [o.id, o.pts]) })) };
}

function texts(t: Template): [keyof typeof LENGTH_LIMITS, string][] {
  const out: [keyof typeof LENGTH_LIMITS, string][] = [["title", t.title], ["body", t.body]];
  if (t.subject !== undefined) out.push(["subject", t.subject]);
  if (t.format === "mc") {
    out.push(["prompt", t.prompt]);
    t.options.forEach((o) => out.push(["option", o.text], ["why", o.why]));
  } else if (t.format === "order") {
    out.push(["prompt", t.prompt], ["whyOrder", t.whyOrder]);
    t.items.forEach((i) => out.push(["item", i.text]));
  } else if (t.format === "build") {
    out.push(["prompt", t.prompt], ["whyOrder", t.whyReply]);
    t.blanks.forEach((b) => out.push(["label", b.label]));
    t.tiles.forEach((x) => out.push(["item", x.text], ["why", x.why]));
  } else {
    t.steps.forEach((s) => {
      out.push(["prompt", s.prompt]);
      s.options.forEach((o) => {
        out.push(["option", o.text], ["why", o.why]);
        if (o.after) out.push(["after", o.after]);
      });
    });
  }
  return out;
}

/** The channel is fixed per template; only "{chat}" may vary, and only to a chat tool. */
function channelProblem(filled: Template, original: Template, opts: QcOptions): string | null {
  if (original.channel !== CHANNEL_SLOT) return filled.channel === original.channel ? null : `channel changed from "${original.channel}" to "${filled.channel}"`;
  const tools = opts.chatTools ?? [];
  return tools.includes(filled.channel) ? null : `channel "${filled.channel}" is not a chat tool (${tools.join(", ") || "none listed"})`;
}

export function qualityCheck(filled: Template, original: Template, opts: QcOptions = {}): QcResult {
  const problems: string[] = [];
  const all: [keyof typeof LENGTH_LIMITS, string][] = [...texts(filled), ["channel", filled.channel]];
  const leftover = all.filter(([, s]) => /\{\w+\}/.test(s));
  if (leftover.length) problems.push(`unfilled slot in ${leftover.map(([k]) => k).join(", ")}`);
  const long = all.filter(([k, s]) => s.length > LENGTH_LIMITS[k]);
  if (long.length) problems.push(`too long: ${long.map(([k, s]) => `${k} (${s.length}/${LENGTH_LIMITS[k]})`).join(", ")}`);
  const keyProblems = answerKeyProblems(filled);
  problems.push(...keyProblems);
  const unchanged = JSON.stringify(keySkeleton(filled)) === JSON.stringify(keySkeleton(original));
  if (!unchanged) problems.push("answer key differs from the template");
  const channel = channelProblem(filled, original, opts);
  if (channel) problems.push(channel);
  return {
    passed: problems.length === 0,
    checks: { slotsFilled: !leftover.length, lengthsOk: !long.length, keyedAnswerUniqueTop: !keyProblems.length, keyUnchanged: unchanged, channelOk: !channel },
    problems,
  };
}
