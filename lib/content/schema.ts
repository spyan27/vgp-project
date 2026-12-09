/**
 * Content schemas (CLAUDE.md §7). Content lives in /content as JSON and is
 * validated on startup; the app refuses to start if anything is invalid.
 *
 * Structural checks live in the Zod schemas. Cross-field answer-key checks
 * (unique top score matches `best`, order keys cover every item, slots exist)
 * are in `answerKeyProblems()` so the same function can be reused by the
 * quality check in step 4c (R-QC-01).
 */
import { z } from "zod";
import { WRONG_MAX } from "../types";

export const SKILLS = ["comm", "prio", "meet", "mist"] as const;
export type Skill = (typeof SKILLS)[number];

export const SKILL_NAMES: Record<Skill, string> = {
  comm: "Communication",
  prio: "Prioritization",
  meet: "Meetings",
  mist: "Handling mistakes",
};

export const LEVELS = [0, 1, 2] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES = ["Foundations", "Applied", "Pro"] as const;

export const FORMATS = ["mc", "order", "branch"] as const;
export type Format = (typeof FORMATS)[number];
export const FORMAT_NAMES: Record<Format, string> = {
  mc: "Pick a reply",
  order: "Put in order",
  branch: "Branching",
};

/** People roles that can fill a slot or send a scenario. */
export const PEOPLE_ROLES = ["manager", "manager2", "coworker", "director", "client"] as const;
export type PeopleRole = (typeof PEOPLE_ROLES)[number];

/**
 * Every slot name a template may use. `name` is the learner's first name (R-PRIV-01).
 * `chat` is a chat tool (Teams or Slack, from slots.json `chatTools`): a template may set
 * its channel to "{chat}" so the tool varies, but a chat tool only ever swaps for another
 * chat tool, never for email (CLAUDE.md §14, Module 20).
 */
export const SLOT_NAMES = [...PEOPLE_ROLES, "project", "deadline", "newDeadline", "chat", "name"] as const;
/** The only slot a template's channel may hold. */
export const CHANNEL_SLOT = "{chat}";
export type SlotName = (typeof SLOT_NAMES)[number];

export const TEAM_TYPES = ["Marketing", "Finance", "Operations", "Tech", "Other"] as const;
export type TeamType = (typeof TEAM_TYPES)[number];

const status = z.enum(["approved", "draft"]);
const stakes = z.enum(["Low", "Medium", "High"]);
const optId = z.string().regex(/^[a-z]$/, "option ids are single lowercase letters");
const text = z.string().trim().min(1);

/** Who a coaching note is written for: learners whose writing leans direct (clear but blunt) or warm (kind but informal). */
export const WRITING_STYLES = ["direct", "warm"] as const;
export type WritingStyle = (typeof WRITING_STYLES)[number];

const mcOption = z.object({
  id: optId,
  text,
  pts: z.number().int().min(0).max(10),
  why: text,
  /** Optional extra line shown under `why` for one kind of learner. Never scored, never sent to the model. */
  coach: z.object({ direct: text.optional(), warm: text.optional() }).strict().optional(),
});

const branchOption = z.object({
  id: optId,
  text,
  pts: z.number().int().min(0).max(5),
  why: text,
  after: text.optional(),
});

const base = {
  id: z.string().regex(/^[A-Z][A-Za-z0-9-]*$/),
  status,
  skill: z.enum(SKILLS),
  level: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  title: text,
  channel: text,
  /** Optional email subject line, shown on the email card ("Re: …"). */
  subject: text.optional(),
  from: z.enum([...PEOPLE_ROLES, "self"]),
  stakes,
  body: text,
};

export const mcTemplate = z
  .object({ ...base, format: z.literal("mc"), prompt: text, best: optId, options: z.array(mcOption).min(2).max(6) })
  .strict();

export const orderTemplate = z
  .object({
    ...base,
    format: z.literal("order"),
    prompt: text,
    items: z.array(z.object({ id: optId, text }).strict()).min(3).max(7),
    correct: z.array(optId),
    whyOrder: text,
  })
  .strict();

export const branchTemplate = z
  .object({
    ...base,
    format: z.literal("branch"),
    prompt: text.optional(),
    steps: z
      .array(z.object({ prompt: text, best: optId, options: z.array(branchOption).min(2).max(6) }).strict())
      .length(2),
  })
  .strict();

export const template = z.discriminatedUnion("format", [mcTemplate, orderTemplate, branchTemplate]);
export type Template = z.infer<typeof template>;
export type McTemplate = z.infer<typeof mcTemplate>;
export type OrderTemplate = z.infer<typeof orderTemplate>;
export type BranchTemplate = z.infer<typeof branchTemplate>;

const person = z.object({ name: text, role: text }).strict();

/** Baseline and assessment items: standard, no slots, the same for everyone (R-BASE-01, R-ASMT-01). */
export const standardItem = z
  .object({
    id: z.string().regex(/^[A-Z][A-Za-z0-9-]*$/),
    status,
    skill: z.enum(SKILLS),
    level: z.literal(0),
    format: z.literal("mc"),
    title: text,
    channel: text,
    sender: person,
    stakes,
    body: text,
    prompt: text,
    best: optId,
    options: z
      .array(z.object({ id: optId, text, pts: z.number().int().min(0).max(10), why: text.optional() }).strict())
      .min(2)
      .max(6),
  })
  .strict();
export type StandardItem = z.infer<typeof standardItem>;

export const standardSet = (kind: "baseline" | "assessment") =>
  z.object({ kind: z.literal(kind), items: z.array(standardItem).min(1) }).strict();

export const slotsFile = z
  .object({
    people: z.object(
      Object.fromEntries(PEOPLE_ROLES.map((r) => [r, z.array(person).min(1)])) as Record<
        PeopleRole,
        z.ZodArray<typeof person>
      >,
    ),
    projects: z.object(
      Object.fromEntries(TEAM_TYPES.map((t) => [t, z.array(text).min(1)])) as Record<TeamType, z.ZodArray<typeof text>>,
    ),
    deadlines: z.array(text).min(2),
    newDeadlines: z.array(text).min(2),
    /** Chat tools a "{chat}" channel may become. Chat swaps only for chat (CLAUDE.md §14, Module 20). */
    chatTools: z.array(text).min(2),
  })
  .strict();
export type Slots = z.infer<typeof slotsFile>;

/**
 * Per-tile reasons for "Put in order" templates, shown on the feedback sheet.
 * Kept in their own file (content/tile-reasons.json) so the ported prototype
 * templates stay verbatim; each entry has its own review status.
 */
export const tileReasonsFile = z
  .object({
    templates: z.record(z.string(), z.object({ status, items: z.record(optId, text) }).strict()),
  })
  .strict();
export type TileReasons = z.infer<typeof tileReasonsFile>["templates"];

// ---------------------------------------------------------------------------
// Cross-field checks
// ---------------------------------------------------------------------------

const SLOT_RE = /\{(\w+)\}/g;

/** All `{slot}` names used anywhere in a value (strings, arrays, objects). */
export function slotsUsed(value: unknown, acc = new Set<string>()): Set<string> {
  if (typeof value === "string") {
    for (const m of value.matchAll(SLOT_RE)) acc.add(m[1]);
  } else if (Array.isArray(value)) {
    value.forEach((v) => slotsUsed(v, acc));
  } else if (value && typeof value === "object") {
    Object.values(value).forEach((v) => slotsUsed(v, acc));
  }
  return acc;
}

function uniqueTop(options: { id: string; pts: number }[], best: string, max: number, where: string): string[] {
  const problems: string[] = [];
  const ids = options.map((o) => o.id);
  if (new Set(ids).size !== ids.length) problems.push(`${where}: duplicate option ids`);
  const tops = options.filter((o) => o.pts === max);
  if (tops.length !== 1) problems.push(`${where}: needs exactly one ${max}-point option, found ${tops.length}`);
  else if (tops[0].id !== best) problems.push(`${where}: the ${max}-point option is "${tops[0].id}" but best is "${best}"`);
  if (!ids.includes(best)) problems.push(`${where}: best "${best}" is not an option`);
  return problems;
}

/**
 * Answer-key integrity (CLAUDE.md §7 validation; reused by R-QC-01).
 * Returns a list of human-readable problems; empty means valid.
 */
export function answerKeyProblems(t: Template): string[] {
  const p: string[] = [];
  if (t.format === "mc") {
    p.push(...uniqueTop(t.options, t.best, 10, `${t.id}`));
    // R-SCORE-01: a non-keyed reply scores at most WRONG_MAX, so the key must not promise more.
    for (const o of t.options) if (o.id !== t.best && o.pts > WRONG_MAX) p.push(`${t.id} option "${o.id}": worth ${o.pts}, but a reply that isn't the keyed answer can score at most ${WRONG_MAX}`);
  }
  if (t.format === "branch") {
    t.steps.forEach((s, i) => p.push(...uniqueTop(s.options, s.best, 5, `${t.id} step ${i + 1}`)));
    t.steps[0].options.forEach((o) => {
      if (!o.after) p.push(`${t.id} step 1 option "${o.id}": missing "after" follow-up text`);
    });
  }
  if (t.format === "order") {
    const ids = t.items.map((i) => i.id);
    if (new Set(ids).size !== ids.length) p.push(`${t.id}: duplicate item ids`);
    const sortedIds = [...ids].sort().join(",");
    const sortedCorrect = [...t.correct].sort().join(",");
    if (t.correct.length !== ids.length || sortedIds !== sortedCorrect || new Set(t.correct).size !== t.correct.length)
      p.push(`${t.id}: "correct" must list each item id exactly once`);
  }
  return p;
}

/** Slot names that a template uses but that are not defined (CLAUDE.md §7). */
export function unknownSlots(t: unknown, slots: Slots): string[] {
  const defined = new Set<string>([
    ...Object.keys(slots.people),
    "project",
    "deadline",
    "newDeadline",
    "chat",
    "name", // the learner's first name, inserted by our code (R-PRIV-01)
  ]);
  return [...slotsUsed(t)].filter((s) => !defined.has(s));
}

/**
 * The channel is part of what makes an answer right (C1's best reply is "reply in the same
 * Teams thread"), so it is fixed per template. The one exception is "{chat}", which our code
 * or the model fills with a chat tool from `chatTools`. Any other slot in a channel, or a chat
 * tool missing from `chatTools`, is refused.
 */
export function channelProblems(t: Template, slots: Slots): string[] {
  const used = [...slotsUsed(t.channel)];
  if (!used.length) return [];
  if (t.channel !== CHANNEL_SLOT) return [`${t.id}: channel "${t.channel}" may be a fixed channel or exactly "${CHANNEL_SLOT}", nothing else`];
  if (!slots.chatTools.length) return [`${t.id}: channel "${CHANNEL_SLOT}" needs chat tools in slots.json`];
  return [];
}

export function standardItemProblems(item: StandardItem): string[] {
  const p = uniqueTop(item.options, item.best, 10, item.id);
  const used = [...slotsUsed(item)];
  if (used.length) p.push(`${item.id}: standard items must not use slots, found {${used.join("}, {")}}`);
  return p;
}
