/** Enum-like values stored as strings in the database (CLAUDE.md §5, §6). */
export const ROLES = ["Intern", "Co-op", "Entry-level"] as const;
export type Role = (typeof ROLES)[number];

export const DAILY_TIMES = [5, 10, 15] as const;
export type DailyTime = (typeof DAILY_TIMES)[number];
/** 5, 10 or 15 minutes a day means 1, 2 or 3 challenges a day. */
export const dailyGoal = (minutes: number): number => Math.max(1, Math.round(minutes / 5));

export const PREFERRED_FORMATS = ["mixed", "mc", "order", "branch", "build"] as const;
export type PreferredFormat = (typeof PREFERRED_FORMATS)[number];

export const ATTEMPT_KINDS = ["practice", "baseline", "assessment"] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

export const SCENARIO_SOURCES = ["model", "fallback"] as const;
export type ScenarioSource = (typeof SCENARIO_SOURCES)[number];

export const SETUP_STAGES = ["skills", "rate", "baseline", "done"] as const;
export type SetupStage = (typeof SETUP_STAGES)[number];

/** Pilot length and when the week-four assessment opens (R-ASMT-01). */
export const PILOT_DAYS = 28;
export const ASSESSMENT_OPENS_DAY = 22;
/** Seconds allowed per challenge (R-RESP-01). */
export const TIME_LIMIT_SECONDS = 120;
/** Mastery threshold: last 3 attempts average (R-MAST-01). */
export const MASTERY_AVERAGE = 8;
/** Baseline score that starts a skill at Applied (R-BASE-01). */
export const BASELINE_APPLIED_AT = 8;
/** R-SCORE-01: the most a response that isn't the keyed answer can score. Below BASELINE_APPLIED_AT and the 8.0 mastery bar. */
export const WRONG_MAX = 7;
