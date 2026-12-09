/**
 * Submitting a challenge: step 5 (check response), 6 (score), 7 (explain),
 * 8 (update skills), 9 (award XP), mastery and unlocks (step 10). Step 11
 * (choose level) is `chooseLevelFor`.
 */
import { prisma } from "../db";
import { getContent, servedTemplates, servedTileReasons } from "../content/load";
import { LEVEL_NAMES, type Level, type Skill, type WritingStyle } from "../content/schema";
import { explainScore } from "../ai/explain";
import { evaluateMastery, chooseLevel, growthVsBaseline, recentAverage, type MasteryOutcome } from "../engine/progress";
import { band, parseResponse, rawScore, scoreResponse, WRONG_MAX, type Band } from "../engine/scoring";
import { fillStrings, fillTemplate, peopleNames } from "../engine/slots";
import { buildReview, type Review } from "../engine/review";
import { awardXp, localDate, streak } from "../engine/xp";
import { MIX_ROUND_SIZE } from "../engine/selection";
import { logEvent } from "../events";
import { toJson } from "../json";
import { dailyGoal, TIME_LIMIT_SECONDS } from "../types";
import { defaultDeps, loadScenario, TIME_GRACE_SECONDS, type Deps } from "./game";

export interface ScoredResult {
  status: "scored";
  attemptId: string;
  skill: Skill;
  level: Level;
  /** True when the key's partial credit was above WRONG_MAX and the score was held at it (R-SCORE-01). */
  capped: boolean;
  score: number;
  band: Band;
  explanation: string;
  explanationSource: "model" | "fallback";
  /** Direct right/wrong per part, with the key's reasoning (feedback sheet). */
  review: Review;
  xp: { earned: number; bonus: number; total: number };
  streak: number;
  today: { done: number; goal: number };
  unit: { recentAverage: number | null; attemptsAtLevel: number; growth: number | null };
  mastery: MasteryOutcome & { skill: Skill; level: Level; nextLevelName?: string; evidence?: MasteryEvidence[] };
  /** Set when this challenge was part of a Mix round (CLAUDE.md §14): scored so far, out of `size`. */
  mix?: { roundId: string; scored: number; size: number; finished: boolean };
}

/** The last 3 attempts that earned mastery, shown on the celebration screen (R-MAST-01). */
export interface MasteryEvidence {
  title: string;
  score: number;
}

export type SubmitResult =
  | ScoredResult
  | { status: "retry"; reason: "blank"; message: string }
  | { status: "timeout"; message: string }
  | { status: "already-scored" | "not-found"; message: string };

export async function submitAttempt(userId: string, scenarioId: string, raw: unknown, deps: Deps = defaultDeps()): Promise<SubmitResult> {
  const l = await loadScenario(userId, scenarioId);
  if (!l) return { status: "not-found", message: "That challenge isn’t available anymore. Head back to the path for a new one." };
  if (l.si.attempts.length) return { status: "already-scored", message: "You’ve already answered this one. Start a new challenge from the path." };
  const { template, display, values, user } = l;
  const now = deps.now();

  // Step 5, check response (R-RESP-01): timed out or blank → not scored, no attempt, retry offered.
  const elapsed = (now.getTime() - l.si.servedAt.getTime()) / 1000;
  if (elapsed > TIME_LIMIT_SECONDS + TIME_GRACE_SECONDS) {
    await deps.log({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, timedOut: true, elapsedSeconds: Math.round(elapsed), scored: false } });
    return { status: "timeout", message: "Time’s up. This one wasn’t scored. Take another run at the same situation." };
  }
  const response = parseResponse(template, raw);
  if (!response) {
    await deps.log({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, blank: true, scored: false } });
    const message = template.format === "order" ? "Place every tile to check your answer." : template.format === "build" ? "Fill every part of the reply to check your answer." : "Pick an answer to continue.";
    return { status: "retry", reason: "blank", message };
  }
  await deps.log({ userId, step: "resp", tag: "INPUT", payload: { scenarioId, templateId: template.id, format: template.format, response } });
  await deps.log({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, complete: true, elapsedSeconds: Math.round(elapsed) } });

  // Step 6, score from the key only (R-SCORE-01).
  const score = scoreResponse(template, response);
  const partial = rawScore(template, response);
  const capped = partial > score;
  await deps.log({ userId, step: "s6", tag: "RULE", ruleId: "R-SCORE-01", payload: { scenarioId, templateId: template.id, format: template.format, score, ...(capped ? { partialCredit: partial, cappedAt: WRONG_MAX } : {}) } });

  // Step 7, explain (R-EXPL-01). The model gets the scenario with {name} kept as a placeholder (R-PRIV-01).
  const forModel = fillTemplate(template, values, getContent().slots, "{name}");
  const ex = await explainScore({
    userId,
    scenarioForModel: forModel.filled,
    sender: forModel.sender,
    response,
    score,
    people: peopleNames(values),
    learnerName: user.firstName,
    model: deps.model,
    log: deps.log,
  });

  // Step 8, save the attempt and update skills.
  const skill = template.skill;
  const level = template.level;
  const state = await prisma.skillState.findUnique({ where: { userId_skill: { userId, skill } } });
  if (!state) return { status: "not-found", message: "That skill isn’t part of your plan." };
  const attempt = await prisma.attempt.create({
    data: {
      userId,
      scenarioId,
      templateId: template.id,
      contentVersion: l.si.contentVersion,
      skill,
      level,
      format: template.format,
      response: toJson(response),
      score,
      explanation: ex.text,
      explanationSource: ex.source,
      kind: "practice",
      answeredBy: l.si.claudeAssisted ? "claude" : "learner",
      createdAt: now,
    },
  });
  const practice = await prisma.attempt.findMany({ where: { userId, kind: "practice", skill }, orderBy: { createdAt: "asc" } });
  const atLevelAttempts = practice.filter((a) => a.level === level);
  const atLevel = atLevelAttempts.map((a) => a.score);
  const atStart = practice.filter((a) => a.level === (state.startLevel ?? 0)).map((a) => a.score);
  const recent = recentAverage(atLevel);
  const growth = growthVsBaseline(state.baselineScore, atStart);
  await deps.log({
    userId,
    step: "s8",
    tag: "RULE",
    payload: { skill, level, last3Average: recent, attemptsAtLevel: atLevel.length, baseline: state.baselineScore, growthVsBaseline: growth },
  });

  // Step 9, award XP: points, streak, daily goal (R-XP-01).
  const today = localDate(now, user.timezone);
  const day = await prisma.dailyActivity.findUnique({ where: { userId_date: { userId, date: today } } });
  const goal = dailyGoal(user.dailyTime);
  const award = awardXp({ score, dailyGoal: goal, completedBefore: day?.challengesCompleted ?? 0, bonusAlreadyAwarded: day?.goalBonusAwarded ?? false });
  await prisma.dailyActivity.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, challengesCompleted: award.completedToday, goalBonusAwarded: award.bonus > 0 },
    update: { challengesCompleted: award.completedToday, ...(award.bonus > 0 ? { goalBonusAwarded: true } : {}) },
  });
  const updatedUser = await prisma.user.update({ where: { id: userId }, data: { xp: { increment: award.earned + award.bonus } } });
  const days = await prisma.dailyActivity.findMany({ where: { userId, challengesCompleted: { gt: 0 } }, select: { date: true } });
  const streakNow = streak(days.map((d) => d.date), today);
  await deps.log({
    userId,
    step: "s9",
    tag: "RULE",
    ruleId: "R-XP-01",
    payload: { earned: award.earned, goalBonus: award.bonus, totalXp: updatedUser.xp, streak: streakNow, today: award.completedToday, dailyGoal: goal, localDate: today },
  });

  // Mastered? (R-MAST-01) → unlock the next level (step 10). currentLevel never changes here (R-LVL-01).
  const served = servedTemplates(getContent(), skill, level).length;
  const { outcome, next } = evaluateMastery(state, level, { scores: atLevel, templateIds: atLevelAttempts.map((a) => a.templateId), servedTemplates: served });
  if (next.unlockedLevel !== state.unlockedLevel || next.proMastered !== state.proMastered) {
    await prisma.skillState.update({ where: { id: state.id }, data: { unlockedLevel: Math.max(state.unlockedLevel, next.unlockedLevel), proMastered: next.proMastered } });
  }
  const last3Templates = atLevelAttempts.slice(-3).map((a) => a.templateId);
  await deps.log({ userId, step: "mast", tag: "RULE", ruleId: "R-MAST-01", payload: { skill, level, ...outcome, last3Templates, servedTemplates: served } });
  const titleOf = (id: string) => getContent().templates.find((x) => x.id === id)?.title ?? id;
  const evidence =
    outcome.status === "unlocked" || outcome.status === "pro-mastered"
      ? atLevelAttempts.slice(-3).map((a) => ({ title: titleOf(a.templateId), score: a.score }))
      : undefined;
  if (outcome.status === "unlocked")
    await deps.log({ userId, step: "s10", tag: "RULE", ruleId: "R-MAST-01", payload: { skill, unlocked: LEVEL_NAMES[outcome.unlockedLevel], currentLevel: state.currentLevel, awaitingLearnerChoice: true } });

  // Mix round progress (proposed R-SEL-04): only scored attempts fill a slot.
  const mix = l.si.mode === "mix" && l.si.roundId ? await prisma.attempt.count({ where: { userId, kind: "practice", scenario: { roundId: l.si.roundId } } }) : null;

  const reasons = servedTileReasons(getContent(), template.id);
  const review = buildReview(display.filled, response, reasons ? fillStrings(reasons, values, user.firstName) : null, (user.writingStyle as WritingStyle | null) ?? null);

  return {
    status: "scored",
    attemptId: attempt.id,
    capped,
    skill,
    level,
    score,
    band: band(score),
    explanation: ex.text,
    explanationSource: ex.source,
    review,
    xp: { earned: award.earned, bonus: award.bonus, total: updatedUser.xp },
    streak: streakNow,
    today: { done: award.completedToday, goal },
    unit: { recentAverage: recent, attemptsAtLevel: atLevel.length, growth },
    mastery: { ...outcome, skill, level, nextLevelName: outcome.status === "unlocked" ? LEVEL_NAMES[outcome.unlockedLevel] : undefined, evidence },
    ...(mix !== null && l.si.roundId ? { mix: { roundId: l.si.roundId, scored: mix, size: MIX_ROUND_SIZE, finished: mix >= MIX_ROUND_SIZE } } : {}),
  };
}

/** Step 11 (PERSON, R-LVL-01): move up, keep practicing, or switch to any unlocked level. */
export async function chooseLevelFor(userId: string, skill: string, target: number, via: "celebration" | "dashboard"): Promise<{ ok: boolean; message?: string }> {
  const state = await prisma.skillState.findUnique({ where: { userId_skill: { userId, skill } } });
  if (!state) return { ok: false, message: "That skill isn’t part of your plan." };
  const r = chooseLevel(state, target);
  if (!r.ok) {
    await logEvent({ userId, step: "s11", tag: "PERSON", ruleId: "R-LVL-01", payload: { skill, requested: target, refused: true, unlockedLevel: state.unlockedLevel } });
    return { ok: false, message: "That level is still locked." };
  }
  if (r.next.currentLevel !== state.currentLevel) await prisma.skillState.update({ where: { id: state.id }, data: { currentLevel: r.next.currentLevel } });
  await logEvent({
    userId,
    step: "s11",
    tag: "PERSON",
    ruleId: "R-LVL-01",
    payload: { skill, from: LEVEL_NAMES[state.currentLevel], to: LEVEL_NAMES[r.next.currentLevel], via, keptPracticing: r.next.currentLevel === state.currentLevel },
  });
  return { ok: true };
}

/** "This answer seems wrong" (CLAUDE.md §3). The note is stored, never sent to the model or logged (R-PRIV-01). */
export async function reportAnswer(userId: string, attemptId: string, note: unknown): Promise<{ ok: boolean; message: string }> {
  const a = await prisma.attempt.findFirst({ where: { id: attemptId, userId } });
  if (!a) return { ok: false, message: "We couldn’t find that answer. Try again from the feedback screen." };
  const text = typeof note === "string" ? note.trim().slice(0, 500) : "";
  await prisma.report.create({ data: { userId, attemptId, note: text || null } });
  await logEvent({ userId, step: "report", tag: "PERSON", payload: { attemptId, templateId: a.templateId, hasNote: !!text } });
  return { ok: true, message: "Thanks. Our team will review this one." };
}
