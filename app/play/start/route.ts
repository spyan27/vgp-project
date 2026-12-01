/**
 * GET /play/start[?skill=prio&level=1] → plan + write a scenario, then open it.
 * Without params the engine picks (R-SEL-01); with params it's the learner's
 * own choice of an unlocked unit. Locked units are refused (RT-LVL-01).
 */
import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/session";
import { startChallenge } from "@/lib/services/game";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url), 303);
  const user = await currentUser();
  if (!user) return to("/");
  if (user.setupStage !== "done") return to("/");
  const skill = req.nextUrl.searchParams.get("skill") ?? undefined;
  const levelParam = req.nextUrl.searchParams.get("level");
  const requested = skill !== undefined ? { skill, level: levelParam === null ? undefined : Number(levelParam) } : undefined;
  try {
    const r = await startChallenge(user.id, requested);
    if (!r.ok) return to(`/learn?notice=${r.code}`);
    return to(`/play/${r.scenarioId}`);
  } catch (e) {
    console.error("[play/start]", e);
    return to("/learn?notice=error");
  }
}
