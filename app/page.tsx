import { getContent } from "@/lib/content/load";
import { LEVEL_NAMES, SKILL_NAMES, SKILLS } from "@/lib/content/schema";

// Module 1 placeholder: proves the app boots with validated content.
// Sign-up, setup and the demo-learner button arrive in Module 2.
export const dynamic = "force-dynamic";

export default function Home() {
  const c = getContent();
  return (
    <main className="py-10">
      <h1 className="text-3xl font-extrabold">Unwritten</h1>
      <p className="mt-2 text-muted">Learn the rules nobody writes down.</p>

      <section className="card mt-6" aria-labelledby="content-h">
        <h2 id="content-h" className="text-lg font-extrabold">
          Content v{c.version} loaded
        </h2>
        <p className="mt-1 text-muted">
          {c.templates.length} templates · {c.baseline.length} baseline items · {c.assessment.length} assessment items
        </p>
        <ul className="mt-3 grid grid-cols-1 gap-2 text-sm">
          {SKILLS.map((s) => (
            <li key={s}>
              <strong>{SKILL_NAMES[s]}:</strong>{" "}
              {[0, 1, 2]
                .map((lv) => {
                  const ts = c.templates.filter((t) => t.skill === s && t.level === lv);
                  const drafts = ts.filter((t) => t.status === "draft").length;
                  return `${LEVEL_NAMES[lv]} ${ts.length}${drafts ? ` (${drafts} draft)` : ""}`;
                })
                .join(" · ")}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-3">
        <button className="btn btn-primary" disabled>
          Get started (Module 2)
        </button>
        {process.env.NODE_ENV !== "production" && (
          <a className="btn btn-secondary" href="/debug">
            Open event trace
          </a>
        )}
      </div>
    </main>
  );
}
