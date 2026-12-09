"use client";

import { useActionState } from "react";
import { updatePreferencesAction } from "@/app/actions/profile";
import { ErrorText } from "@/components/ui";

export function PreferencesForm({ dailyTime, preferredFormat }: { dailyTime: number; preferredFormat: string }) {
  const [state, action, pending] = useActionState(updatePreferencesAction, undefined);
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1">
        <span className="font-bold">Daily time</span>
        <select name="dailyTime" defaultValue={dailyTime} className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3">
          <option value={5}>5 minutes · 1 challenge a day</option>
          <option value={10}>10 minutes · 2 challenges a day</option>
          <option value={15}>15 minutes · 3 challenges a day</option>
        </select>
      </label>
      <label className="grid gap-1">
        <span className="font-bold">Favorite format</span>
        <select name="preferredFormat" defaultValue={preferredFormat} className="min-h-12 rounded-[16px] border-2 border-steel bg-card px-3">
          <option value="mixed">Mix it up</option>
          <option value="mc">Pick a reply</option>
          <option value="order">Put in order</option>
          <option value="branch">Branching</option>
          <option value="build">Build a reply</option>
        </select>
      </label>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok && <p role="status" className="text-sm font-bold text-good-ink">Saved.</p>}
      <button className="btn btn-secondary" disabled={pending}>Save preferences</button>
    </form>
  );
}
