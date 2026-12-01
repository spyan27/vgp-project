import { LinkButton } from "@/components/ui";
import { LEVEL_NAMES, SKILL_NAMES, type Skill } from "@/lib/content/schema";
import { requireStage } from "@/lib/session";
import { standardResults } from "@/lib/services/standard";

export const dynamic = "force-dynamic";

function gapText(gap: number | null) {
  if (gap === null) return "";
  if (gap >= 3) return "More confident than your score";
  if (gap <= -3) return "Better than you expected";
  return "Close to your guess";
}

export default async function BaselineResults() {
  const u = await requireStage("done");
  const rows = await standardResults(u.id, "baseline");
  return (
    <main className="py-8">
      <p className="text-5xl" aria-hidden="true">🎯</p>
      <h1 className="mt-3 text-3xl font-extrabold">Here’s where you’re starting.</h1>
      <p className="mt-2 text-muted">Practice starts with your lowest score. Average 8 on your last three tries at a level to unlock the next one.</p>
      <ul className="mt-6 grid gap-3">
        {rows.map((r) => (
          <li key={r.skill} className="card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-extrabold">{SKILL_NAMES[r.skill as Skill]}</h2>
              <span className="text-2xl font-extrabold">
                {r.score}
                <span className="text-base text-muted">/10</span>
              </span>
            </div>
            <p className="mt-1 text-sm">
              Starting at <strong>{LEVEL_NAMES[r.startLevel ?? 0]}</strong>
            </p>
            <p className="mt-1 text-sm text-muted">
              {gapText(r.gap)} (you rated yourself {r.confidence}/5)
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <LinkButton href="/learn">Start practicing</LinkButton>
      </div>
    </main>
  );
}
