"use client";

import { useActionState, useState } from "react";
import { saveRatingsAction, type FormState } from "@/app/actions/auth";
import { ErrorText } from "@/components/ui";

type Opt = { value: string; label: string };

function Segmented({ name, label, options, value, onChange }: { name: string; label: string; options: Opt[]; value?: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-extrabold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={`flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-[16px] border-2 border-b-4 px-3 font-extrabold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-secondary ${on ? "border-secondary bg-surface text-secondary" : "border-line"}`}
            >
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function RateForm({ skills }: { skills: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveRatingsAction, undefined);
  const [conf, setConf] = useState<Record<string, string>>({});
  const [time, setTime] = useState("10");
  const [format, setFormat] = useState("mixed");
  const ready = skills.every((s) => conf[s.id]);

  return (
    <form action={action} className="grid gap-8">
      <section className="grid gap-5">
        {skills.map((s) => (
          <Segmented
            key={s.id}
            name={`conf_${s.id}`}
            label={s.name}
            value={conf[s.id]}
            onChange={(v) => setConf((c) => ({ ...c, [s.id]: v }))}
            options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))}
          />
        ))}
        <p className="-mt-2 text-xs text-muted">1 = not at all, 5 = very confident</p>
      </section>
      <Segmented
        name="dailyTime"
        label="How much time a day?"
        value={time}
        onChange={setTime}
        options={[
          { value: "5", label: "5 min · 1 challenge" },
          { value: "10", label: "10 min · 2" },
          { value: "15", label: "15 min · 3" },
        ]}
      />
      <Segmented
        name="preferredFormat"
        label="Favorite format"
        value={format}
        onChange={setFormat}
        options={[
          { value: "mixed", label: "Mix it up" },
          { value: "mc", label: "Pick a reply" },
          { value: "order", label: "Put in order" },
          { value: "branch", label: "Branching" },
        ]}
      />
      <div>
        <ErrorText>{state?.error}</ErrorText>
        <div className="sticky bottom-0 bg-bg py-4">
          <button className="btn btn-primary" disabled={pending || !ready}>
            Start the quick test
          </button>
        </div>
      </div>
    </form>
  );
}
