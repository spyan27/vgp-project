/**
 * Standard item sets: the baseline test (step 2b, R-BASE-01) and the
 * week-four assessment (R-ASMT-01). Same items for everyone, no slots, no
 * feedback until the whole set is done.
 */
import { optionOrder } from "../engine/shuffle";
import { prisma } from "../db";
import { getContent, servedAssessment, servedBaseline } from "../content/load";
import { SKILLS, type Skill, type StandardItem } from "../content/schema";
import { confidenceGap, scoreStandard, startLevelFor } from "../engine/baseline";
import { logEvent } from "../events";
import { toJson } from "../json";
import type { Result } from "./setup";

export type StandardKind = "baseline" | "assessment";

/** What the browser sees: no points, no keyed answer. */
export interface StandardItemView {
  id: string;
  skill: Skill;
  title: string;
  channel: string;
  stakes: string;
  sender: { name: string; role: string };
  body: string;
  prompt: string;
  options: { id: string; text: string }[];
}

export const toStandardView = (i: StandardItem): StandardItemView => ({
  id: i.id,
  skill: i.skill,
  title: i.title,
  channel: i.channel,
  stakes: i.stakes,
  sender: i.sender,
  body: i.body,
  prompt: i.prompt,
  // Fixed order seeded by the item id, so the keyed "a" isn't always first and everyone still sees the same item (R-BASE-01).
  options: optionOrder(i.options, i.id).map((o) => ({ id: o.id, text: o.text })),
});

/** The items a learner gets, in a fixed skill order: identical for everyone with the same skills. */
export function itemsFor(kind: StandardKind, skills: string[]): StandardItem[] {
  const chosen = SKILLS.filter((s) => skills.includes(s));
  const items = kind === "baseline" ? servedBaseline(getContent(), chosen) : servedAssessment(getContent(), chosen);
  return chosen.map((s) => items.find((i) => i.skill === s)).filter((i): i is StandardItem => !!i);
}

export interface StandardResult {
  skill: Skill;
  itemId: string;
  score: number;
  startLevel?: number;
  confidence?: number | null;
  gap?: number;
  baselineScore?: number | null;
}

function checkAnswers(items: StandardItem[], answers: Record<string, unknown>): Result<Record<string, string>> {
  const clean: Record<string, string> = {};
  for (const it of items) {
    const a = answers[it.id];
    if (typeof a !== "string" || !it.options.some((o) => o.id === a))
      return { ok: false, error: "Answer every question to see your results." };
    clean[it.id] = a;
  }
  return { ok: true, value: clean };
}

/** Step 2b: score the baseline, set starting levels, save confidence gaps (R-BASE-01). */
export async function submitBaseline(userId: string, answers: Record<string, unknown>): Promise<Result<StandardResult[]>> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { skills: true } });
  if (!user) return { ok: false, error: "Please sign in again." };
  if (user.setupStage !== "baseline") return { ok: false, error: "You’ve already taken the quick test." };
  const items = itemsFor("baseline", user.skills.map((s) => s.skill));
  const checked = checkAnswers(items, answers);
  if (!checked.ok) {
    await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { kind: "baseline", blank: true } });
    return checked;
  }
  const version = getContent().version;
  const results: StandardResult[] = [];
  for (const it of items) {
    const choice = checked.value[it.id];
    const score = scoreStandard(it.options, choice);
    const state = user.skills.find((s) => s.skill === it.skill)!;
    const level = startLevelFor(score);
    const gap = confidenceGap(state.confidence ?? 3, score);
    await prisma.$transaction([
      prisma.attempt.create({
        data: { userId, templateId: it.id, contentVersion: version, skill: it.skill, level: 0, format: "mc", response: toJson(choice), score, kind: "baseline" },
      }),
      prisma.skillState.update({
        where: { id: state.id },
        data: { baselineScore: score, startLevel: level, currentLevel: level, unlockedLevel: level, confidenceGap: gap },
      }),
    ]);
    await logEvent({
      userId,
      step: "s2b",
      tag: "RULE",
      ruleId: "R-BASE-01",
      payload: { skill: it.skill, itemId: it.id, choice, score, startLevel: level, confidence: state.confidence, gap },
    });
    results.push({ skill: it.skill, itemId: it.id, score, startLevel: level, confidence: state.confidence, gap });
  }
  await prisma.user.update({ where: { id: userId }, data: { setupStage: "done" } });
  await logEvent({ userId, step: "s2b", tag: "OUTPUT", ruleId: "R-BASE-01", payload: { resultsShown: results.map((r) => [r.skill, r.score]) } });
  return { ok: true, value: results };
}

/** Week-four assessment: scored like the baseline, never changes levels (R-ASMT-01). */
export async function submitAssessment(userId: string, answers: Record<string, unknown>): Promise<Result<StandardResult[]>> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { skills: true } });
  if (!user) return { ok: false, error: "Please sign in again." };
  if (await prisma.attempt.count({ where: { userId, kind: "assessment" } }))
    return { ok: false, error: "You’ve already taken the week-four check-in." };
  const items = itemsFor("assessment", user.skills.map((s) => s.skill));
  if (!items.length) return { ok: false, error: "The week-four check-in isn’t ready yet. Try again later." };
  const checked = checkAnswers(items, answers);
  if (!checked.ok) {
    await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { kind: "assessment", blank: true } });
    return checked;
  }
  const version = getContent().version;
  const results: StandardResult[] = [];
  for (const it of items) {
    const choice = checked.value[it.id];
    const score = scoreStandard(it.options, choice);
    const state = user.skills.find((s) => s.skill === it.skill)!;
    await prisma.attempt.create({
      data: { userId, templateId: it.id, contentVersion: version, skill: it.skill, level: 0, format: "mc", response: toJson(choice), score, kind: "assessment" },
    });
    await logEvent({
      userId,
      step: "asmt",
      tag: "RULE",
      ruleId: "R-ASMT-01",
      payload: { skill: it.skill, itemId: it.id, choice, score, baselineScore: state.baselineScore, levelsChanged: false },
    });
    results.push({ skill: it.skill, itemId: it.id, score, baselineScore: state.baselineScore });
  }
  return { ok: true, value: results };
}

/** Results for a finished set, rebuilt from saved attempts (for the results screens). */
export async function standardResults(userId: string, kind: StandardKind) {
  const [attempts, states] = await Promise.all([
    prisma.attempt.findMany({ where: { userId, kind }, orderBy: { createdAt: "asc" } }),
    prisma.skillState.findMany({ where: { userId } }),
  ]);
  return SKILLS.flatMap((skill) => {
    const a = attempts.filter((x) => x.skill === skill).at(-1);
    const s = states.find((x) => x.skill === skill);
    if (!a || !s) return [];
    return [{ skill, score: a.score, baselineScore: s.baselineScore, startLevel: s.startLevel, confidence: s.confidence, gap: s.confidenceGap }];
  });
}
