/**
 * Steps 8, 10 and 11: update skills, mastery and unlocks, level choice.
 * R-MAST-01: a unit is mastered when the last 3 attempts at that skill and
 * level average 8.0 or higher and cover at least 2 different templates (or
 * every template the unit serves, if it has fewer); mastery unlocks the next
 * level. The variety check stops a re-served template (R-SEL-02), whose answer
 * the learner has already seen, from carrying a unit on its own.
 * R-LVL-01: the learner chooses whether to move up; the app never changes a
 * level on its own; unlocked levels stay unlocked.
 */
import { MASTERY_AVERAGE } from "../types";
import { average } from "./selection";

export const last3 = <T,>(xs: T[]) => xs.slice(-3);
export const recentAverage = (scores: number[]) => average(last3(scores));

/** Average of the last 3 attempts at a unit, or null until there are 3. */
export function masteryAverage(scoresAtLevel: number[]): number | null {
  return scoresAtLevel.length >= 3 ? average(last3(scoresAtLevel)) : null;
}

/** The average half of R-MAST-01 only. Use evaluateMastery for the full rule (average and variety). */
export const meetsMasteryAverage = (scoresAtLevel: number[]) => {
  const a = masteryAverage(scoresAtLevel);
  return a !== null && a >= MASTERY_AVERAGE - 1e-9;
};

/** Growth = last-3 average at the starting level − baseline, once there are 3 attempts there. */
export function growthVsBaseline(baseline: number | null, scoresAtStartLevel: number[]): number | null {
  const a = masteryAverage(scoresAtStartLevel);
  return a === null || baseline === null ? null : a - baseline;
}

/** R-MAST-01: different templates the last 3 must cover. */
export const MASTERY_MIN_TEMPLATES = 2;

/** How many different templates a unit's last 3 must cover, given how many it serves. */
export const requiredTemplates = (servedInUnit: number) => Math.max(1, Math.min(MASTERY_MIN_TEMPLATES, servedInUnit));

/** Different templates among the last 3 attempts. */
export const distinctInLast3 = (templateIds: string[]) => new Set(last3(templateIds)).size;

export interface UnitState {
  currentLevel: number;
  unlockedLevel: number;
  proMastered: boolean;
}

export type MasteryOutcome =
  | { status: "not-yet"; average: number | null; attempts: number; reason: "attempts" | "average" | "variety"; distinctTemplates: number; requiredTemplates: number }
  | { status: "unlocked"; average: number; unlockedLevel: number }
  | { status: "already-unlocked"; average: number }
  | { status: "pro-mastered"; average: number; first: boolean };

/** Attempts at one unit, oldest first. `templateIds[i]` is the template behind `scores[i]`. */
export interface UnitAttempts {
  scores: number[];
  templateIds: string[];
  /** Templates the unit serves right now (sets the variety requirement). */
  servedTemplates: number;
}

/** Evaluate mastery after an attempt at `level`. Returns the new state; currentLevel never changes here. */
export function evaluateMastery(state: UnitState, level: number, unit: UnitAttempts): { outcome: MasteryOutcome; next: UnitState } {
  if (unit.scores.length !== unit.templateIds.length) throw new Error("evaluateMastery: scores and templateIds must line up");
  const avg = masteryAverage(unit.scores);
  const distinct = distinctInLast3(unit.templateIds);
  const required = requiredTemplates(unit.servedTemplates);
  const notYet = (reason: "attempts" | "average" | "variety") => ({
    outcome: { status: "not-yet" as const, average: avg, attempts: unit.scores.length, reason, distinctTemplates: distinct, requiredTemplates: required },
    next: state,
  });
  if (avg === null) return notYet("attempts");
  if (avg < MASTERY_AVERAGE - 1e-9) return notYet("average");
  if (distinct < required) return notYet("variety");
  if (level >= 2) {
    return { outcome: { status: "pro-mastered", average: avg, first: !state.proMastered }, next: { ...state, proMastered: true } };
  }
  if (state.unlockedLevel <= level) {
    return { outcome: { status: "unlocked", average: avg, unlockedLevel: level + 1 }, next: { ...state, unlockedLevel: level + 1 } };
  }
  return { outcome: { status: "already-unlocked", average: avg }, next: state };
}

/** Step 11 (PERSON): move to any unlocked level. Anything else is refused. */
export function chooseLevel(state: UnitState, target: number): { ok: true; next: UnitState } | { ok: false } {
  if (!Number.isInteger(target) || target < 0 || target > 2 || target > state.unlockedLevel) return { ok: false };
  return { ok: true, next: { ...state, currentLevel: target } };
}
