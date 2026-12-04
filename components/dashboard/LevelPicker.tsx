"use client";

/** Step 11 from the dashboard (PERSON, R-LVL-01): switch to any unlocked level. */
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { chooseLevelAction } from "@/app/actions/play";

const LEVELS = ["Foundations", "Applied", "Pro"];

export function LevelPicker({ skill, name, current, unlocked }: { skill: string; name: string; current: number; unlocked: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={`${name} level`} className="flex flex-wrap gap-2">
      {LEVELS.map((l, i) => {
        const locked = i > unlocked;
        const on = i === current;
        return (
          <button
            key={l}
            type="button"
            disabled={locked || pending}
            aria-pressed={on}
            title={locked ? "Average 8 on your last three tries at the level below to unlock" : undefined}
            onClick={() =>
              !on &&
              start(async () => {
                await chooseLevelAction(skill, i, "dashboard");
                router.refresh();
              })
            }
            className={`min-h-10 rounded-full border-2 border-b-4 px-3 text-sm font-extrabold disabled:cursor-not-allowed ${
              on ? "border-primary-strong bg-primary text-on-primary" : locked ? "border-line bg-page text-muted" : "border-steel bg-card text-ink hover:border-primary"
            }`}
          >
            {l}
            {locked && <span className="sr-only"> (locked)</span>}
            {locked && <span aria-hidden="true"> 🔒</span>}
          </button>
        );
      })}
    </div>
  );
}
