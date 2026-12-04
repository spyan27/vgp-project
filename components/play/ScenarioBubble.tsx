"use client";

/**
 * The scenario as a speech bubble from the sender, with channel and stakes
 * chips (CLAUDE.md §10). Cast members appear as their hand-drawn sprite; a
 * note to self shows the learner's own avatar. Anyone else falls back to
 * initials.
 */
import { useLearnerLook } from "@/components/sprites/LookContext";
import { Portrait } from "@/components/sprites/Sprite";
import { Avatar, Chip } from "@/components/ui";
import { castFor } from "@/lib/sprites/cast";

export function SenderPortrait({ name, size = 52 }: { name: string; size?: number }) {
  const me = useLearnerLook();
  const cast = castFor(name);
  if (name === "You") return <Portrait look={me.look} size={size} bg="var(--selected)" />;
  if (cast) return <Portrait look={cast.look} size={size} />;
  return <Avatar name={name} size={size} />;
}

export function ScenarioBubble(p: { sender: { name: string; role: string }; channel: string; stakes: string; body: string; title?: string }) {
  const tone = p.stakes === "High" ? "high" : p.stakes === "Medium" ? "medium" : "low";
  return (
    <figure className="flex items-start gap-3" aria-label={`Message from ${p.sender.name}`}>
      <SenderPortrait name={p.sender.name} />
      <div className="min-w-0 grow">
        <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong>{p.sender.name}</strong>
          <span className="text-muted">{p.sender.role}</span>
        </figcaption>
        <blockquote className="relative mt-1 rounded-[16px] rounded-tl-sm border-2 border-b-4 border-line bg-card px-4 py-3 text-lg leading-snug text-ink">
          {p.body}
        </blockquote>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip>{p.channel}</Chip>
          <Chip tone={tone}>Stakes: {p.stakes.toLowerCase()}</Chip>
        </div>
      </div>
    </figure>
  );
}
