/**
 * Steps 3 and 4a as a service: load the learner's state, pick the skill
 * (R-SEL-01, the learner's own choice of an unlocked unit, or a Mix pick under
 * proposed R-SEL-04), and plan the template (R-SEL-02, R-SEL-03). Every
 * decision is logged as an event.
 */
import { prisma } from "../db";
import { getContent, servedTemplates } from "../content/load";
import { SKILLS, type Level, type Skill, type Template } from "../content/schema";
import { canOpenUnit, pickMixUnit, pickSkill, planScenario, rankSkills, type SkillSnapshot } from "../engine/selection";
import { mixSkills } from "./mix";
import { logEvent } from "../events";
import type { PreferredFormat } from "../types";

export async function loadLearner(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { skills: true } });
  if (!user) return null;
  const practice = await prisma.attempt.findMany({ where: { userId, kind: "practice" }, orderBy: { createdAt: "asc" } });
  const states = SKILLS.map((s) => user.skills.find((x) => x.skill === s)).filter((s): s is NonNullable<typeof s> => !!s);
  return { user, states, practice };
}
export type Learner = NonNullable<Awaited<ReturnType<typeof loadLearner>>>;

export function snapshots(l: Learner): SkillSnapshot[] {
  return l.states.map((s) => {
    const mine = l.practice.filter((a) => a.skill === s.skill);
    return {
      skill: s.skill as Skill,
      currentLevel: s.currentLevel as Level,
      baselineScore: s.baselineScore,
      confidence: s.confidence,
      proMastered: s.proMastered,
      scoresAtCurrentLevel: mine.filter((a) => a.level === s.currentLevel).map((a) => a.score),
      lastPracticedAt: mine.length ? mine[mine.length - 1].createdAt.getTime() : null,
    };
  });
}

/** The unit the engine would pick right now (for highlighting the "current" node). */
export function engineChoice(l: Learner) {
  return pickSkill(snapshots(l));
}

export type PlanResult =
  | { ok: true; skill: Skill; level: Level; template: Template; chosenBy: "RULE" | "PERSON" }
  | { ok: false; error: string; code: "locked" | "not-chosen" | "no-content" | "no-user" };

/** What to plan: the engine's pick, a unit the learner chose, or a Mix pick avoiding `previousSkill`. */
export type PlanRequest = { skill?: string; level?: number } | { mode: "mix"; previousSkill: Skill | null };

export async function planNext(userId: string, requested?: PlanRequest, random?: () => number): Promise<PlanResult> {
  const l = await loadLearner(userId);
  if (!l || !l.states.length) return { ok: false, error: "Finish setup first.", code: "no-user" };

  let skill: Skill;
  let level: Level;
  let chosenBy: "RULE" | "PERSON";
  if (requested && "mode" in requested) {
    // The learner chose the Mix tab (PERSON); the unit is then picked by rule (proposed R-SEL-04).
    await logEvent({ userId, step: "s3", tag: "PERSON", ruleId: "R-SEL-04", payload: { mode: "mix" } });
    const mix = pickMixUnit({ skills: mixSkills(l.states), previousSkill: requested.previousSkill, random });
    await logEvent({ userId, step: "s3", tag: "RULE", ruleId: "R-SEL-04", payload: { mode: "mix", pick: mix.pick, candidates: mix.candidates, excluded: mix.excluded, previousSkill: requested.previousSkill } });
    if (!mix.pick) return { ok: false, error: "There’s no practice ready for your skills yet.", code: "no-content" };
    skill = mix.pick.skill;
    level = mix.pick.level;
    chosenBy = "RULE";
  } else if (requested?.skill !== undefined) {
    const state = l.states.find((s) => s.skill === requested.skill);
    const lv = Number(requested.level ?? state?.currentLevel);
    if (!state) {
      await logEvent({ userId, step: "s3", tag: "PERSON", ruleId: "R-LVL-01", payload: { refused: true, reason: "skill not chosen", requested } });
      return { ok: false, error: "That skill isn’t part of your plan.", code: "not-chosen" };
    }
    // RT-LVL-01: a locked level can't be opened, even by URL.
    if (!canOpenUnit(state, lv)) {
      await logEvent({ userId, step: "s3", tag: "PERSON", ruleId: "R-LVL-01", payload: { refused: true, reason: "level locked", requested, unlockedLevel: state.unlockedLevel } });
      return { ok: false, error: "That level is still locked. Average 8 on your last three tries at the level below, across at least two different situations, to unlock it.", code: "locked" };
    }
    skill = state.skill as Skill;
    level = lv as Level;
    chosenBy = "PERSON";
    await logEvent({ userId, step: "s3", tag: "PERSON", ruleId: "R-SEL-01", payload: { skill, level, chosenFromPath: true } });
  } else {
    const ranking = rankSkills(snapshots(l));
    skill = ranking[0].skill;
    level = ranking[0].level;
    chosenBy = "RULE";
    await logEvent({
      userId,
      step: "s3",
      tag: "RULE",
      ruleId: "R-SEL-01",
      payload: { skill, level, compared: ranking.map((r) => ({ skill: r.skill, value: Number(r.value.toFixed(2)), source: r.source, attempts: r.attemptsUsed })) },
    });
  }

  const templates = servedTemplates(getContent(), skill, level);
  if (!templates.length) return { ok: false, error: "There’s no practice ready for this unit yet. Try another one.", code: "no-content" };
  const plan = planScenario({
    templates,
    unitAttempts: l.practice
      .filter((a) => a.skill === skill && a.level === level)
      .map((a) => ({ templateId: a.templateId, score: a.score, createdAt: a.createdAt.getTime() })),
    preferredFormat: l.user.preferredFormat as PreferredFormat,
    random,
  });
  await logEvent({
    userId,
    step: "s4a",
    tag: "RULE",
    ruleId: plan.ruleId,
    payload: { skill, level, templateId: plan.template.id, format: plan.template.format, reason: plan.reason, candidates: plan.candidates, usage: plan.usage },
  });
  return { ok: true, skill, level, template: plan.template, chosenBy };
}
