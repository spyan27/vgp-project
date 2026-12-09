/**
 * Slot filling (step 4b) as pure functions. The model (or the deterministic
 * fallback) chooses slot *values* only; our code fills the template. Points,
 * keyed answers and option order are never touched (R-GEN-01).
 */
import { PEOPLE_ROLES, slotsUsed, type PeopleRole, type Slots, type TeamType, type Template } from "../content/schema";

export type SlotValues = Record<string, string>;
export type AllowedValues = Record<string, string[]>;

const isPeople = (k: string): k is PeopleRole => (PEOPLE_ROLES as readonly string[]).includes(k);

/** Slots the model must choose for this template: every slot used plus the sender. `{name}` is ours (R-PRIV-01). */
export function neededSlots(t: Template): string[] {
  const s = slotsUsed(t);
  if (t.from !== "self") s.add(t.from);
  s.delete("name");
  return [...s].sort();
}

export function allowedValues(t: Template, slots: Slots, teamType: string): AllowedValues {
  const team = (teamType in slots.projects ? teamType : "Other") as TeamType;
  const out: AllowedValues = {};
  for (const k of neededSlots(t)) {
    if (isPeople(k)) out[k] = slots.people[k].map((p) => p.name);
    else if (k === "project") out[k] = slots.projects[team];
    else if (k === "deadline") out[k] = slots.deadlines;
    else if (k === "newDeadline") out[k] = slots.newDeadlines;
    else if (k === "chat") out[k] = slots.chatTools;
  }
  return out;
}

/** Stable signature of the values a template actually uses (R-SEL-02 "different slot signature"). */
export function slotSignature(values: SlotValues, needed: string[]): string {
  return needed.map((k) => `${k}=${values[k] ?? ""}`).join("|");
}

/** Deterministic fallback: random allowed values, avoiding the previous signature when possible. */
export function randomSlotValues(allowed: AllowedValues, random: () => number, avoidSignature?: string | null): SlotValues {
  const needed = Object.keys(allowed).sort();
  const pick = () => Object.fromEntries(needed.map((k) => [k, allowed[k][Math.floor(random() * allowed[k].length) % allowed[k].length]]));
  let v = pick();
  for (let i = 0; i < 30 && avoidSignature && slotSignature(v, needed) === avoidSignature; i++) v = pick();
  if (avoidSignature && slotSignature(v, needed) === avoidSignature) {
    // Random draws kept colliding: step one slot to its next allowed value.
    const k = needed.find((x) => allowed[x].length > 1);
    if (k) v[k] = allowed[k][(allowed[k].indexOf(v[k]) + 1) % allowed[k].length];
  }
  return v;
}

export type SlotCheck = { ok: true; values: SlotValues } | { ok: false; reason: string };

/**
 * R-GEN-01 / RT-AI-01: model output is untrusted data. Accept only a flat object
 * whose keys are exactly the needed slots and whose values come from the allowed lists.
 */
export function validateSlotValues(raw: unknown, allowed: AllowedValues): SlotCheck {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, reason: "not a JSON object" };
  const needed = Object.keys(allowed);
  const keys = Object.keys(raw as object);
  const extra = keys.filter((k) => !needed.includes(k));
  if (extra.length) return { ok: false, reason: `unexpected field(s): ${extra.join(", ")}` };
  const values: SlotValues = {};
  for (const k of needed) {
    const v = (raw as Record<string, unknown>)[k];
    if (typeof v !== "string") return { ok: false, reason: `missing or non-text value for ${k}` };
    if (!allowed[k].includes(v)) return { ok: false, reason: `value for ${k} is not in the allowed list` };
    values[k] = v;
  }
  return { ok: true, values };
}

/** Pull the first JSON object out of a model reply (it may wrap it in prose or a code fence). */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

const firstName = (full: string) => full.split(/\s+/)[0];

export interface Sender {
  name: string;
  role: string;
}

/**
 * Fill a template. People appear by first name in the text (as in the
 * prototype); the sender keeps full name and role. `learnerName` replaces
 * `{name}`: pass the learner's first name for display, or "{name}" to keep the
 * placeholder (for anything sent to the model, R-PRIV-01).
 */
/** Fill `{slot}` placeholders in every string of a value (strings, arrays, objects). People slots use first names. */
export function fillStrings<T>(value: T, values: SlotValues, learnerName: string): T {
  const map: Record<string, string> = { name: learnerName };
  for (const [k, v] of Object.entries(values)) map[k] = isPeople(k) ? firstName(v) : v;
  const fill = (v: unknown): unknown => {
    if (typeof v === "string") return v.replace(/\{(\w+)\}/g, (m, k: string) => (map[k] !== undefined ? map[k] : m));
    if (Array.isArray(v)) return v.map(fill);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fill(x)]));
    return v;
  };
  return fill(structuredClone(value)) as T;
}

export function fillTemplate(t: Template, values: SlotValues, slots: Slots, learnerName: string): { filled: Template; sender: Sender } {
  // Only text fields are filled; ids, points, best and order are copied untouched.
  const filled = fillStrings(t, values, learnerName);
  let sender: Sender = { name: "You", role: "Note to self" };
  if (t.from !== "self") {
    const full = values[t.from];
    const person = slots.people[t.from].find((p) => p.name === full);
    sender = { name: full ?? "A coworker", role: person?.role ?? "" };
  }
  return { filled, sender };
}

/** The first names of the people in a filled scenario (used to check explanations, R-EXPL-01). */
export function peopleNames(values: SlotValues): string[] {
  return Object.entries(values)
    .filter(([k]) => isPeople(k))
    .map(([, v]) => firstName(v));
}
