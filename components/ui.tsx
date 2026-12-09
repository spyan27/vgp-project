/** Small shared UI pieces (CLAUDE.md §10). Server-safe: no hooks. */
import Link from "next/link";
import type { ReactNode } from "react";
import { channelTone, STAKES_BARS, stakesTone } from "@/lib/brand/tags";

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

/** Channel icons, drawn as simple strokes in the tag's ink. */
const CHANNEL_ICONS: Record<string, string> = {
  Teams: "M4 5h16v10H9l-5 4z",
  Slack: "M9 4l-2 16M17 4l-2 16M4 9h16M3 15h16",
  Email: "M3 6h18v12H3zM3 7l9 6 9-6",
  "Text message": "M7 2h10v20H7zM10 18h4",
  Meeting: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.7-5 6-5s6 2 6 5M16.5 5.5a2.5 2.5 0 0 1 0 5M18 15c2 .5 3 2 3 5",
  "Video call": "M3 7h12v10H3zM15 10.5l6-3.5v10l-6-3.5",
  Calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  "Your notes": "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
  Planner: "M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11",
};

/**
 * The channel tag, in its channel's color (lib/brand/tags.ts): Teams violet,
 * Slack aubergine, Email blue, text messages sand, meetings teal-cyan, notes slate. The channel name is the text,
 * so color is never the only cue.
 */
export function ChannelTag({ channel }: { channel: string }) {
  const icon = CHANNEL_ICONS[channel] ?? CHANNEL_ICONS["Your notes"];
  return (
    <span className={`tag-chip tone-${channelTone(channel)} inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold`} data-tone={channelTone(channel)}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icon} />
      </svg>
      {channel}
    </span>
  );
}

/**
 * The stakes tag: slate for low, amber for medium, solid plum for high, with a
 * 1-to-3 bar meter and the word, so the level never depends on color alone.
 * None of these is the correct green or the incorrect red, so stakes never look
 * like answer feedback.
 */
export function StakesTag({ stakes }: { stakes: string }) {
  const tone = stakesTone(stakes);
  const bars = STAKES_BARS[tone];
  return (
    <span className={`tag-chip stakes-${tone} inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold`} data-tone={tone}>
      <span className="inline-flex items-end gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`w-1 rounded-sm ${i <= bars ? "stakes-bar-on" : "stakes-bar-off"}`} style={{ height: 4 + i * 2 }} />
        ))}
      </span>
      Stakes: {stakes.toLowerCase()}
    </span>
  );
}
