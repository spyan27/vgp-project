"use server";

import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/session";
import { branchFollowUp, claudePick, recordTimeout, retryScenario, startChallenge } from "@/lib/services/game";
import { chooseLevelFor, reportAnswer, submitAttempt, type SubmitResult } from "@/lib/services/attempt";

async function uid() {
  const id = await currentUserId();
  if (!id) redirect("/");
  return id;
}

/**
 * Steps 3, 4a, 4b and 4c, called from the "writing your scenario" screen
 * (/play/new) so the learner sees progress while the model works. Locked
 * units are refused exactly as in GET /play/start (RT-LVL-01).
 */
export async function startChallengeAction(skill?: string | null, level?: string | null, mode?: string | null): Promise<{ ok: true; scenarioId: string } | { ok: false; code: string }> {
  const userId = await uid();
  // Mix tab: the unit is picked by rule (proposed R-SEL-04), so any skill or level sent with it is ignored.
  const requested = mode === "mix" ? ({ mode: "mix" } as const) : skill ? { skill: String(skill), level: level === null || level === undefined || level === "" ? undefined : Number(level) } : undefined;
  try {
    const r = await startChallenge(userId, requested);
    return r.ok ? { ok: true, scenarioId: r.scenarioId } : { ok: false, code: r.code };
  } catch (e) {
    console.error("[play/new]", e);
    return { ok: false, code: "error" };
  }
}

export async function submitAction(scenarioId: string, response: unknown): Promise<SubmitResult> {
  try {
    return await submitAttempt(await uid(), String(scenarioId), response);
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    console.error("[submit]", e);
    return { status: "not-found", message: "Something went wrong saving your answer. Try again, or head back to the path." };
  }
}

export async function branchNextAction(scenarioId: string, optionId: string) {
  return branchFollowUp(await uid(), String(scenarioId), String(optionId));
}

export async function timeoutAction(scenarioId: string) {
  await recordTimeout(await uid(), String(scenarioId));
}

export async function retryAction(scenarioId: string) {
  return retryScenario(await uid(), String(scenarioId));
}

export async function chooseLevelAction(skill: string, level: number, via: "celebration" | "dashboard") {
  return chooseLevelFor(await uid(), String(skill), Number(level), via);
}

export async function reportAction(attemptId: string, note: string) {
  return reportAnswer(await uid(), String(attemptId), note);
}

/** "Let Claude play" (demo feature flag): Claude picks an answer; the learner still taps Check. */
export async function claudePickAction(scenarioId: string, step1Choice: string | null) {
  try {
    return await claudePick(await uid(), String(scenarioId), step1Choice === null ? null : String(step1Choice));
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
    console.error("[claude-play]", e);
    return { ok: false as const, message: "Claude couldn’t answer just now. Pick one yourself." };
  }
}
