/**
 * Data for the home screen (lesson path), the progress dashboard and the top
 * bar (CLAUDE.md §10). Read-only, apart from logging the dashboard OUTPUT event.
 */
import { prisma } from "../db";
import { LEVEL_NAMES, SKILL_NAMES, type Level, type Skill } from "../content/schema";
import { growthVsBaseline, recentAverage } from "../engine/progress";
import { daysBetween, localDate, streak } from "../engine/xp";
import { logEvent } from "../events";
import { ASSESSMENT_OPENS_DAY, dailyGoal } from "../types";
import { engineChoice, loadLearner, type Learner } from "./plan";

export const NODES_PER_UNIT = 5;

export type NodeState = "completed" | "current" | "available" | "upcoming" | "locked";

export interface PathUnit {
  level: Level;
  levelName: string;
  unlocked: boolean;
  mastered: boolean;
  attempts: number;
  nodes: { index: number; state: NodeState; href: string | null }[];
}

export interface PathSection {
  skill: Skill;
  name: string;
  currentLevel: Level;
  currentLevelName: string;
  units: PathUnit[];
}

export async function topBar(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const today = localDate(new Date(), user.timezone);
  const days = await prisma.dailyActivity.findMany({ where: { userId, challengesCompleted: { gt: 0 } }, select: { date: true, challengesCompleted: true } });
  return {
    firstName: user.firstName,
    xp: user.xp,
    streak: streak(days.map((d) => d.date), today),
    today: { done: days.find((d) => d.date === today)?.challengesCompleted ?? 0, goal: dailyGoal(user.dailyTime) },
    isDemo: user.isDemo,
  };
}

/** Pilot day (1 = sign-up day) in the learner's local time. */
export function pilotDay(start: Date, now: Date, tz: string): number {
  return daysBetween(localDate(start, tz), localDate(now, tz)) + 1;
}

export async function assessmentStatus(userId: string, now = new Date()) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const day = pilotDay(user.pilotStartDate, now, user.timezone);
  const taken = (await prisma.attempt.count({ where: { userId, kind: "assessment" } })) > 0;
  return { day, open: day >= ASSESSMENT_OPENS_DAY && !taken, taken, opensOnDay: ASSESSMENT_OPENS_DAY };
}

function sections(l: Learner): PathSection[] {
  const pick = l.states.length ? engineChoice(l) : null;
  return l.states.map((s) => {
    const skill = s.skill as Skill;
    const units: PathUnit[] = ([0, 1, 2] as Level[]).map((level) => {
      const attempts = l.practice.filter((a) => a.skill === skill && a.level === level).length;
      const unlocked = level <= s.unlockedLevel;
      const mastered = level < s.unlockedLevel || (level === 2 && s.proMastered);
      const nextIdx = Math.min(attempts, NODES_PER_UNIT - 1);
      const isPick = pick?.skill === skill && pick.level === level;
      const href = `/play/start?skill=${skill}&level=${level}`;
      const nodes = Array.from({ length: NODES_PER_UNIT }, (_, index) => {
        if (!unlocked) return { index, state: "locked" as const, href: null };
        if (index === nextIdx && !(mastered && attempts >= NODES_PER_UNIT))
          return { index, state: (isPick ? "current" : "available") as NodeState, href: isPick ? "/play/start" : href };
        if (index < attempts) return { index, state: "completed" as const, href };
        return { index, state: "upcoming" as const, href: null };
      });
      return { level, levelName: LEVEL_NAMES[level], unlocked, mastered, attempts, nodes };
    });
    return { skill, name: SKILL_NAMES[skill], currentLevel: s.currentLevel as Level, currentLevelName: LEVEL_NAMES[s.currentLevel], units };
  });
}

export async function getPath(userId: string) {
  const l = await loadLearner(userId);
  if (!l) return null;
  const pick = l.states.length ? engineChoice(l) : null;
  return { sections: sections(l), pick: pick ? { skill: pick.skill, level: pick.level, name: SKILL_NAMES[pick.skill], levelName: LEVEL_NAMES[pick.level] } : null };
}

function gapNote(gap: number | null) {
  if (gap === null) return null;
  if (gap >= 3) return "You rated yourself higher than your quick test showed.";
  if (gap <= -3) return "You did better on the quick test than you expected.";
  return "Your self-rating matched your quick test.";
}

export async function getDashboard(userId: string) {
  const l = await loadLearner(userId);
  if (!l) return null;
  const skills = l.states.map((s) => {
    const skill = s.skill as Skill;
    const mine = l.practice.filter((a) => a.skill === skill);
    const atCurrent = mine.filter((a) => a.level === s.currentLevel).map((a) => a.score);
    const atStart = mine.filter((a) => a.level === (s.startLevel ?? 0)).map((a) => a.score);
    return {
      skill,
      name: SKILL_NAMES[skill],
      currentLevel: s.currentLevel as Level,
      currentLevelName: LEVEL_NAMES[s.currentLevel],
      unlockedLevel: s.unlockedLevel,
      startLevelName: LEVEL_NAMES[s.startLevel ?? 0],
      proMastered: s.proMastered,
      recentAverage: recentAverage(atCurrent),
      attemptsAtCurrent: atCurrent.length,
      baseline: s.baselineScore,
      growth: growthVsBaseline(s.baselineScore, atStart),
      attemptsAtStart: atStart.length,
      totalAttempts: mine.length,
      gapNote: gapNote(s.confidenceGap),
      unitsMastered: (s.proMastered ? 1 : 0) + Math.min(2, s.unlockedLevel),
    };
  });
  const bar = await topBar(userId);
  const assessment = await assessmentStatus(userId);
  const unitsMastered = skills.reduce((a, s) => a + s.unitsMastered, 0);
  await logEvent({
    userId,
    step: "dash",
    tag: "OUTPUT",
    payload: {
      levels: Object.fromEntries(skills.map((s) => [s.skill, s.currentLevelName])),
      recent: Object.fromEntries(skills.map((s) => [s.skill, s.recentAverage === null ? null : Number(s.recentAverage.toFixed(2))])),
      growth: Object.fromEntries(skills.map((s) => [s.skill, s.growth])),
      streak: bar.streak,
      xp: bar.xp,
    },
  });
  return { skills, bar, totalChallenges: l.practice.length, unitsMastered, unitsTotal: skills.length * 3, assessment };
}
