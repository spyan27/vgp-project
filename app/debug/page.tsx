import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { STEPS, type StepKey } from "@/lib/events";

// Hidden developer trace (CLAUDE.md §12), like the prototype's Trace tab.
// Disabled in production.
export const dynamic = "force-dynamic";

export default async function DebugPage({ searchParams }: { searchParams: Promise<{ user?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { user } = await searchParams;
  const users = await prisma.user.findMany({ select: { id: true, firstName: true, isDemo: true }, orderBy: { createdAt: "desc" }, take: 50 });
  const events = await prisma.event.findMany({
    where: user ? { userId: user } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <main className="py-8">
      <h1 className="text-2xl font-extrabold">Event trace</h1>
      <p className="text-sm text-muted">Development only. Newest first, up to 200 events.</p>

      <nav className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Filter by learner">
        <a className="rounded-full border-2 border-line px-3 py-1 font-bold" href="/debug">All</a>
        {users.map((u) => (
          <a key={u.id} className="rounded-full border-2 border-line px-3 py-1 font-bold" href={`/debug?user=${u.id}`} aria-current={user === u.id ? "page" : undefined}>
            {u.firstName}{u.isDemo ? " (demo)" : ""}
          </a>
        ))}
      </nav>

      {events.length === 0 ? (
        <p className="card mt-4 text-muted">Nothing logged yet. Each step writes an event here as learners play.</p>
      ) : (
        <ol className="mt-4 grid gap-2">
          {events.map((e) => (
            <li key={e.id} className="card text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-extrabold">{e.tag}</span>
                <strong>{STEPS[e.step as StepKey] ?? e.step}</strong>
                {e.ruleId && <code className="text-xs">{e.ruleId}</code>}
                <time className="ml-auto text-xs text-muted">{e.createdAt.toISOString().replace("T", " ").slice(0, 19)}</time>
              </div>
              <pre className="mt-2 overflow-x-auto text-xs whitespace-pre-wrap text-muted">{e.payload}</pre>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
