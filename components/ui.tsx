/** Small shared UI pieces (CLAUDE.md §10). Server-safe: no hooks. */
import Link from "next/link";
import type { ReactNode } from "react";

export function ErrorText({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-3 rounded-xl border-2 border-bad-ink bg-bad-soft px-3 py-2 text-sm font-bold text-bad-ink">
      {children}
    </p>
  );
}

export function SetupProgress({ step, of = 4 }: { step: number; of?: number }) {
  return (
    <div className="pt-6 pb-2">
      <div
        className="h-4 w-full overflow-hidden rounded-full bg-selected"
        role="progressbar"
        aria-label={`Setup, step ${step} of ${of}`}
        aria-valuemin={0}
        aria-valuemax={of}
        aria-valuenow={step}
      >
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / of) * 100}%` }} />
      </div>
      <p className="eyebrow mt-2">
        Setup · step {step} of {of}
      </p>
    </div>
  );
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={`btn btn-${variant}`}>
      {children}
    </Link>
  );
}

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  // Identity colors for initials. Each takes white text at AA; none reuses the correct/incorrect feedback colors.
  const palette = ["#006d73", "#18283f", "#874218", "#526176", "#00565b", "#5b3f7a"];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-white"
      style={{ width: size, height: size, background: palette[h % palette.length], fontSize: size * 0.38 }}
    >
      {initials || "?"}
    </span>
  );
}

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "high" | "medium" | "low" }) {
  // Stakes show as a 1-3 bar meter in neutral ink, so they never borrow the correct/incorrect feedback colors.
  const bars = tone === "high" ? 3 : tone === "medium" ? 2 : tone === "low" ? 1 : 0;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-line bg-card px-2.5 py-0.5 text-xs font-extrabold text-ink">
      {bars > 0 && (
        <span className="inline-flex items-end gap-0.5" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <span key={i} className={`w-1 rounded-sm ${i <= bars ? "bg-ink" : "bg-line"}`} style={{ height: 4 + i * 2 }} />
          ))}
        </span>
      )}
      {children}
    </span>
  );
}
