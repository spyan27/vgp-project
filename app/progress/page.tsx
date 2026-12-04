import { AppShell } from "@/components/AppShell";
import { LevelPicker } from "@/components/dashboard/LevelPicker";
import { Flame, GoalRing, XpBadge } from "@/components/progress";
import { requireStage } from "@/lib/session";
import { getDashboard } from "@/lib/services/home";

export const dynamic = "force-dynamic";

const fmt = (x: number | null) => (x === null ? "–" : x.toFixed(1));

export default async function ProgressPage() {
  const u = await requireStage("done");
  const d = await getDashboard(u.id);
  if (!d) return null;
  return (
    <AppShell active="/progress" bar={d.bar}>
      <main className="pt-6">
        <h1 className="text-3xl font-extrabold">Your progress</h1>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div className="card border-reward bg-reward"><div className="flex justify-center text-xl"><Flame count={d.bar.streak} /></div><p className="text-xs font-bold text-reward-ink">day streak</p></div>
          <div className="card border-reward bg-reward"><div className="flex justify-center text-xl"><XpBadge xp={d.bar.xp} /></div><p className="text-xs font-bold text-reward-ink">total XP</p></div>
          <div className="card"><div className="flex justify-center"><GoalRing done={d.bar.today.done} goal={d.bar.today.goal} /></div><p className="text-xs text-muted">today</p></div>
        </div>
        <p className="mt-3 text-sm text-muted">
          {d.totalChallenges} challenge{d.totalChallenges === 1 ? "" : "s"} done · {d.unitsMastered} of {d.unitsTotal} units mastered · pilot day {d.assessment.day}
        </p>

        {d.totalChallenges === 0 && (
          <p className="card mt-4">No challenges yet. Your first one takes about two minutes. Head to <a className="font-bold text-primary underline" href="/learn">Learn</a> to start.</p>
        )}

        <ul className="mt-6 grid gap-4">
          {d.skills.map((s) => (
            <li key={s.skill} className="card">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-extrabold">{s.name}</h2>
                {s.proMastered && <span className="reward-pill py-0.5 text-xs">Pro mastered</span>}
              </div>
              <div className="mt-3"><LevelPicker skill={s.skill} name={s.name} current={s.currentLevel} unlocked={s.unlockedLevel} /></div>
              <div className="mt-4">
                <div className="flex justify-between text-sm">
                  <span>Last {Math.min(3, s.attemptsAtCurrent)} at {s.currentLevelName}</span>
                  <strong>{fmt(s.recentAverage)} / 10</strong>
                </div>
                <div className="relative mt-1 h-4 overflow-hidden rounded-full bg-selected" role="meter" aria-label={`${s.name} recent average`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={s.recentAverage ?? 0}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(s.recentAverage ?? 0) * 10}%` }} />
                  <span aria-hidden="true" className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: "80%" }} />
                </div>
                <p className="mt-1 text-xs text-muted">The line marks 8.0, the mastery bar. {s.attemptsAtCurrent < 3 ? `${3 - s.attemptsAtCurrent} more tr${3 - s.attemptsAtCurrent === 1 ? "y" : "ies"} at this level before mastery can count.` : ""}</p>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-muted">Quick-test score</dt><dd className="font-extrabold">{s.baseline ?? "–"}/10</dd></div>
                <div>
                  <dt className="text-muted">Growth vs. quick test</dt>
                  <dd className={`font-extrabold ${s.growth !== null && s.growth >= 0 ? "text-good-ink" : s.growth !== null ? "text-bad-ink" : ""}`}>
                    {s.growth === null ? `After 3 tries at ${s.startLevelName}` : `${s.growth >= 0 ? "+" : ""}${s.growth.toFixed(1)}`}
                  </dd>
                </div>
              </dl>
              {s.gapNote && <p className="mt-2 text-xs text-muted">{s.gapNote}</p>}
            </li>
          ))}
        </ul>
      </main>
    </AppShell>
  );
}
