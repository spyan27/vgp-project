/**
 * Setup services (CLAUDE.md §5 "Setup"): sign-up, sign-in, step 1 choose
 * skills, step 2a rate yourself. The baseline (step 2b) is in baseline.ts.
 *
 * Every input is untrusted free-form text from a live audience, so it is
 * validated here and errors come back as plain messages, never exceptions.
 */
import { z } from "zod";
import { prisma } from "../db";
import { logEvent } from "../events";
import { SKILLS, TEAM_TYPES, type Skill } from "../content/schema";
import { DAILY_TIMES, PREFERRED_FORMATS, ROLES } from "../types";

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string; field?: string };

const fail = (error: string, field?: string): Result<never> => ({ ok: false, error, field });

export function validTimezone(tz: unknown): string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return "UTC";
  }
}

const signUpSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Add your first name.")
    .max(40, "Keep your first name under 40 characters.")
    .refine((s) => !/[{}<>]/.test(s), "Use letters, spaces, hyphens or apostrophes in your name."),
  email: z.string().trim().toLowerCase().max(200).email("That email doesn’t look right. Check it and try again."),
  accessCode: z.string().trim().min(1, "Add the pilot access code from your welcome email."),
  role: z.enum(ROLES, { errorMap: () => ({ message: "Pick your role." }) }),
  teamType: z.enum(TEAM_TYPES, { errorMap: () => ({ message: "Pick your team type." }) }),
  writingGoals: z.string().trim().max(500, "Keep your goals under 500 characters.").optional(),
  timezone: z.string().optional(),
});
export type SignUpInput = z.input<typeof signUpSchema>;

export function accessCodeMatches(code: string): boolean {
  const expected = process.env.PILOT_ACCESS_CODE;
  if (!expected) return false;
  return code.trim().toLowerCase() === expected.trim().toLowerCase();
}

export async function signUp(input: SignUpInput): Promise<Result<string>> {
  const r = signUpSchema.safeParse(input);
  if (!r.success) {
    const i = r.error.issues[0];
    return fail(i.message, String(i.path[0] ?? ""));
  }
  const d = r.data;
  if (!accessCodeMatches(d.accessCode)) return fail("That access code didn’t work. Check your welcome email and try again.", "accessCode");
  if (await prisma.user.findUnique({ where: { email: d.email } }))
    return fail("That email already has an account. Sign in instead.", "email");

  const user = await prisma.user.create({
    data: {
      firstName: d.firstName,
      email: d.email,
      role: d.role,
      teamType: d.teamType,
      writingGoals: d.writingGoals || null,
      timezone: validTimezone(d.timezone),
      setupStage: "skills",
    },
  });
  // R-PRIV-01: never log email or writing goals, only whether goals were given.
  await logEvent({
    userId: user.id,
    step: "signup",
    tag: "INPUT",
    payload: { role: d.role, teamType: d.teamType, hasWritingGoals: !!d.writingGoals, timezone: user.timezone },
  });
  return { ok: true, value: user.id };
}

export async function signIn(email: string, accessCode: string): Promise<Result<string>> {
  const e = String(email ?? "").trim().toLowerCase();
  if (!e) return fail("Add the email you signed up with.", "email");
  if (!accessCodeMatches(String(accessCode ?? ""))) return fail("That access code didn’t work. Check your welcome email and try again.", "accessCode");
  const user = await prisma.user.findUnique({ where: { email: e } });
  if (!user) return fail("We couldn’t find an account with that email. Check it, or sign up.", "email");
  await logEvent({ userId: user.id, step: "auth", tag: "INPUT", payload: { action: "sign-in" } });
  return { ok: true, value: user.id };
}

/** Step 1, choose skills (PERSON). */
export async function saveSkills(userId: string, raw: unknown[]): Promise<Result> {
  const skills = SKILLS.filter((s) => raw.includes(s));
  if (!skills.length) return fail("Pick at least one skill.");
  await prisma.$transaction([
    prisma.skillState.deleteMany({ where: { userId, skill: { notIn: skills } } }),
    ...skills.map((skill) =>
      prisma.skillState.upsert({ where: { userId_skill: { userId, skill } }, create: { userId, skill }, update: {} }),
    ),
    prisma.user.update({ where: { id: userId }, data: { setupStage: "rate" } }),
  ]);
  await logEvent({ userId, step: "s1", tag: "PERSON", payload: { skills } });
  return { ok: true, value: undefined };
}

const ratingsSchema = z.object({
  confidence: z.record(z.coerce.number().int().min(1).max(5)),
  dailyTime: z.coerce.number().refine((n) => (DAILY_TIMES as readonly number[]).includes(n), "Pick how much time a day."),
  preferredFormat: z.enum(PREFERRED_FORMATS, { errorMap: () => ({ message: "Pick a favorite format." }) }),
});

/** Step 2a, rate yourself (PERSON): confidence per chosen skill plus practice preferences. */
export async function saveRatings(
  userId: string,
  input: { confidence: Record<string, unknown>; dailyTime: unknown; preferredFormat: unknown },
): Promise<Result> {
  const states = await prisma.skillState.findMany({ where: { userId } });
  if (!states.length) return fail("Pick your skills first.");
  const r = ratingsSchema.safeParse(input);
  if (!r.success) return fail(r.error.issues[0].message);
  const missing = states.filter((s) => !r.data.confidence[s.skill]).map((s) => s.skill as Skill);
  if (missing.length) return fail("Rate every skill you picked, from 1 to 5.");

  await prisma.$transaction([
    ...states.map((s) => prisma.skillState.update({ where: { id: s.id }, data: { confidence: r.data.confidence[s.skill] } })),
    prisma.user.update({
      where: { id: userId },
      data: { dailyTime: r.data.dailyTime, preferredFormat: r.data.preferredFormat, setupStage: "baseline" },
    }),
  ]);
  await logEvent({
    userId,
    step: "s2a",
    tag: "PERSON",
    payload: {
      confidence: Object.fromEntries(states.map((s) => [s.skill, r.data.confidence[s.skill]])),
      dailyTime: r.data.dailyTime,
      preferredFormat: r.data.preferredFormat,
    },
  });
  return { ok: true, value: undefined };
}
