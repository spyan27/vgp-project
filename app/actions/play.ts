"use server";

import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/session";
import { branchFollowUp, recordTimeout, retryScenario } from "@/lib/services/game";
import { chooseLevelFor, reportAnswer, submitAttempt, type SubmitResult } from "@/lib/services/attempt";

async function uid() {
  const id = await currentUserId();
  if (!id) redirect("/");
  return id;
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
