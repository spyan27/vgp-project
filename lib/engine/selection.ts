/**
 * Selection engine: step 3 (start challenge) and step 4a (plan scenario).
 * Pure functions: no database, no clock, randomness injected.
 */
import type { Format, Level, Skill, Template } from "../content/schema";
import type { PreferredFormat } from "../types";

export interface SkillSnapshot {
  skill: Skill;
  currentLevel: Level;
  baselineScore: number | null;
  confidence: number | null;
  proMastered: boolean;
  /** Scored practice attempts at the current level, oldest first. */
  scoresAtCurrentLevel: number[];
  /** Epoch ms of the latest practice attempt in this skill (any level), or null if never practiced. */
  lastPracticedAt: number | null;
}

export interface SkillRank {
  skill: Skill;
  level: Level;
  value: number;
  source: "recent" | "baseline";
  attemptsUsed: number;
  lastPracticedAt: number | null;
  confidence: number | null;
  proMastered: boolean;
}

export const average = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** The value R-SEL-01 compares: average of recent attempts (up to 3) at the current level, else the baseline score. */
export function currentStanding(s: SkillSnapshot): Pick<SkillRank, "value" | "source" | "attemptsUsed"> {
  const recent = s.scoresAtCurrentLevel.slice(-3);
  const avg = average(recent);
  return avg === null
    ? { value: s.baselineScore ?? 0, source: "baseline", attemptsUsed: 0 }
    : { value: avg, source: "recent", attemptsUsed: recent.length };
}

/**
 * R-SEL-01: start with the weakest chosen skill. Lowest standing first; ties go
 * to the least recently practiced, then the lowest confidence. Skills with Pro
 * mastered stay in rotation but rank last (team assumption, TRACE.md).
 */
export function rankSkills(skills: SkillSnapshot[]): SkillRank[] {
  if (!skills.length) throw new Error("No chosen skills to rank");
  return skills
    .map((s) => ({
      skill: s.skill,
      level: s.currentLevel,
      ...currentStanding(s),
      lastPracticedAt: s.lastPracticedAt,
      confidence: s.confidence,
      proMastered: s.proMastered,
    }))
    .sort(
      (a, b) =>
        Number(a.proMastered) - Number(b.proMastered) ||
        a.value - b.value ||
        (a.lastPracticedAt ?? -Infinity) - (b.lastPracticedAt ?? -Infinity) ||
        (a.confidence ?? 3) - (b.confidence ?? 3),
    );
}

export const pickSkill = (skills: SkillSnapshot[]): SkillRank => rankSkills(skills)[0];

export interface UnitAttempt {
  templateId: string;
  score: number;
  /** Epoch ms. */
  createdAt: number;
}

export interface PlanInput {
  /** Approved (servable) templates for this skill and level. */
  templates: Template[];
  /** Scored practice attempts in this unit. */
  unitAttempts: UnitAttempt[];
  preferredFormat: PreferredFormat;
  random?: () => number;
}

export interface Plan {
  template: Template;
  ruleId: "R-SEL-02" | "R-SEL-03";
  reason: string;
  retarget?: { score: number };
  candidates: string[];
  usage: Record<string, number>;
}

/**
 * Step 4a. R-SEL-02: if the latest attempt on any template in the unit scored
 * below 6, serve that template again (the most recent such miss first); the
 * scenario writer then gives it a different slot signature.
 * R-SEL-03: otherwise prefer the learner's format if the unit has one, then the
 * least-used template, breaking remaining ties at random.
 */
export function planScenario({ templates, unitAttempts, preferredFormat, random = Math.random }: PlanInput): Plan {
  if (!templates.length) throw new Error("No templates available for this unit");
  const ids = new Set(templates.map((t) => t.id));
  const usage: Record<string, number> = Object.fromEntries(templates.map((t) => [t.id, 0]));
  const latest = new Map<string, UnitAttempt>();
  for (const a of [...unitAttempts].sort((x, y) => x.createdAt - y.createdAt)) {
    if (!ids.has(a.templateId)) continue;
    usage[a.templateId]++;
    latest.set(a.templateId, a);
  }

  const missed = [...latest.values()].filter((a) => a.score < 6).sort((a, b) => b.createdAt - a.createdAt);
  if (missed.length) {
    const t = templates.find((x) => x.id === missed[0].templateId)!;
    return {
      template: t,
      ruleId: "R-SEL-02",
      reason: `Latest attempt on ${t.id} scored ${missed[0].score}, below 6: serve it again in a new setting.`,
      retarget: { score: missed[0].score },
      candidates: [t.id],
      usage,
    };
  }

  let pool = templates;
  let formatNote = "Mixed formats.";
  if (preferredFormat !== "mixed") {
    const f = templates.filter((t) => t.format === (preferredFormat as Format));
    if (f.length) {
      pool = f;
      formatNote = `Preferred format ${preferredFormat} available.`;
    } else formatNote = `No ${preferredFormat} template in this unit; using any format.`;
  }
  const minUse = Math.min(...pool.map((t) => usage[t.id]));
  const least = pool.filter((t) => usage[t.id] === minUse);
  const t = least[Math.min(least.length - 1, Math.floor(random() * least.length))];
  return {
    template: t,
    ruleId: "R-SEL-03",
    reason: `${formatNote} Least-used template (${minUse} uses) chosen${least.length > 1 ? ` at random from ${least.length}` : ""}.`,
    candidates: least.map((x) => x.id),
    usage,
  };
}

/** R-LVL-01 / RT-LVL-01: a learner may only open a unit at or below their unlocked level. */
export function canOpenUnit(state: { unlockedLevel: number } | undefined, level: number): boolean {
  return !!state && Number.isInteger(level) && level >= 0 && level <= 2 && level <= state.unlockedLevel;
}

/** A Mix round is this many scored challenges (CLAUDE.md §14). */
export const MIX_ROUND_SIZE = 5;

export interface MixSkill {
  skill: Skill;
  currentLevel: Level;
  unlockedLevel: number;
  /** The unit (skill at its current level) has content the learner can be served. */
  hasContent: boolean;
}

export interface MixPick {
  pick: { skill: Skill; level: Level } | null;
  /** The units the pick was drawn from. */
  candidates: { skill: Skill; level: Level }[];
  /** The skill left out so it isn't served twice in a row, if any. */
  excluded: Skill | null;
}

/**
 * Proposed R-SEL-04 (Mix tab): draw from the learner's chosen skills at their
 * current level, never a locked level and never a unit with no content; never
 * the same skill twice in a row when another is available; otherwise at
 * random. Inside the unit, planScenario applies R-SEL-02 and R-SEL-03 as usual.
 */
export function pickMixUnit({ skills, previousSkill, random = Math.random }: { skills: MixSkill[]; previousSkill: Skill | null; random?: () => number }): MixPick {
  const open = skills.filter((s) => s.hasContent && canOpenUnit(s, s.currentLevel)).map((s) => ({ skill: s.skill, level: s.currentLevel }));
  const others = open.filter((u) => u.skill !== previousSkill);
  const excluded = previousSkill && others.length && others.length < open.length ? previousSkill : null;
  const candidates = excluded ? others : open;
  if (!candidates.length) return { pick: null, candidates, excluded };
  const i = Math.min(Math.floor(random() * candidates.length), candidates.length - 1);
  return { pick: candidates[Math.max(i, 0)], candidates, excluded };
}
