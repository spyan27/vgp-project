"use client";

import { useActionState, useEffect, useState } from "react";
import { signUpAction, type FormState } from "@/app/actions/auth";
import { ErrorText } from "@/components/ui";

const ROLES = ["Intern", "Co-op", "Entry-level"];
const TEAMS = ["Marketing", "Finance", "Operations", "Tech", "Other"];

export function SignUpForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUpAction, undefined);
  const [tz, setTz] = useState("UTC");
  useEffect(() => setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), []);
  const err = (f: string) => (state?.field === f ? "err-msg" : undefined);

  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="timezone" value={tz} suppressHydrationWarning />
      <Field label="First name" name="firstName" autoComplete="given-name" describedBy={err("firstName")} />
      <Field label="Work email" name="email" type="email" autoComplete="email" describedBy={err("email")} />
      <Field label="Pilot access code" name="accessCode" autoComplete="off" describedBy={err("accessCode")} hint="It’s in your welcome email." />
      <div className="grid grid-cols-2 gap-3">
        <Select label="Role" name="role" options={ROLES} />
        <Select label="Team" name="teamType" options={TEAMS} />
      </div>
      <p className="-mt-2 text-xs text-muted">Scenarios use projects from your kind of team.</p>
      <label className="grid gap-1">
        <span className="font-bold">
          What do you want to get better at? <span className="font-normal text-muted">(optional)</span>
        </span>
        <textarea
          name="writingGoals"
          suppressHydrationWarning
          maxLength={500}
          rows={3}
          className="rounded-[16px] border-2 border-steel bg-card px-3 py-2"
          placeholder="For example: writing emails to senior people without overthinking them"
        />
        <span className="text-xs text-muted">Only you see this. It’s never sent to the AI.</span>
      </label>
      <ErrorText id="err-msg">{state?.error}</ErrorText>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Creating your account…" : "Continue"}
      </button>
    </form>
  );
}

function Field(p: { label: string; name: string; type?: string; autoComplete?: string; hint?: string; describedBy?: string }) {
  return (
    <label className="grid gap-1">
      <span className="font-bold">{p.label}</span>
      <input
        name={p.name}
        type={p.type ?? "text"}
        autoComplete={p.autoComplete}
        aria-invalid={!!p.describedBy}
        aria-describedby={p.describedBy}
        className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3"
        required
        suppressHydrationWarning
      />
      {p.hint && <span className="text-xs text-muted">{p.hint}</span>}
    </label>
  );
}

function Select({ label, name, options }: { label: string; name: string; options: string[] }) {
  return (
    <label className="grid gap-1">
      <span className="font-bold">{label}</span>
      <select name={name} suppressHydrationWarning className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3" defaultValue={options[0]}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
