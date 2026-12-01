/**
 * Cookie session (CLAUDE.md §4: email + pilot access code, cookie session,
 * no roles). The cookie holds the user id plus an HMAC signature.
 */
import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import type { SetupStage } from "./types";

const COOKIE = "uw_session";
const MAX_AGE = 60 * 60 * 24 * 60; // 60 days

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET is missing or too short. Copy .env.example to .env.");
  return s;
}

export function signSession(userId: string): string {
  const sig = crypto.createHmac("sha256", secret()).update(userId).digest("base64url");
  return `${userId}.${sig}`;
}

export function verifySession(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i <= 0) return null;
  const userId = token.slice(0, i);
  const expected = signSession(userId);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? userId : null;
}

export async function startSession(userId: string) {
  (await cookies()).set(COOKIE, signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function currentUserId(): Promise<string | null> {
  return verifySession((await cookies()).get(COOKIE)?.value);
}

export async function currentUser() {
  const id = await currentUserId();
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, include: { skills: true } });
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export const STAGE_PATH: Record<SetupStage, string> = {
  skills: "/setup/skills",
  rate: "/setup/rate",
  baseline: "/baseline",
  done: "/learn",
};

/** Signed-in user, or redirect to the welcome screen. */
export async function requireUser(): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) redirect("/");
  return u;
}

/** Signed-in user at a given setup stage; anyone else is sent to where they belong. */
export async function requireStage(...stages: SetupStage[]): Promise<CurrentUser> {
  const u = await requireUser();
  if (!stages.includes(u.setupStage as SetupStage)) redirect(STAGE_PATH[u.setupStage as SetupStage] ?? "/");
  return u;
}
