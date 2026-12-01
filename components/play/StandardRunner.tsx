"use client";

/**
 * One question at a time for the baseline and the week-four assessment.
 * No feedback until every item is answered (R-BASE-01, R-ASMT-01).
 */
import { useState, useTransition } from "react";
import { submitStandardAction } from "@/app/actions/standard";
import { ErrorText } from "@/components/ui";
import type { StandardItemView } from "@/lib/services/standard";
import { OptionCards } from "./OptionCards";
import { ScenarioBubble } from "./ScenarioBubble";

const SKILL_NAMES: Record<string, string> = { comm: "Communication", prio: "Prioritization", meet: "Meetings", mist: "Handling mistakes" };

export function StandardRunner({ kind, items }: { kind: "baseline" | "assessment"; items: StandardItemView[] }) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const item = items[idx];
  const sel = answers[item.id] ?? null;
  const last = idx === items.length - 1;

  const next = () => {
    if (!sel) return;
    if (!last) {
      setIdx(idx + 1);
      window.scrollTo(0, 0);
      return;
    }
    start(async () => {
      const r = await submitStandardAction(kind, answers);
      if (r?.error) setError(r.error);
    });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="pt-6">
        <div className="h-4 w-full overflow-hidden rounded-full bg-surface" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={idx}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(idx / items.length) * 100}%` }} />
        </div>
        <p className="mt-2 text-xs font-bold tracking-wide text-muted uppercase">
          {kind === "baseline" ? "Quick test" : "Week-four check-in"} · {idx + 1} of {items.length} · {SKILL_NAMES[item.skill]}
        </p>
        <p className="mt-1 text-sm text-muted">Everyone gets the same questions here. Results come at the end.</p>
      </div>
      <div className="mt-6 grid grow content-start gap-6">
        <ScenarioBubble sender={item.sender} channel={item.channel} stakes={item.stakes} body={item.body} />
        <h1 className="text-xl font-extrabold">{item.prompt}</h1>
        <OptionCards key={item.id} label={item.prompt} options={item.options} value={sel} onChange={(id) => setAnswers((a) => ({ ...a, [item.id]: id }))} />
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="sticky bottom-0 mt-6 border-t-2 border-line bg-bg py-4">
        <button type="button" className="btn btn-primary" disabled={!sel || pending} onClick={next}>
          {pending ? "Scoring…" : last ? "See my results" : "Next question"}
        </button>
      </div>
    </div>
  );
}
