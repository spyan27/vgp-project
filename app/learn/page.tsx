import { AppShell } from "@/components/AppShell";
import { Capy } from "@/components/brand/Capy";
import { SkillIcon } from "@/components/brand/SkillIcon";
import { Sprite } from "@/components/sprites/Sprite";
import type { Look } from "@/lib/sprites/look";
import { learnerLook } from "@/lib/services/store";
import { requireStage } from "@/lib/session";
import { assessmentStatus, getPath, topBar, type NodeState, type PathSection } from "@/lib/services/home";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  locked: "That level is still locked. Average 8 on your last three tries at the level below, across at least two different situations, to unlock it.",
  "not-chosen": "That skill isn’t in your plan. Pick one of your skills below.",
  "no-content": "There’s no practice ready for that unit yet. Try another one.",
  error: "Something went wrong starting that challenge. Try again in a moment.",
};

// Gently winding path: horizontal offsets per node.
const OFFSETS = [0, 44, 66, 44, 0, -44, -66, -44];

function Node({ state, href, label, offset, me }: { state: NodeState; href: string | null; label: string; offset: number; me?: Look }) {
  // Node states by role: current = primary teal, open = white with a teal outline, completed = reward apricot, locked = gray.
  const base = "relative flex items-center justify-center rounded-full border-2 border-b-[5px] font-extrabold transition-transform active:translate-y-1";
  const style = { transform: `translateX(${offset}px)` };
  if (state === "current")
    return (
      <div className="relative flex flex-col items-center" style={style}>
        <span className="pop-in mb-2 rounded-xl border-2 border-line bg-card px-3 py-1 text-sm font-extrabold text-primary shadow-sm">Start</span>
        <a href={href!} aria-label={`${label}. Recommended next. Start`} className={`${base} pulse-ring h-20 w-20 border-primary-strong bg-primary text-3xl text-on-primary hover:bg-primary-strong focus-visible:outline-offset-4`}>
          ★
        </a>
        {/* You, waiting by your next challenge. */}
        {me && <Sprite look={me} className={`sprite-bob pointer-events-none absolute bottom-0 w-12 ${offset > 0 ? "-left-16" : "-right-16"}`} />}
      </div>
    );
  if (state === "available")
    return (
      <a href={href!} aria-label={`${label}. Start`} style={style} className={`${base} h-16 w-16 border-primary bg-card text-2xl text-primary hover:bg-selected focus-visible:outline-offset-4`}>
        ★
      </a>
    );
  if (state === "completed")
    return (
      <a href={href!} aria-label={`${label}. Completed. Practice again`} style={style} className={`${base} h-16 w-16 border-reward-ink/40 bg-reward text-2xl text-reward-ink focus-visible:outline-offset-4`}>
        ✓
      </a>
    );
  return (
    <span role="img" aria-label={`${label}. ${state === "locked" ? "Locked" : "Coming up"}`} style={style} className={`${base} h-16 w-16 border-line bg-page text-xl text-muted`}>
      {state === "locked" ? "🔒" : "★"}
    </span>
  );
}

function Section({ s, me }: { s: PathSection; me: Look }) {
  return (
    <section aria-labelledby={`sec-${s.skill}`} className="mt-8">
      <div className="card flex items-center gap-3 py-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
          <SkillIcon skill={s.skill} />
        </span>
        <div>
          <p className="eyebrow">Current level · {s.currentLevelName}</p>
          <h2 id={`sec-${s.skill}`} className="text-xl font-extrabold">{s.name}</h2>
        </div>
      </div>
      {s.units.map((u) => (
        <div key={u.level} className="mt-6">
          <p className="mb-4 flex items-center gap-3 text-sm font-extrabold tracking-wide text-muted uppercase before:h-0.5 before:grow before:bg-line after:h-0.5 after:grow after:bg-line">
            {u.levelName}
            {!u.unlocked && " · locked"}
          </p>
          <ol className="flex flex-col items-center gap-5">
            {u.nodes.map((n, i) => (
              <li key={n.index}>
                <Node state={n.state} href={n.href} offset={OFFSETS[(i + u.level * 3) % OFFSETS.length]} label={`${s.name}, ${u.levelName}, challenge ${n.index + 1}`} me={me} />
              </li>
            ))}
            <li>
              <span
                role="img"
                aria-label={`${s.name} ${u.levelName} trophy: ${u.mastered ? "mastered" : "average 8 on your last three tries to earn it"}`}
                className={`flex h-20 w-20 items-center justify-center rounded-full border-2 border-b-[5px] text-4xl ${u.mastered ? "border-reward-ink/40 bg-reward" : "border-line bg-page grayscale"}`}
              >
                🏆
              </span>
            </li>
          </ol>
        </div>
      ))}
    </section>
  );
}

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const u = await requireStage("done");
  const { notice } = await searchParams;
  const [path, bar, asmt, me] = await Promise.all([getPath(u.id), topBar(u.id), assessmentStatus(u.id), learnerLook(u.id)]);
  if (!path) return null;
  return (
    <AppShell active="/learn" bar={bar}>
      <main className="pt-4">
        {notice && NOTICES[notice] && (
          <p role="alert" className="mt-2 rounded-[16px] border-2 border-bad-ink bg-bad-soft px-4 py-3 font-bold text-bad-ink">
            {NOTICES[notice]}
          </p>
        )}
        {asmt.open && (
          <a href="/assessment" className="card mt-4 flex items-center gap-3 border-primary bg-selected">
            <span className="text-3xl" aria-hidden="true">📝</span>
            <span className="grow">
              <span className="block font-extrabold">Your week-four check-in is ready</span>
              <span className="block text-sm text-ink">A short set of new situations to see how far you’ve come. It won’t change your levels.</span>
            </span>
          </a>
        )}
        {path.pick && (
          <div className="card mt-4 flex items-center justify-between gap-3">
            <Capy size={60} className="shrink-0" />
            <div className="min-w-0 grow">
              <p className="eyebrow">Next up · your lowest score right now</p>
              <p className="text-lg font-extrabold">
                {path.pick.name} · {path.pick.levelName}
              </p>
            </div>
            <a href="/play/new" className="btn btn-primary w-auto shrink-0 px-6">Start</a>
          </div>
        )}
        {path.sections.map((s) => (
          <Section key={s.skill} s={s} me={me.look} />
        ))}
      </main>
    </AppShell>
  );
}
