/**
 * The Mix tab (CLAUDE.md §14, proposed R-SEL-04): rounds of MIX_ROUND_SIZE
 * scored challenges drawn from the learner's chosen skills at their current
 * level. A round is tracked on ScenarioInstance (mode "mix", roundId,
 * roundIndex), so a reload never loses it. Only scored attempts fill a slot:
 * a challenge left half-done, or timed out and abandoned, doesn't count.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "../db";
import { getContent, servedTemplates } from "../content/load";
import { LEVEL_NAMES, SKILLS, type Level, type Skill } from "../content/schema";
import { MIX_ROUND_SIZE, type MixSkill } from "../engine/selection";

export const SKILL_NAMES: Record<Skill, string> = { comm: "Communication", prio: "Prioritization", meet: "Meetings", mist: "Handling mistakes" };

export interface RoundState {
  roundId: string;
  /** Scored challenges so far in this round. */
  scored: number;
  finished: boolean;
}

/** The learner's latest Mix round, if any. */
export async function latestRound(userId: string): Promise<RoundState | null> {
  const last = await prisma.scenarioInstance.findFirst({ where: { userId, mode: "mix", roundId: { not: null } }, orderBy: { createdAt: "desc" } });
  if (!last?.roundId) return null;
  const scored = await prisma.attempt.count({ where: { userId, kind: "practice", scenario: { roundId: last.roundId } } });
  return { roundId: last.roundId, scored, finished: scored >= MIX_ROUND_SIZE };
}

/** The skill of the learner's most recent Mix scenario: the next pick avoids it (R-SEL-04). */
export async function previousMixSkill(userId: string): Promise<Skill | null> {
  const last = await prisma.scenarioInstance.findFirst({ where: { userId, mode: "mix" }, orderBy: { createdAt: "desc" } });
  if (!last) return null;
  return getContent().templates.find((t) => t.id === last.templateId)?.skill ?? null;
}

/** Where the next Mix scenario goes: the open round, or a new one when there is none or it's finished. */
export async function nextRoundSlot(userId: string, newId: () => string = randomUUID): Promise<{ roundId: string; roundIndex: number; newRound: boolean }> {
  const r = await latestRound(userId);
  if (!r || r.finished) return { roundId: newId(), roundIndex: 1, newRound: true };
  return { roundId: r.roundId, roundIndex: r.scored + 1, newRound: false };
}

/** The units a learner's Mix draws from: each chosen skill at its current level. */
export function mixSkills(states: { skill: string; currentLevel: number; unlockedLevel: number }[]): MixSkill[] {
  const content = getContent();
  return SKILLS.flatMap((skill) => {
    const s = states.find((x) => x.skill === skill);
    if (!s) return [];
    const level = s.currentLevel as Level;
    return [{ skill, currentLevel: level, unlockedLevel: s.unlockedLevel, hasContent: servedTemplates(content, skill, level).length > 0 }];
  });
}

/** What the Mix tab shows: the units in the mix and the round in progress or just finished. */
export async function mixHome(userId: string) {
  const states = await prisma.skillState.findMany({ where: { userId } });
  const units = mixSkills(states).map((u) => ({ skill: u.skill, name: SKILL_NAMES[u.skill], level: u.currentLevel, levelName: LEVEL_NAMES[u.currentLevel], ready: u.hasContent }));
  const round = await latestRound(userId);
  return { units, size: MIX_ROUND_SIZE, round };
}

export interface RoundRow {
  index: number;
  skill: Skill;
  skillName: string;
  levelName: string;
  title: string;
  score: number;
  xp: number;
}

/** A round's scored challenges in order, for the summary screen. Only the learner's own rounds. */
export async function roundSummary(userId: string, roundId: string): Promise<{ rows: RoundRow[]; xp: number; finished: boolean; size: number } | null> {
  const scenarios = await prisma.scenarioInstance.findMany({ where: { userId, roundId, mode: "mix" }, include: { attempts: true }, orderBy: { createdAt: "asc" } });
  if (!scenarios.length) return null;
  const templates = getContent().templates;
  const rows: RoundRow[] = scenarios
    .filter((s) => s.attempts.length)
    .map((s, i) => {
      const a = s.attempts[0];
      const t = templates.find((x) => x.id === s.templateId);
      const skill = a.skill as Skill;
      return { index: i + 1, skill, skillName: SKILL_NAMES[skill], levelName: LEVEL_NAMES[a.level as Level], title: t?.title ?? s.templateId, score: a.score, xp: a.score * 10 };
    });
  return { rows, xp: rows.reduce((n, r) => n + r.xp, 0), finished: rows.length >= MIX_ROUND_SIZE, size: MIX_ROUND_SIZE };
}
