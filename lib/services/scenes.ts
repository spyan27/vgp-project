/**
 * Cutscenes before high-stakes, branching and in-person meeting challenges (CLAUDE.md §14).
 * A cutscene is presentation only: it shows the scenario's people and title
 * and never changes the template, slots, options or answer key. The 120 s
 * timer (R-RESP-01) starts when the learner taps Start, not while the scene plays.
 */
import { prisma } from "../db";
import { getContent } from "../content/load";
import { PEOPLE_ROLES, type Template } from "../content/schema";
import { logEvent } from "../events";
import { fromJson } from "../json";
import { TIME_LIMIT_SECONDS } from "../types";

export type SceneKind = "desk" | "meeting" | "video";

export interface CutscenePlan {
  kind: SceneKind;
  /** Other people in the scenario (full names), besides the sender. */
  others: string[];
}

/** Which challenges get a scene: high stakes, branching, or an in-person meeting. */
export const wantsCutscene = (t: Pick<Template, "stakes" | "format" | "channel">) => t.stakes === "High" || t.format === "branch" || t.channel === "Meeting";

export function sceneKindFor(channel: string): SceneKind {
  const c = channel.toLowerCase();
  if (c === "meeting") return "meeting";
  if (c.includes("video")) return "video";
  return "desk";
}

/** Decide whether to play a scene for this scenario, and with whom. */
export async function planCutscene(userId: string, scenarioId: string, view: { secondsLeft: number; timeLimit: number; scored: boolean }): Promise<CutscenePlan | null> {
  const [user, si] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { cutscenes: true } }),
    prisma.scenarioInstance.findFirst({ where: { id: scenarioId, userId } }),
  ]);
  if (!user?.cutscenes || !si || view.scored) return null;
  // Only on a fresh scenario: a reload mid-challenge goes straight back to the question.
  if (view.secondsLeft < view.timeLimit - 20) return null;
  const t = getContent().templates.find((x) => x.id === si.templateId);
  if (!t || !wantsCutscene(t)) return null;
  const values = fromJson<Record<string, string>>(si.slotValues, {});
  const others = (PEOPLE_ROLES as readonly string[]).filter((r) => r !== t.from && values[r]).map((r) => values[r]);
  return { kind: sceneKindFor(t.channel), others: [...new Set(others)].slice(0, 3) };
}

/** Start the 120 s timer when the scene ends (R-RESP-01). Same effect as a retry's fresh timer; refused once scored. */
export async function beginAfterScene(userId: string, scenarioId: string, skipped: boolean, now = new Date()): Promise<boolean> {
  const si = await prisma.scenarioInstance.findFirst({ where: { id: scenarioId, userId }, include: { attempts: true } });
  if (!si || si.attempts.length) return false;
  await prisma.scenarioInstance.update({ where: { id: si.id }, data: { servedAt: now } });
  await logEvent({ userId, step: "scene", tag: "OUTPUT", payload: { scenarioId, templateId: si.templateId, skipped } });
  await logEvent({ userId, step: "s5", tag: "RULE", ruleId: "R-RESP-01", payload: { scenarioId, timerStarted: true, after: "cutscene", limitSeconds: TIME_LIMIT_SECONDS } });
  return true;
}
