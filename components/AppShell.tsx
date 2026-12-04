/** Top bar (streak, XP, daily-goal ring) and bottom tab bar: Learn, Progress, Store, Profile (CLAUDE.md §10, §14). */
import Link from "next/link";
import type { ReactNode } from "react";
import { Flame, GoalRing, XpBadge } from "@/components/progress";

const TABS = [
  { href: "/learn", label: "Learn", icon: "M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/progress", label: "Progress", icon: "M4 20V10h3v10zm6.5 0V4h3v16zM17 20v-7h3v7z" },
  { href: "/store", label: "Store", icon: "M4 9.5 5.6 4h12.8L20 9.5a2.75 2.75 0 0 1-5.33.95 2.75 2.75 0 0 1-5.34 0A2.75 2.75 0 0 1 4 9.5zM5 13.2V20a1 1 0 0 0 1 1h4v-5h4v5h4a1 1 0 0 0 1-1v-6.8a4.6 4.6 0 0 1-4.33-.78 4.6 4.6 0 0 1-5.34 0A4.6 4.6 0 0 1 5 13.2z" },
  { href: "/profile", label: "Profile", icon: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm-8 9c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5z" },
];

export function AppShell({ active, bar, children }: { active: "/learn" | "/progress" | "/store" | "/profile"; bar: { xp: number; streak: number; today: { done: number; goal: number }; isDemo?: boolean }; children: ReactNode }) {
  return (
    <div className="pb-24">
      <header className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b-2 border-line bg-bg px-4 py-3">
        <Link href="/learn" className="flex items-center gap-2 font-extrabold text-primary" aria-label="Unwritten home">
          <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-on-color">U</span>
          <span className="hidden sm:inline">Unwritten</span>
        </Link>
        {bar.isDemo && <span className="rounded-full bg-mastery px-2 py-0.5 text-xs font-extrabold text-mastery-ink">Demo learner</span>}
        <div className="flex items-center gap-4">
          <Flame count={bar.streak} />
          <XpBadge xp={bar.xp} />
          <GoalRing done={bar.today.done} goal={bar.today.goal} size={30} />
        </div>
      </header>
      {children}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-line bg-bg">
        <ul className="mx-auto flex max-w-[600px]">
          {TABS.map((t) => {
            const on = t.href === active;
            return (
              <li key={t.href} className="grow">
                <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-xs font-extrabold ${on ? "text-secondary" : "text-muted"}`}>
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
