"use client";

import { useActionState } from "react";
import { signInAction, type FormState } from "@/app/actions/auth";
import { ErrorText } from "@/components/ui";

export function SignInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, undefined);
  return (
    <form action={action} className="grid gap-4" noValidate>
      <label className="grid gap-1">
        <span className="font-bold">Work email</span>
        <input name="email" type="email" autoComplete="email" suppressHydrationWarning className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3" aria-invalid={state?.field === "email"} />
      </label>
      <label className="grid gap-1">
        <span className="font-bold">Pilot access code</span>
        <input name="accessCode" autoComplete="off" suppressHydrationWarning className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3" aria-invalid={state?.field === "accessCode"} />
      </label>
      <ErrorText>{state?.error}</ErrorText>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
