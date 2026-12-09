import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Capy } from "@/components/brand/Capy";
import { requireStage } from "@/lib/session";
import { topBar } from "@/lib/services/home";
import { roundSummary } from "@/lib/services/mix";

export const dynamic = "force-dynamic";

/** A Mix round's summary: each challenge's skill and score, and the XP the round earned (CLAUDE.md §14). Only the learner's own rounds. */
export default async function RoundPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStage("done");
  const { id } = await params;
  const [sum, bar] = await Promise.all([roundSummary(u.id, decodeURIComponent(id)), topBar(u.id)]);
  if (!sum) notFound();
  const avg = sum.rows.length ? sum.rows.reduce((n, r) => n + r.score, 0) / sum.rows.length : null;
  return (
    <AppShell active="/mix" bar={bar}>
      <main className="pt-6">
        <div className="flex items-center gap-3">
          {/* Cheers only for a strong round (average 8 or more, the mastery bar); otherwise a calm smile, never a reaction to a miss. */}
          <Capy mood={sum.finished && avg !== null && avg >= 8 ? "cheer" : "happy"} size={72} className="shrink-0" />
          <div>
            <h1 className="text-3xl font-extrabold">{sum.finished ? "Round complete" : "Round in progress"}</h1>
            <p className="text-muted">
              {sum.rows.length} of {sum.size} challenges{avg !== null ? ` · average ${avg.toFixed(1)}/10` : ""}
            </p>
          </div>
        </div>

        <p className="mt-4 text-4xl font-extrabold text-reward-ink">+{sum.xp} XP</p>
        <p className="text-sm text-muted">From these challenges’ scores. Any daily-goal bonus is counted on the XP screen.</p>

        <ol className="mt-6 grid gap-3" aria-label="Challenges in this round">
          {sum.rows.map((r) => (
            <li key={r.index} className="card flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-muted">
                  {r.index}. {r.skillName} · {r.levelName}
                </span>
                <span className="block font-extrabold">{r.title}</span>
              </span>
              <strong className="shrink-0 tabular-nums">{r.score}/10</strong>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-3">
          <a href="/play/new?mode=mix" className="btn btn-primary">
            {sum.finished ? "Start another round" : "Continue round"}
          </a>
          <a href="/learn" className="btn btn-secondary">
            Back to the path
          </a>
        </div>
      </main>
    </AppShell>
  );
}
