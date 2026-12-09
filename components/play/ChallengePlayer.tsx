"use client";

/**
 * Full-screen challenge (CLAUDE.md §10): close button, thick progress bar, a
 * quiet 120 s timer, the scenario bubble, the format UI and a sticky Check
 * button. Then the feedback sheet, the XP screen, and level-up celebration.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { branchNextAction, chooseLevelAction, claudePickAction, reportAction, retryAction, submitAction, timeoutAction } from "@/app/actions/play";
import { ErrorText } from "@/components/ui";
import { Flame, GoalRing, MixProgress } from "@/components/progress";
import type { ScoredResult } from "@/lib/services/attempt";
import { WRONG_MAX } from "@/lib/types";
import type { ScenarioView } from "@/lib/services/game";
import { OptionCards } from "./OptionCards";
import { ScenarioBubble } from "./ScenarioBubble";
import { TileOrder } from "./TileOrder";
import { BuildReply } from "./BuildReply";
import { SenderPortrait } from "./ScenarioBubble";
import { CelebrationSprite } from "@/components/sprites/Celebration";
import { Capy, type CapyMood } from "@/components/brand/Capy";
import { LEVEL_UP_LINES, REACTIONS, XP_LINES, pick } from "@/lib/brand/voice";

const LEVELS = ["Foundations", "Applied", "Pro"];
const SKILLS: Record<string, string> = { comm: "Communication", prio: "Prioritization", meet: "Meetings", mist: "Handling mistakes" };
type Phase = "answer" | "timeout" | "feedback" | "xp" | "levelup";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;
}

/** Where "Next" goes: the engine's next pick, the next Mix challenge, or the finished round's summary. */
export function nextHref(result: Pick<ScoredResult, "mix">): string {
  if (!result.mix) return "/play/new";
  return result.mix.finished ? `/mix/round/${encodeURIComponent(result.mix.roundId)}` : "/play/new?mode=mix";
}

export function ChallengePlayer({ view }: { view: ScenarioView }) {
  const router = useRouter();
  // Back links return to where the learner came from: the path, or the Mix tab.
  const home = view.mode === "mix" ? "/mix" : "/learn";
  const homeLabel = view.mode === "mix" ? "Back to Mix" : "Back to the path";
  const [phase, setPhase] = useState<Phase>(view.secondsLeft <= 0 ? "timeout" : "answer");
  const [choice, setChoice] = useState<string | null>(null);
  const [placed, setPlaced] = useState<string[]>([]);
  const [filled, setFilled] = useState<(string | null)[]>(() => (view.blanks ?? []).map(() => null));
  const [step1, setStep1] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ScoredResult | null>(null);
  const [claude, setClaude] = useState<{ reason: string } | null>(null);
  const [claudeUsed, setClaudeUsed] = useState(false);
  const [thinking, startThinking] = useTransition();
  const [pending, start] = useTransition();
  const [left, setLeft] = useState(view.secondsLeft);
  const deadline = useRef(Date.now() + view.secondsLeft * 1000);
  const timedOutLogged = useRef(false);

  const onBranchStep2 = view.format === "branch" && step1 !== null;
  const answered =
    view.format === "mc" ? !!choice : view.format === "order" ? placed.length === (view.items?.length ?? 0) : view.format === "build" ? filled.length > 0 && filled.every(Boolean) : !!choice;

  // Quiet countdown; at zero, the attempt is not scored and a retry is offered (R-RESP-01).
  useEffect(() => {
    if (phase !== "answer") return;
    const tick = () => {
      const s = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) {
        setPhase("timeout");
        if (!timedOutLogged.current) {
          timedOutLogged.current = true;
          void timeoutAction(view.scenarioId);
        }
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [phase, view.scenarioId]);

  const reset = useCallback(() => {
    setClaude(null);
    setChoice(null);
    setPlaced([]);
    setFilled((view.blanks ?? []).map(() => null));
    setStep1(null);
    setAfter(null);
    setError(undefined);
  }, [view.blanks]);

  const retry = () =>
    start(async () => {
      const ok = await retryAction(view.scenarioId);
      if (!ok) return router.push(home);
      reset();
      timedOutLogged.current = false;
      deadline.current = Date.now() + view.timeLimit * 1000;
      setLeft(view.timeLimit);
      setPhase("answer");
    });

  /** "Let Claude play" (demo flag): fill in Claude's answer; the presenter taps Check to score it from the key. */
  const letClaudePlay = () =>
    startThinking(async () => {
      setError(undefined);
      const r = await claudePickAction(view.scenarioId, onBranchStep2 ? step1 : null);
      if (!r.ok) return setError(r.message);
      setClaudeUsed(true);
      if (Array.isArray(r.answer)) (view.format === "build" ? setFilled : setPlaced)(r.answer);
      else setChoice(r.answer);
      setClaude({ reason: r.reason });
    });

  const check = () => {
    if (!answered || pending) return;
    if (view.format === "branch" && !onBranchStep2) {
      const picked = choice!;
      return start(async () => {
        const r = await branchNextAction(view.scenarioId, picked);
        if (!r.ok) return setError(r.error);
        setStep1(picked);
        setAfter(r.after);
        setChoice(null);
        setClaude(null);
        setError(undefined);
        window.scrollTo(0, 0);
      });
    }
    const response = view.format === "mc" ? choice : view.format === "order" ? placed : view.format === "build" ? filled : [step1, choice];
    start(async () => {
      const r = await submitAction(view.scenarioId, response);
      if (r.status === "scored") {
        setResult(r);
        setPhase("feedback");
      } else if (r.status === "timeout") {
        setPhase("timeout");
      } else if (r.status === "retry") {
        setError(r.message);
      } else {
        setError(r.message);
      }
    });
  };

  if (view.scored && !result) {
    return (
      <main className="flex flex-col items-center py-16 text-center">
        <Capy mood="happy" size={112} />
        <h1 className="mt-4 text-2xl font-extrabold">You’ve already answered this one.</h1>
        <p className="mt-2 text-muted">Start a new challenge from your path.</p>
        <div className="mt-6">
          <Link href={home} className="btn btn-primary">{homeLabel}</Link>
        </div>
      </main>
    );
  }

  const segments = view.format === "branch" ? 2 : 1;
  const segsDone = phase === "feedback" || phase === "xp" || phase === "levelup" ? segments : onBranchStep2 ? 1 : 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-page pt-4 pb-3">
        <Link href={home} aria-label={view.mode === "mix" ? "Close challenge and go back to Mix" : "Close challenge and go back to the path"} className="flex h-10 w-10 items-center justify-center rounded-full text-2xl font-extrabold text-muted hover:bg-card hover:text-ink">
          ×
        </Link>
        <div className="flex grow gap-1.5" role="progressbar" aria-label="Challenge progress" aria-valuemin={0} aria-valuemax={segments} aria-valuenow={segsDone}>
          {Array.from({ length: segments }).map((_, i) => (
            <div key={i} className="h-4 grow overflow-hidden rounded-full bg-selected">
              <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: i < segsDone ? "100%" : "0%" }} />
            </div>
          ))}
        </div>
        <span className={`w-12 text-right text-sm font-bold tabular-nums ${left <= 20 && phase === "answer" ? "text-bad-ink" : "text-muted"}`} aria-label={`${left} seconds left`} role="timer">
          {fmt(left)}
        </span>
      </header>

      <main className="grid grow content-start gap-5 pb-4">
        <p className="eyebrow">
          {SKILLS[view.skill]} · {LEVELS[view.level]} · {view.format === "mc" ? "Pick a reply" : view.format === "order" ? "Put in order" : view.format === "build" ? "Build a reply" : `Branching, step ${onBranchStep2 ? 2 : 1} of 2`}
        </p>
        <ScenarioBubble sender={view.sender} channel={view.channel} stakes={view.stakes} body={view.body} subject={view.subject} />

        {onBranchStep2 && after && (
          <div className="pop-in flex items-start gap-3 rounded-[16px] border-2 border-b-4 border-line bg-card px-4 py-3 text-ink" role="status">
            <SenderPortrait name={view.sender.name} size={40} />
            <div>
              <p className="eyebrow">What happened next</p>
              <p className="mt-1">{after}</p>
            </div>
          </div>
        )}

        <h1 className="text-xl leading-snug font-extrabold">{view.format === "branch" ? view.steps![onBranchStep2 ? 1 : 0].prompt : view.prompt}</h1>

        {view.format === "mc" && <OptionCards label={view.prompt!} options={view.options!} value={choice} onChange={setChoice} />}
        {view.format === "order" && <TileOrder items={view.items!} placed={placed} onChange={setPlaced} />}
        {view.format === "build" && <BuildReply blanks={view.blanks!} tiles={view.tiles!} filled={filled} onChange={setFilled} />}
        {view.format === "branch" && (
          <OptionCards key={onBranchStep2 ? "s2" : "s1"} label={view.steps![onBranchStep2 ? 1 : 0].prompt} options={view.steps![onBranchStep2 ? 1 : 0].options} value={choice} onChange={setChoice} />
        )}
        {claude && (
          <div className="pop-in flex items-start gap-3" role="status">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-extrabold text-card">AI</span>
            <div className="rounded-[16px] border-2 border-line bg-card px-4 py-3">
              <p className="eyebrow">Claude’s pick</p>
              <p className="mt-1">{claude.reason || "Here’s my answer."}</p>
              <p className="mt-1 text-sm text-muted">Tap Check to score it against the answer key.</p>
            </div>
          </div>
        )}
        <ErrorText>{error}</ErrorText>
      </main>

      {phase === "answer" && (
        <div className="sticky bottom-0 border-t-2 border-line bg-page py-4">
          {view.claudePlayer && (
            <button type="button" className="btn btn-secondary mb-3" disabled={thinking || pending} onClick={letClaudePlay}>
              {thinking ? "Claude is thinking…" : "Let Claude play"}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={!answered || pending || thinking} onClick={check}>
            {pending ? "Checking…" : view.format === "branch" && !onBranchStep2 ? "Continue" : "Check"}
          </button>
        </div>
      )}

      {phase === "timeout" && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/50 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="to-h">
          <div className="w-full max-w-[600px] rounded-t-[24px] bg-card p-6 sm:rounded-[24px]">
            <div className="flex items-center gap-3">
              <Capy mood="oops" size={72} className="shrink-0" />
              <h2 id="to-h" className="text-2xl font-extrabold">Time’s up</h2>
            </div>
            <p className="mt-2 text-muted">This one wasn’t scored and won’t count. Take another run at the same situation.</p>
            <div className="mt-5 grid gap-3">
              <button type="button" className="btn btn-primary" onClick={retry} disabled={pending} autoFocus>
                Try again
              </button>
              <Link href={home} className="btn btn-secondary">{homeLabel}</Link>
            </div>
          </div>
        </div>
      )}

      {phase === "feedback" && result && <FeedbackSheet result={result} byClaude={claudeUsed} onContinue={() => setPhase("xp")} />}
      {phase === "xp" && result && (
        <XpScreen
          result={result}
          levelUpNext={result.mastery.status === "unlocked" || (result.mastery.status === "pro-mastered" && result.mastery.first)}
          onContinue={() => (result.mastery.status === "unlocked" || (result.mastery.status === "pro-mastered" && result.mastery.first) ? setPhase("levelup") : router.push(home))}
          onNext={() => router.push(nextHref(result))}
        />
      )}
      {/* In a Mix round the level choice comes first (R-LVL-01), then the round carries on. */}
      {phase === "levelup" && result && <LevelUp result={result} onDone={() => router.push(result.mix ? nextHref(result) : "/learn")} />}
    </div>
  );
}

/*
 * Feedback bands (CLAUDE.md §10). 8-10 uses the correct colors and 0-4 the
 * incorrect colors. 5-7 ("Almost.") is a plain white sheet: partly right, so it
 * borrows neither; the per-part marks below show which parts were right.
 */
const BANDS: Record<ScoredResult["band"], { cls: string; mood: CapyMood; head: readonly string[] }> = {
  great: { cls: "is-correct border-t-4", mood: "cheer", head: ["Nice!", "Great call!", "Spot on!"] },
  almost: { cls: "bg-card text-ink border-t-4 border-steel", mood: "think", head: ["Almost."] },
  notyet: { cls: "is-incorrect border-t-4", mood: "oops", head: ["Not quite."] },
};

function FeedbackSheet({ result, byClaude, onContinue }: { result: ScoredResult; byClaude: boolean; onContinue: () => void }) {
  const b = BANDS[result.band];
  const head = result.score === 10 ? b.head[b.head.length - 1] : b.head[0];
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState("");
  const [reported, setReported] = useState<string>();
  const [pending, start] = useTransition();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center" role="dialog" aria-modal="false" aria-labelledby="fb-h">
      <section className={`sheet-in max-h-[85dvh] w-full max-w-[600px] overflow-y-auto rounded-t-[24px] p-5 pb-6 shadow-2xl ${b.cls}`}>
        <div className="flex items-center gap-3">
          <Capy mood={b.mood} size={72} className="capy-bob shrink-0" />
          <div className="min-w-0 grow">
            <h2 id="fb-h" ref={ref} tabIndex={-1} className="text-2xl font-extrabold outline-none">
              {head}
            </h2>
            <p className="text-sm font-extrabold">{pick(REACTIONS[result.band], result.attemptId)}</p>
          </div>
          <span className="shrink-0 text-3xl font-extrabold" aria-label={`Score ${result.score} out of 10`}>
            {result.score}
            <span className="text-lg">/10</span>
          </span>
        </div>
        {byClaude && <p className="mt-2 inline-block rounded-full border-2 border-line bg-card px-3 py-0.5 text-xs font-extrabold tracking-wide text-ink uppercase">Answered by Claude</p>}
        <p className="mt-1 text-lg font-extrabold">{verdictLine(result.review)}</p>
        {/* R-SCORE-01: the parts below add up to more than 7, so say why the score stops there. */}
        {result.capped && <p className="mt-1 text-sm font-bold">Only the best answer scores 8 or more, so this one stops at {WRONG_MAX}.</p>}
        {/* The AI's explanation (R-EXPL-01). When it fell back, the key's rationale below already says the same thing. */}
        {result.explanationSource === "model" && <p className="mt-2 leading-relaxed">{result.explanation}</p>}
        <ReviewDetails review={result.review} />
        <div className="mt-3 text-sm">
          {reported ? (
            <p role="status" className="font-bold">{reported}</p>
          ) : reporting ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => setReported((await reportAction(result.attemptId, note)).message));
              }}
              className="grid gap-2"
            >
              <label className="grid gap-1">
                <span className="font-bold">What seems wrong? (optional)</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="rounded-xl border-2 border-steel bg-card px-3 py-2 text-ink" />
              </label>
              <button className="btn btn-secondary" disabled={pending}>Send report</button>
            </form>
          ) : (
            <button type="button" className="font-bold underline underline-offset-2" onClick={() => setReporting(true)}>
              This answer seems wrong
            </button>
          )}
        </div>
        <button type="button" className="btn btn-primary mt-4" onClick={onContinue}>
          Continue
        </button>
      </section>
    </div>
  );
}

/** Where the learner stands on R-MAST-01, in one line. */
function masteryNote(result: ScoredResult): string {
  const m = result.mastery;
  const lv = LEVELS[result.level];
  if (m.status === "not-yet" && m.reason === "attempts") {
    const n = 3 - m.attempts;
    return `${n} more ${n === 1 ? "try" : "tries"} at ${lv} before mastery can count`;
  }
  if (m.status === "not-yet" && m.reason === "variety")
    return `Last 3 at ${lv}: ${m.average?.toFixed(1)}. To master it, show it on a different situation too: your next one will mix it up.`;
  return `Last 3 at ${lv}: ${result.unit.recentAverage?.toFixed(1)} (8.0 to master)`;
}

/** One direct line: right or wrong, before any nuance. */
function verdictLine(r: ScoredResult["review"]): string {
  if (r.format === "mc") return r.correct ? "Right: you picked the best reply." : `Not the best reply. Yours earned ${r.yours.pts} of 10.`;
  if (r.format === "order") return r.correct ? "Right: every part is in the best order." : `${r.rightSpots} of ${r.total} parts in the right spot.`;
  if (r.format === "build") return r.correct ? "Right: every part of your reply is the best fit." : `${r.rightBlanks} of ${r.total} parts are the best fit.`;
  const right = r.steps.filter((s) => s.correct).length;
  return right === 2 ? "Right: both steps were the best call." : right === 1 ? `One of two steps was the best call.` : "Neither step was the best call.";
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-on-primary ${ok ? "bg-good-ink" : "bg-bad-ink"}`} aria-hidden="true">
      {ok ? "✓" : "✗"}
    </span>
  );
}

function Choice({ label, c, ok }: { label: string; c: { text: string; pts: number; max: number; why: string; coach?: string }; ok: boolean }) {
  return (
    <div className={`rounded-xl border-2 bg-card p-3 text-ink ${ok ? "border-good-ink" : "border-bad-ink"}`}>
      <p className={`flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase ${ok ? "text-good-ink" : "text-bad-ink"}`}>
        <Mark ok={ok} />
        {label} <span className="ml-auto tabular-nums normal-case">{c.pts}/{c.max}</span>
        <span className="sr-only">{ok ? "(right)" : "(not the best)"}</span>
      </p>
      <p className="mt-1 font-bold">{c.text}</p>
      <p className="mt-1 text-sm leading-relaxed">{c.why}</p>
      {c.coach && (
        <p className="mt-2 rounded-lg border-l-4 border-primary bg-page px-3 py-2 text-sm leading-relaxed">
          <strong>For your writing: </strong>
          {c.coach}
        </p>
      )}
    </div>
  );
}

/** Direct right/wrong for each part, with the key's own reasoning (CLAUDE.md §10). */
function ReviewDetails({ review }: { review: ScoredResult["review"] }) {
  if (review.format === "mc")
    return (
      <div className="mt-3 grid gap-2">
        <Choice label="Your answer" c={review.yours} ok={review.correct} />
        {review.best && <Choice label="Best answer" c={review.best} ok />}
      </div>
    );
  if (review.format === "branch")
    return (
      <div className="mt-3 grid gap-3">
        {review.steps.map((s, i) => (
          <div key={i} className="grid gap-2">
            <p className="text-sm font-extrabold">Step {i + 1}: {s.prompt}</p>
            <Choice label="Your pick" c={s.yours} ok={s.correct} />
            {s.best && <Choice label="Best pick" c={s.best} ok />}
          </div>
        ))}
      </div>
    );
  if (review.format === "build") return <BuildReview review={review} />;
  return <OrderReview review={review} />;
}

/**
 * "Build a reply" feedback (CLAUDE.md §10): each part with your tile and,
 * when yours isn't the best fit, the best tile, then the key's reasons
 * split into what to fix and what was right. Built from the key only.
 */
function BuildReview({ review }: { review: Extract<ScoredResult["review"], { format: "build" }> }) {
  const fix = review.blanks.filter((b) => !b.correct);
  const kept = review.blanks.filter((b) => b.correct);
  return (
    <div className="mt-3 grid gap-4">
      {fix.length > 0 && (
        <section aria-labelledby="fb-fix" className="grid gap-2">
          <h3 id="fb-fix" className="flex items-center gap-2 text-base font-extrabold text-bad-ink">
            <Mark ok={false} /> What to fix ({fix.length})
          </h3>
          {fix.map((b) => (
            <div key={b.label} className="grid gap-2 rounded-xl border-2 border-l-8 border-bad-ink bg-card p-3 text-ink">
              <p className="text-sm font-extrabold">{b.label}</p>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-bad-ink">
                  <Mark ok={false} /> Yours <span className="ml-auto tabular-nums">{b.yours.pts}/{b.yours.max}</span>
                  <span className="sr-only">(not the best fit)</span>
                </p>
                <p className="mt-1 text-sm font-bold">{b.yours.text}</p>
                <p className="mt-1 text-sm leading-relaxed">
                  {b.yours.why}
                  {b.yours.belongsIn && <> It fits {b.yours.belongsIn} better.</>}
                </p>
              </div>
              {b.best && (
                <div className="rounded-lg border-2 border-good-ink bg-card p-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-good-ink">
                    <Mark ok /> Best fit
                  </p>
                  <p className="mt-1 text-sm font-bold">{b.best.text}</p>
                  <p className="mt-1 text-sm leading-relaxed">{b.best.why}</p>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {kept.length > 0 && (
        <section aria-labelledby="fb-kept" className="grid gap-2">
          <h3 id="fb-kept" className="flex items-center gap-2 text-base font-extrabold text-good-ink">
            <Mark ok /> What you got right ({kept.length})
          </h3>
          {kept.map((b) => (
            <div key={b.label} className="rounded-xl border-2 border-l-8 border-good-ink bg-card p-3 text-ink">
              <p className="text-sm font-extrabold text-good-ink">{b.label}</p>
              <p className="mt-0.5 text-sm font-bold">{b.yours.text}</p>
              <p className="mt-1 text-sm leading-relaxed">{b.yours.why}</p>
            </div>
          ))}
        </section>
      )}

      <div className="rounded-xl border-2 border-line bg-card p-3 text-ink">
        <p className="eyebrow">The pattern</p>
        <p className="mt-1 text-sm leading-relaxed">{review.whyReply}</p>
      </div>
    </div>
  );
}

/**
 * "Put in order" feedback (CLAUDE.md §10): the learner's order and the best
 * order side by side, one row per spot, so every misplaced part stands out.
 * Then the key's reasons, split into what to fix and what was right.
 */
function OrderReview({ review }: { review: Extract<ScoredResult["review"], { format: "order" }> }) {
  const fix = review.tiles.filter((t) => !t.correct);
  const kept = review.tiles.filter((t) => t.correct);
  const hasWhy = review.tiles.some((t) => t.why);
  return (
    <div className="mt-3 grid gap-4">
      {/* A perfect order would show the same column twice, so the cards below carry it alone. */}
      {!review.correct && (
      <table className="w-full table-fixed border-separate border-spacing-x-1.5 border-spacing-y-1.5 -mx-1.5 text-ink" aria-label="Your order compared with the best order">
        <colgroup>
          <col className="w-6" />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Spot</span></th>
            <th scope="col" className="text-left text-xs font-extrabold tracking-wide uppercase">Your order</th>
            <th scope="col" className="text-left text-xs font-extrabold tracking-wide text-good-ink uppercase">Best order</th>
          </tr>
        </thead>
        <tbody>
          {review.yours.map((mine, i) => {
            const best = review.tiles[i];
            return (
              <tr key={i}>
                <th scope="row" className="align-middle text-base font-extrabold tabular-nums">{i + 1}</th>
                <td className={`rounded-xl border-2 p-2.5 align-top ${mine.correct ? "border-good-ink bg-card" : "border-bad-ink bg-card"}`}>
                  <p className={`flex items-center gap-1.5 text-xs font-extrabold ${mine.correct ? "text-good-ink" : "text-bad-ink"}`}>
                    <Mark ok={mine.correct} />
                    {mine.correct ? "Right spot" : `Belongs at ${mine.correctPos}`}
                  </p>
                  <p className="mt-1.5 text-sm leading-snug">{mine.text}</p>
                </td>
                <td className="rounded-xl border-2 border-good-ink bg-card p-2.5 align-top">
                  <p className="text-xs font-extrabold text-good-ink">{best.correct ? "Same as yours" : `You had it at ${best.yourPos}`}</p>
                  <p className="mt-1.5 text-sm leading-snug">{best.text}</p>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      )}

      {fix.length > 0 && (
        <section aria-labelledby="fb-fix" className="grid gap-2">
          <h3 id="fb-fix" className="flex items-center gap-2 text-base font-extrabold text-bad-ink">
            <Mark ok={false} /> What to fix ({fix.length})
          </h3>
          {fix.map((t) => (
            <div key={t.correctPos} className="rounded-xl border-2 border-l-8 border-bad-ink bg-card p-3 text-ink">
              <p className="text-sm font-extrabold text-bad-ink">Move from spot {t.yourPos} to spot {t.correctPos}</p>
              <p className="mt-0.5 line-clamp-1 text-sm font-bold">{t.text}</p>
              {t.why && <p className="mt-1 text-sm leading-relaxed">{t.why}</p>}
            </div>
          ))}
        </section>
      )}

      {kept.length > 0 && (hasWhy || review.correct) && (
        <section aria-labelledby="fb-kept" className="grid gap-2">
          <h3 id="fb-kept" className="flex items-center gap-2 text-base font-extrabold text-good-ink">
            <Mark ok /> What you got right ({kept.length})
          </h3>
          {kept.map((t) => (
            <div key={t.correctPos} className="rounded-xl border-2 border-l-8 border-good-ink bg-card p-3 text-ink">
              <p className="text-sm font-extrabold text-good-ink">Spot {t.correctPos}</p>
              <p className={`mt-0.5 text-sm font-bold ${review.correct ? "" : "line-clamp-1"}`}>{t.text}</p>
              {t.why && <p className="mt-1 text-sm leading-relaxed">{t.why}</p>}
            </div>
          ))}
        </section>
      )}

      <div className="rounded-xl border-2 border-line bg-card p-3 text-ink">
        <p className="eyebrow">The pattern</p>
        <p className="mt-1 text-sm leading-relaxed">{review.whyOrder}</p>
      </div>
    </div>
  );
}

function XpScreen({ result, levelUpNext, onContinue, onNext }: { result: ScoredResult; levelUpNext: boolean; onContinue: () => void; onNext: () => void }) {
  const total = result.xp.earned + result.xp.bonus;
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center overflow-y-auto bg-page px-4 text-center" role="dialog" aria-modal="true" aria-labelledby="xp-h">
      <div className="pop-in w-full max-w-[600px]">
        <Capy mood="cheer" size={120} className="capy-bob mx-auto" />
        {/* Standalone reward text on the page: burnt orange (CLAUDE.md §10). */}
        <p className="mt-2 text-6xl font-extrabold text-reward-ink" id="xp-h">+{total} XP</p>
        <p className="mt-1 text-sm font-extrabold text-muted">{pick(XP_LINES, result.attemptId)}</p>
        {result.xp.bonus > 0 && <p className="mt-2 font-bold text-reward-ink">Includes +{result.xp.bonus} for hitting today’s goal</p>}
        <div className="mt-8 grid grid-cols-2 gap-3">
          <div className="card border-reward bg-reward">
            <div className="flex justify-center text-2xl"><Flame count={result.streak} /></div>
            <p className="mt-1 text-sm font-bold text-reward-ink">day streak</p>
          </div>
          <div className="card">
            <div className="flex justify-center"><GoalRing done={result.today.done} goal={result.today.goal} size={40} /></div>
            <p className="mt-1 text-sm text-muted">today’s goal</p>
          </div>
        </div>
        {result.mix && <MixProgress scored={result.mix.scored} size={result.mix.size} />}
        <p className="mt-6 text-sm text-muted">{masteryNote(result)}</p>
        {levelUpNext ? (
          <button type="button" className="btn btn-primary mt-8" onClick={onContinue} autoFocus>
            Continue
          </button>
        ) : (
          // CLAUDE.md §14: "Next challenge" asks the selection engine for the next unit (R-SEL-01), same as the highlighted path node.
          // In a Mix round it opens the round's next challenge, or its summary once the round is done.
          <div className="mt-8 grid gap-3">
            <button type="button" className="btn btn-primary" onClick={onNext} autoFocus>
              {result.mix ? (result.mix.finished ? "See round summary" : `Next in mix (${result.mix.scored + 1} of ${result.mix.size})`) : "Next challenge"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onContinue}>
              {result.mix ? "Back to Mix" : "Back to the path"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** What earned mastery: the last 3 tries, by situation and score (R-MAST-01). */
function Evidence({ result }: { result: ScoredResult }) {
  const ev = result.mastery.evidence;
  if (!ev?.length) return null;
  const situations = new Set(ev.map((e) => e.title)).size;
  return (
    <div className="card mt-6 text-left">
      <p className="eyebrow">
        What you proved: {ev.length} tries, {situations} different {situations === 1 ? "situation" : "situations"}
      </p>
      <ul className="mt-2 grid gap-1">
        {ev.map((e, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span>{e.title}</span>
            <strong className="tabular-nums">{e.score}/10</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LevelUp({ result, onDone }: { result: ScoredResult; onDone: () => void }) {
  const [pending, start] = useTransition();
  const m = result.mastery;
  const choose = (level: number) =>
    start(async () => {
      await chooseLevelAction(result.skill, level, "celebration");
      onDone();
    });
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-page px-4 text-center" role="dialog" aria-modal="true" aria-labelledby="lv-h">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 24 }).map((_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.12}s`, background: ["var(--primary)", "var(--reward)", "var(--reward-ink)", "var(--steel)"][i % 4] }} />
        ))}
      </div>
      <div className="pop-in relative w-full max-w-[600px]">
        <CelebrationSprite />
        {m.status === "unlocked" ? (
          <>
            <p className="reward-pill mt-4 text-sm">{pick(LEVEL_UP_LINES, result.attemptId)}</p>
            <h2 id="lv-h" className="mt-2 text-3xl font-extrabold">{LEVELS[m.unlockedLevel]} unlocked!</h2>
            <p className="mt-2 text-muted">
              You mastered {SKILLS[result.skill]} at {LEVELS[result.level]}: your last three tries averaged {m.average.toFixed(1)}. Move up now, or keep practicing a little longer. It’s your call.
            </p>
            <Evidence result={result} />
            <div className="mt-8 grid gap-3">
              <button type="button" className="btn btn-primary" disabled={pending} onClick={() => choose(m.unlockedLevel)} autoFocus>
                Move up to {LEVELS[m.unlockedLevel]}
              </button>
              <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => choose(result.level)}>
                Keep practicing
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="reward-pill mt-4 text-sm">{pick(LEVEL_UP_LINES, result.attemptId)}</p>
            <h2 id="lv-h" className="mt-2 text-3xl font-extrabold">Pro mastered!</h2>
            <p className="mt-2 text-muted">You’ve mastered every level of {SKILLS[result.skill]}. It stays in your rotation so it sticks.</p>
            <Evidence result={result} />
            <button type="button" className="btn btn-primary mt-8" onClick={onDone} autoFocus>
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  );
}
