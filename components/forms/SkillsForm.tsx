"use client";

import { useActionState, useState } from "react";
import { saveSkillsAction, type FormState } from "@/app/actions/auth";
import { ErrorText } from "@/components/ui";

const SKILLS = [
  { id: "comm", name: "Communication", desc: "Channels, tone, and clear asks", icon: "💬" },
  { id: "prio", name: "Prioritization", desc: "Competing requests and deadlines", icon: "📋" },
  { id: "meet", name: "Meetings", desc: "Speaking up and owning action items", icon: "🗓️" },
  { id: "mist", name: "Handling mistakes", desc: "Owning errors and fixing them fast", icon: "🛠️" },
];

export function SkillsForm({ initial }: { initial: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSkillsAction, undefined);
  const [picked, setPicked] = useState<string[]>(initial);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <form action={action}>
      <fieldset>
        <legend className="sr-only">Skills to practice</legend>
        <div className="grid gap-3">
          {SKILLS.map((s) => {
            const on = picked.includes(s.id);
            return (
              <label
                key={s.id}
                className={`card flex cursor-pointer items-center gap-3 transition-colors ${on ? "border-secondary bg-surface" : ""}`}
              >
                <input type="checkbox" name="skills" value={s.id} checked={on} onChange={() => toggle(s.id)} className="peer sr-only" />
                <span aria-hidden="true" className="text-3xl">{s.icon}</span>
                <span className="grow">
                  <span className="block font-extrabold">{s.name}</span>
                  <span className="block text-sm text-muted">{s.desc}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 font-extrabold ${on ? "border-secondary bg-secondary text-on-color" : "border-line"}`}
                >
                  {on ? "✓" : ""}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <ErrorText>{state?.error}</ErrorText>
      <div className="sticky bottom-0 mt-6 bg-bg py-4">
        <button className="btn btn-primary" disabled={pending || picked.length === 0}>
          Continue
        </button>
      </div>
    </form>
  );
}
