/** Small progress visuals shared by the top bar, XP screen and dashboard. */
export function GoalRing({ done, goal, size = 36 }: { done: number; goal: number; size?: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, goal ? done / goal : 0);
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`Daily goal: ${Math.min(done, goal)} of ${goal} challenges`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--selected)" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <span className="text-sm font-extrabold">
        {Math.min(done, goal)}/{goal}
      </span>
    </span>
  );
}

/** Streak. On white it's burnt-orange text; as a `pill` it sits on an apricot reward surface. */
export function Flame({ count, pill = false }: { count: number; pill?: boolean }) {
  return (
    <span className={pill ? "reward-pill text-sm" : "inline-flex items-center gap-1 font-extrabold text-reward-ink"} aria-label={`${count} day streak`}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.2.8 2 1.8 2 1.6 0 2.2-1.6 1.7-3.6C16.5 10 19 13 19 15.5 19 19.6 15.9 22 12 22s-7-2.4-7-6.5C5 10.7 10 8 12 2z" />
      </svg>
      {count}
    </span>
  );
}

/** XP. Same rule as the streak: burnt orange on white, apricot surface as a pill. */
export function XpBadge({ xp, pill = false }: { xp: number; pill?: boolean }) {
  return (
    <span className={pill ? "reward-pill text-sm" : "inline-flex items-center gap-1 font-extrabold text-reward-ink"} aria-label={`${xp} XP`}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
      </svg>
      {xp}
    </span>
  );
}

/** Round progress: one dot per challenge, filled once scored. The text says the same for screen readers. */
export function MixProgress({ scored, size }: { scored: number; size: number }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      <div className="flex gap-2" aria-hidden="true">
        {Array.from({ length: size }, (_, i) => (
          <span key={i} className={`h-3 w-3 rounded-full ${i < scored ? "bg-primary" : "border-2 border-steel"}`} />
        ))}
      </div>
      <p className="text-sm font-bold text-ink">Mix round: {scored} of {size} done</p>
    </div>
  );
}
