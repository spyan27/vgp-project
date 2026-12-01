/** Small shared UI pieces (CLAUDE.md §10). Server-safe: no hooks. */
import Link from "next/link";
import type { ReactNode } from "react";

export function ErrorText({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-3 rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad-ink">
      {children}
    </p>
  );
}

export function SetupProgress({ step, of = 4 }: { step: number; of?: number }) {
  return (
    <div className="pt-6 pb-2">
      <div
        className="h-4 w-full overflow-hidden rounded-full bg-surface"
        role="progressbar"
        aria-label={`Setup, step ${step} of ${of}`}
        aria-valuemin={0}
        aria-valuemax={of}
        aria-valuenow={step}
      >
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(step / of) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs font-bold tracking-wide text-muted uppercase">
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
  const palette = ["#1d5fd1", "#13803f", "#8e3fb0", "#b4470a", "#22305c", "#0f7c8c"];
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
  const cls =
    tone === "high"
      ? "bg-bad-soft text-bad-ink"
      : tone === "medium"
        ? "bg-almost-soft text-almost-ink"
        : tone === "low"
          ? "bg-good-soft text-good-ink"
          : "bg-surface text-ink";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${cls}`}>{children}</span>;
}
