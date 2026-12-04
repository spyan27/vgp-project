"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getContent } from "@/lib/content/load";
import { demoKeyForEmail, ensureDemoLearner, isDemoKey, resetDemoLearner } from "@/lib/demo";
import { logEvent } from "@/lib/events";
import { setupEnabled } from "@/lib/setup-flag";
import { currentUserId, endSession, startSession, STAGE_PATH } from "@/lib/session";
import { saveRatings, saveSkills, signIn, signUp } from "@/lib/services/setup";
import type { SetupStage } from "@/lib/types";

export type FormState = { error?: string; field?: string } | undefined;

const str = (f: FormData, k: string) => (f.get(k) ?? "").toString();
const RETIRED = { error: "Sign-up is closed for now. Choose a demo learner on the welcome screen." };

export async function signUpAction(_: FormState, f: FormData): Promise<FormState> {
  if (!setupEnabled()) return RETIRED;
  const r = await signUp({
    firstName: str(f, "firstName"),
    email: str(f, "email"),
    accessCode: str(f, "accessCode"),
    role: str(f, "role") as never,
    teamType: str(f, "teamType") as never,
    writingGoals: str(f, "writingGoals"),
    timezone: str(f, "timezone"),
  });
  if (!r.ok) return { error: r.error, field: r.field };
  await startSession(r.value);
  redirect("/setup/skills");
}

export async function signInAction(_: FormState, f: FormData): Promise<FormState> {
  if (!setupEnabled()) return RETIRED;
  const r = await signIn(str(f, "email"), str(f, "accessCode"));
  if (!r.ok) return { error: r.error, field: r.field };
  await startSession(r.value);
  const u = await prisma.user.findUnique({ where: { id: r.value } });
  redirect(STAGE_PATH[(u?.setupStage ?? "skills") as SetupStage]);
}

/** CLAUDE.md §14: sign in as one of the two seeded demo learners (Daniel or Sofia). */
export async function demoLearnerAction(f: FormData): Promise<void> {
  const profile = str(f, "profile");
  if (!isDemoKey(profile)) redirect("/");
  const id = await ensureDemoLearner(prisma, getContent(), profile);
  await startSession(id);
  await logEvent({ userId: id, step: "auth", tag: "INPUT", payload: { action: "demo-learner", profile } });
  redirect("/learn");
}

/** Reset the signed-in demo learner to its seeded state (demo learners only). */
export async function resetDemoAction(): Promise<void> {
  const uid = await currentUserId();
  const u = uid ? await prisma.user.findUnique({ where: { id: uid } }) : null;
  const key = u?.isDemo ? demoKeyForEmail(u.email) : null;
  if (!key) redirect("/profile");
  const id = await resetDemoLearner(prisma, getContent(), key);
  await startSession(id);
  redirect("/learn");
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function saveSkillsAction(_: FormState, f: FormData): Promise<FormState> {
  if (!setupEnabled()) return RETIRED;
  const uid = await currentUserId();
  if (!uid) redirect("/");
  const r = await saveSkills(uid, f.getAll("skills").map(String));
  if (!r.ok) return { error: r.error };
  redirect("/setup/rate");
}

export async function saveRatingsAction(_: FormState, f: FormData): Promise<FormState> {
  if (!setupEnabled()) return RETIRED;
  const uid = await currentUserId();
  if (!uid) redirect("/");
  const confidence: Record<string, string> = {};
  for (const [k, v] of f.entries()) if (k.startsWith("conf_")) confidence[k.slice(5)] = String(v);
  const r = await saveRatings(uid, {
    confidence,
    dailyTime: str(f, "dailyTime"),
    preferredFormat: str(f, "preferredFormat") as never,
  });
  if (!r.ok) return { error: r.error };
  redirect("/baseline");
}
