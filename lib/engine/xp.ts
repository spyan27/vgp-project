/**
 * Step 9, award XP (R-XP-01). XP = score × 10; +50 once per local day when the
 * daily goal is met; the streak counts consecutive local days with at least
 * one scored challenge. Pure functions; dates are the learner's local dates.
 */
export const XP_PER_POINT = 10;
export const DAILY_GOAL_BONUS = 50;

/** The learner's local calendar date (YYYY-MM-DD) for an instant. */
export function localDate(at: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

export interface XpAward {
  earned: number;
  bonus: number;
  completedToday: number;
  goalMet: boolean;
}

export function awardXp(p: { score: number; dailyGoal: number; completedBefore: number; bonusAlreadyAwarded: boolean }): XpAward {
  const earned = p.score * XP_PER_POINT;
  const completedToday = p.completedBefore + 1;
  const goalMet = completedToday >= p.dailyGoal;
  const bonus = goalMet && !p.bonusAlreadyAwarded ? DAILY_GOAL_BONUS : 0;
  return { earned, bonus, completedToday, goalMet };
}

/**
 * Consecutive local days with at least one scored challenge, ending today. If
 * the learner hasn't played yet today, a run ending yesterday still counts (it
 * isn't broken until today is over).
 */
export function streak(activeDates: string[], today: string): number {
  const set = new Set(activeDates);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}
