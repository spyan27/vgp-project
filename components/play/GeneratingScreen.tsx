"use client";

/**
 * Shown while the server picks the unit, writes the scenario and runs the
 * quality check (steps 3 to 4c, up to about 3 seconds with R-PERF-01's
 * fallback). It tells the learner what is happening so the wait doesn't look
 * like lag. The stage labels advance on a timer: they describe the real
 * steps, but the timing is cosmetic.
 *
 * The mascot plays one of its loading loops (tightening its tie, typing,
 * sipping a coffee), picked at random on the server for each visit
 * (CLAUDE.md §14). The screen never waits for a loop to finish: it opens the
 * challenge as soon as it's ready (R-PERF-01).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startChallengeAction } from "@/app/actions/play";
import { Capy } from "@/components/brand/Capy";
import { CapyAnim } from "@/components/brand/CapyAnim";
import { animSizeFor, type CapyAnimId } from "@/lib/sprites/capy-anim";
import { WAITING_LINE } from "@/lib/brand/voice";

export const STAGES = [
  { at: 0, label: "Picking your next challenge" },
  { at: 700, label: "Writing your scenario" },
  { at: 1900, label: "Checking the answer key still fits" },
] as const;

export function GeneratingScreen({ skill, level, mode = null, anim }: { skill: string | null; level: string | null; mode?: "mix" | null; anim: CapyAnimId }) {
  const router = useRouter();
  const [stage, setStage] = useState(0);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    const timers = STAGES.slice(1).map((s, i) => setTimeout(() => setStage((cur) => Math.max(cur, i + 1)), s.at));
    // Guard against React's double-invoked effects in development: start exactly once.
    if (!started.current) {
      started.current = true;
      startChallengeAction(skill, level, mode)
        .then((r) => {
          if (r.ok) router.replace(`/play/${r.scenarioId}`);
          else if (r.code === "error") setFailed(true);
          else router.replace(mode === "mix" ? `/mix?notice=${r.code}` : `/learn?notice=${r.code}`);
        })
        .catch(() => setFailed(true));
    }
    return () => timers.forEach(clearTimeout);
  }, [router, skill, level, mode]);

  if (failed)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center text-center">
        <Capy mood="oops" size={124} />
        <h1 className="mt-4 text-2xl font-extrabold">We couldn’t start that challenge</h1>
        <p className="mt-2 text-muted">Check your connection, then try again.</p>
        <div className="mt-6 grid w-full max-w-sm gap-3">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()} autoFocus>
            Try again
          </button>
          <Link href={mode === "mix" ? "/mix" : "/learn"} className="btn btn-secondary">{mode === "mix" ? "Back to Mix" : "Back to the path"}</Link>
        </div>
      </main>
    );

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center text-center" aria-busy="true">
      <CapyAnim anim={anim} size={animSizeFor(132)} />
      <div className="gen-dots mt-4 flex gap-2" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold">Writing your scenario…</h1>
      <p className="mt-2 text-muted">Our AI is tailoring a workplace situation for you. This takes a few seconds.</p>
      <p className="mt-1 text-sm font-extrabold text-primary">{WAITING_LINE}</p>
      <ol className="mt-8 grid w-full max-w-sm gap-2 text-left" aria-label="Progress">
        {STAGES.map((s, i) => (
          <li key={s.label} className={`flex items-center gap-3 rounded-[16px] border-2 px-4 py-3 font-bold ${i <= stage ? "border-line bg-card text-ink" : "border-transparent text-muted"}`}>
            <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm ${i < stage ? "bg-primary text-on-primary" : i === stage ? "border-2 border-primary" : "border-2 border-steel"}`}>
              {i < stage ? "✓" : ""}
            </span>
            {s.label}
            <span className="sr-only">{i < stage ? " (done)" : i === stage ? " (in progress)" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status" aria-live="polite">
        {STAGES[stage].label}
      </p>
    </main>
  );
}
