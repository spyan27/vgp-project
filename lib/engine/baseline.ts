/**
 * Baseline rules (R-BASE-01). Pure functions; the baseline flow (Module 3)
 * and the demo seed both use these.
 */
import { BASELINE_APPLIED_AT, WRONG_MAX } from "../types";
import type { Level } from "../content/schema";

/** A baseline score of 8 or higher starts the skill at Applied; otherwise Foundations. */
export function startLevelFor(baselineScore: number): Level {
  return baselineScore >= BASELINE_APPLIED_AT ? 1 : 0;
}

/** Confidence gap = confidence × 2 − baseline score (positive = over-confident). */
export function confidenceGap(confidence: number, baselineScore: number): number {
  return confidence * 2 - baselineScore;
}

/** Score a standard (baseline or assessment) mc item from its key; anything but the keyed answer stops at WRONG_MAX (R-SCORE-01). */
export function scoreStandard(item: { options: { id: string; pts: number }[]; best: string }, choice: string): number {
  const o = item.options.find((x) => x.id === choice);
  if (!o) throw new Error(`Unknown option "${choice}"`);
  return choice === item.best ? o.pts : Math.min(o.pts, WRONG_MAX);
}
