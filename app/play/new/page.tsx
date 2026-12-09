import { GeneratingScreen } from "@/components/play/GeneratingScreen";
import { requireStage } from "@/lib/session";
import { pickAnim } from "@/lib/sprites/capy-anim";

export const dynamic = "force-dynamic";

/**
 * /play/new[?skill=prio&level=1 | ?mode=mix]: shows "Writing your scenario…" right away,
 * then starts the challenge (steps 3 to 4c) and opens it. Without params the
 * engine picks (R-SEL-01); with params it's the learner's own choice of an
 * unlocked unit, and locked units are refused on the server (RT-LVL-01).
 * With mode=mix it's the next challenge of a Mix round (proposed R-SEL-04).
 * The mascot's loading loop is picked here, per request, so the server and
 * browser render the same one.
 */
export default async function NewChallengePage({ searchParams }: { searchParams: Promise<{ skill?: string; level?: string; mode?: string }> }) {
  await requireStage("done");
  const { skill, level, mode } = await searchParams;
  return <GeneratingScreen skill={skill ?? null} level={level ?? null} mode={mode === "mix" ? "mix" : null} anim={pickAnim()} />;
}
