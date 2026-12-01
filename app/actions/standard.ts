"use server";

import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/session";
import { submitAssessment, submitBaseline } from "@/lib/services/standard";

export async function submitStandardAction(kind: "baseline" | "assessment", answers: Record<string, string>): Promise<{ error: string }> {
  const uid = await currentUserId();
  if (!uid) redirect("/");
  const r = kind === "baseline" ? await submitBaseline(uid, answers) : await submitAssessment(uid, answers);
  if (!r.ok) return { error: r.error };
  redirect(kind === "baseline" ? "/baseline/results" : "/assessment/results");
}
