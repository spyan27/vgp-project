/** Top bar (streak, XP, daily-goal ring) and bottom tab bar: Learn, Mix, Progress, Store, Profile (CLAUDE.md §10, §14). */
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Capy";
import { Flame, GoalRing, XpBadge } from "@/components/progress";

const TABS = [
  { href: "/learn", label: "Learn", icon: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  // Two crossing arrows: a shuffle.
  { href: "/mix", label: "Mix", icon: "M16 3h5v5h-2V6.4l-4.3 4.3-1.4-1.4L17.6 5H16zM3 6h4.2l11.4 11.6V16h2v5h-5v-2h1.6L6.4 8H3zm0 10h3.4l2.8-2.9 1.4 1.4L7.2 18H3z" },
  { href: "/progress", label: "Progress", icon: "M4 20V10h3v10zm6.5 0V4h3v16zM17 20v-7h3v7z" },
  { href: "/store", label: "Store", icon: "M4 9.5 5.6 4h12.8L20 9.5a2.75 2.75 0 0 1-5.33.95 2.75 2.75 0 0 1-5.34 0A2.75 2.75 0 0 1 4 9.5zM5 13.2V20a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-6.8a4.6 4.6 0 0 1-4.33-.78 4.6 4.6 0 0 1-5.34 0A4.6 4.6 0 0 1 5 13.2z" },
  { href: "/profile", label: "Profile", icon: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm-8 9c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" },
];

export function AppShell({ active, bar, children }: { active: "/learn" | "/mix" | "/progress" | "/store" | "/profile"; bar: { xp: number; streak: number; today: { done: number; goal: number }; isDemo?: boolean }; children: ReactNode }) {
  return (
    <div className="pb-24">
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b-2 border-line bg-card px-4 py-2.5">
        <Link href="/learn" className="flex items-center rounded-xl" aria-label="re:written home">
          <Logo size={34} nameClass="hidden text-lg sm:inline" />
        </Link>
        {bar.isDemo && <span className="rounded-full border-2 border-line bg-page px-2 py-0.5 text-xs font-extrabold text-muted">Demo learner</span>}
        <div className="flex items-center gap-2.5">
          <Flame count={bar.streak} pill />
          <XpBadge xp={bar.xp} pill />
          <GoalRing done={bar.today.done} goal={bar.today.goal} size={30} />
        </div>
      </header>
      {children}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-line bg-card">
        <ul className="mx-auto flex max-w-[600px]">
          {TABS.map((t) => {
            const on = t.href === active;
            return (
              <li key={t.href} className="grow">
                <Link href={t.href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 text-xs font-extrabold ${on ? "text-primary" : "text-muted hover:text-ink"}`}>
                  {/* Active indicator */}
                  <span aria-hidden="true" className={`absolute top-0 h-1 w-10 rounded-b-full ${on ? "bg-primary" : "bg-transparent"}`} />
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d={t.icon} />
                  </svg>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
