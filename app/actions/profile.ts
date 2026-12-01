"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { logEvent } from "@/lib/events";
import { currentUserId } from "@/lib/session";
import { DAILY_TIMES, PREFERRED_FORMATS } from "@/lib/types";

export async function updatePreferencesAction(_: unknown, f: FormData): Promise<{ ok?: boolean; error?: string }> {
  const uid = await currentUserId();
  if (!uid) redirect("/");
  const dailyTime = Number(f.get("dailyTime"));
  const preferredFormat = String(f.get("preferredFormat"));
  if (!(DAILY_TIMES as readonly number[]).includes(dailyTime) || !(PREFERRED_FORMATS as readonly string[]).includes(preferredFormat))
    return { error: "Pick a daily time and a format." };
  await prisma.user.update({ where: { id: uid }, data: { dailyTime, preferredFormat } });
  await logEvent({ userId: uid, step: "s2a", tag: "PERSON", payload: { updatedPreferences: true, dailyTime, preferredFormat } });
  revalidatePath("/profile");
  return { ok: true };
}

/** Demo and development only: move the pilot start back so the week-four check-in opens (R-ASMT-01 demo). */
export async function jumpToWeekFourAction(): Promise<void> {
  const uid = await currentUserId();
  if (!uid) redirect("/");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
  if (!u.isDemo && process.env.NODE_ENV === "production") redirect("/profile");
  const start = new Date(Date.now() - 21 * 86_400_000);
  await prisma.user.update({ where: { id: uid }, data: { pilotStartDate: start } });
  await logEvent({ userId: uid, step: "system", tag: "INPUT", payload: { demo: "jumped to pilot day 22" } });
  redirect("/learn");
}
