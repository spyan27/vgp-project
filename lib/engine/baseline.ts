/**
 * Baseline rules (R-BASE-01). Pure functions; the baseline flow (Module 3)
 * and the demo seed both use these.
 */
import { BASELINE_APPLIED_AT } from "../types";
import type { Level } from "../content/schema";

/** A baseline score of 8 or higher starts the skill at Applied; otherwise Foundations. */
export function startLevelFor(baselineScore: number): Level {
  return baselineScore >= BASELINE_APPLIED_AT ? 1 : 0;
}

/** Confidence gap = confidence × 2 − baseline score (positive = over-confident). */
export function confidenceGap(confidence: number, baselineScore: number): number {
  return confidence * 2 - baselineScore;
}

/** Score a standard (baseline or assessment) mc item from its key. */
export function scoreStandard(options: { id: string; pts: number }[], choice: string): number {
  const o = options.find((x) => x.id === choice);
  if (!o) throw new Error(`Unknown option "${choice}"`);
  return o.pts;
}
