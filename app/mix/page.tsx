import { AppShell } from "@/components/AppShell";
import { CapySays } from "@/components/brand/Capy";
import { SkillIcon } from "@/components/brand/SkillIcon";
import { MixProgress } from "@/components/progress";
import { MIX_LINES } from "@/lib/brand/voice";
import { requireStage } from "@/lib/session";
import { topBar } from "@/lib/services/home";
import { mixHome } from "@/lib/services/mix";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  "no-content": "There’s no practice ready for your skills yet. Try the lesson path instead.",
  error: "Something went wrong starting that challenge. Try again in a moment.",
};

/**
 * The Mix tab (CLAUDE.md §14, proposed R-SEL-04): a round of 5 challenges
 * shuffled across the learner's skills, each at its current level. The pick
 * is the app's; starting a round is the learner's choice.
 */
export default async function MixPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const u = await requireStage("done");
  const { notice } = await searchParams;
  const [home, bar] = await Promise.all([mixHome(u.id), topBar(u.id)]);
  const r = home.round;
  const inProgress = !!r && !r.finished && r.scored > 0;
  const ready = home.units.filter((x) => x.ready);
  return (
    <AppShell active="/mix" bar={bar}>
      <main className="pt-6">
        {notice && NOTICES[notice] && (
          <p role="alert" className="mb-4 rounded-[16px] border-2 border-bad-ink bg-bad-soft px-4 py-3 font-bold text-bad-ink">
            {NOTICES[notice]}
          </p>
        )}
        <h1 className="text-3xl font-extrabold">Mix</h1>
        <p className="mt-2 text-muted">
          A shuffled round of {home.size} challenges from all your skills, each at your current level. You won’t get the same skill twice in a row. Every challenge counts toward your XP, streak and levels, just like the path.
        </p>

        <div className="card mt-6">
          {inProgress ? (
            <>
              <CapySays mood="happy">{MIX_LINES.resume}</CapySays>
              <MixProgress scored={r!.scored} size={home.size} />
              <a href="/play/new?mode=mix" className="btn btn-primary mt-6">
                Continue round ({r!.scored + 1} of {home.size})
              </a>
            </>
          ) : (
            <>
              <CapySays mood="happy">{MIX_LINES.start}</CapySays>
              {ready.length ? (
                <a href="/play/new?mode=mix" className="btn btn-primary mt-6">
                  Start a round
                </a>
              ) : (
                <p className="mt-4 font-bold">There’s no practice ready for your skills yet. Try the lesson path instead.</p>
              )}
            </>
          )}
          {r?.finished && (
            <a href={`/mix/round/${encodeURIComponent(r.roundId)}`} className="btn btn-secondary mt-3">
              See your last round
            </a>
          )}
        </div>

        <h2 className="mt-8 text-lg font-extrabold">In your mix</h2>
        <ul className="mt-3 grid gap-3">
          {home.units.map((x) => (
            <li key={x.skill} className="card flex items-center gap-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
                <SkillIcon skill={x.skill} />
              </span>
              <span className="grow">
                <span className="block font-extrabold">{x.name}</span>
                <span className="block text-sm text-muted">{x.ready ? x.levelName : `${x.levelName} · no practice ready yet`}</span>
              </span>
            </li>
          ))}
        </ul>
      </main>
    </AppShell>
  );
}
