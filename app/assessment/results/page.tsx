import { LinkButton } from "@/components/ui";
import { SKILL_NAMES, type Skill } from "@/lib/content/schema";
import { requireStage } from "@/lib/session";
import { standardResults } from "@/lib/services/standard";

export const dynamic = "force-dynamic";

export default async function AssessmentResults() {
  const u = await requireStage("done");
  const rows = await standardResults(u.id, "assessment");
  return (
    <main className="py-8">
      <p className="text-5xl" aria-hidden="true">📈</p>
      <h1 className="mt-3 text-3xl font-extrabold">Your week-four check-in</h1>
      <p className="mt-2 text-muted">New situations, same skills. Here’s how you did compared with your first quick test. Your levels stay as they are.</p>
      {rows.length === 0 ? (
        <p className="card mt-6">You haven’t taken the check-in yet.</p>
      ) : (
        <ul className="mt-6 grid gap-3">
          {rows.map((r) => {
            const diff = r.baselineScore === null ? null : r.score - r.baselineScore;
            return (
              <li key={r.skill} className="card flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold">{SKILL_NAMES[r.skill as Skill]}</h2>
                  <p className="text-sm text-muted">Quick test {r.baselineScore ?? "–"}/10 → check-in {r.score}/10</p>
                </div>
                {diff !== null && (
                  <span className={`text-2xl font-extrabold ${diff >= 0 ? "text-good-ink" : "text-bad-ink"}`}>
                    {diff >= 0 ? "+" : ""}
                    {diff}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-8"><LinkButton href="/learn">Back to practice</LinkButton></div>
    </main>
  );
}
