/**
 * Steps 8, 10 and 11: update skills, mastery and unlocks, level choice.
 * R-MAST-01: a unit is mastered when the last 3 attempts at that skill and
 * level average 8.0 or higher; mastery unlocks the next level.
 * R-LVL-01: the learner chooses whether to move up; the app never changes a
 * level on its own; unlocked levels stay unlocked.
 */
import { MASTERY_AVERAGE } from "../types";
import { average } from "./selection";

export const last3 = (scores: number[]) => scores.slice(-3);
export const recentAverage = (scores: number[]) => average(last3(scores));

/** Average of the last 3 attempts at a unit, or null until there are 3. */
export function masteryAverage(scoresAtLevel: number[]): number | null {
  return scoresAtLevel.length >= 3 ? average(last3(scoresAtLevel)) : null;
}

export const isMastered = (scoresAtLevel: number[]) => {
  const a = masteryAverage(scoresAtLevel);
  return a !== null && a >= MASTERY_AVERAGE - 1e-9;
};

/** Growth = last-3 average at the starting level − baseline, once there are 3 attempts there. */
export function growthVsBaseline(baseline: number | null, scoresAtStartLevel: number[]): number | null {
  const a = masteryAverage(scoresAtStartLevel);
  return a === null || baseline === null ? null : a - baseline;
}

export interface UnitState {
  currentLevel: number;
  unlockedLevel: number;
  proMastered: boolean;
}

export type MasteryOutcome =
  | { status: "not-yet"; average: number | null; attempts: number }
  | { status: "unlocked"; average: number; unlockedLevel: number }
  | { status: "already-unlocked"; average: number }
  | { status: "pro-mastered"; average: number; first: boolean };

/** Evaluate mastery after an attempt at `level`. Returns the new state; currentLevel never changes here. */
export function evaluateMastery(state: UnitState, level: number, scoresAtLevel: number[]): { outcome: MasteryOutcome; next: UnitState } {
  const avg = masteryAverage(scoresAtLevel);
  if (avg === null || avg < MASTERY_AVERAGE - 1e-9)
    return { outcome: { status: "not-yet", average: avg, attempts: scoresAtLevel.length }, next: state };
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
