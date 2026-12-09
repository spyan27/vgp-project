"use client";

/**
 * The scenario as a speech bubble from the sender, with channel and stakes
 * tags (CLAUDE.md §10). The bubble is filled with its channel's color and the
 * tags are color-coded (lib/brand/tags.ts), so Teams, Email, meetings and
 * notes read differently at a glance. Cast members appear as their hand-drawn sprite; a
 * note to self shows the learner's own avatar. Anyone else falls back to
 * initials.
 */
import { useLearnerLook } from "@/components/sprites/LookContext";
import { Portrait } from "@/components/sprites/Sprite";
import { Avatar, ChannelTag, StakesTag } from "@/components/ui";
import { channelTone } from "@/lib/brand/tags";
import { castFor } from "@/lib/sprites/cast";

export function SenderPortrait({ name, size = 52 }: { name: string; size?: number }) {
  const me = useLearnerLook();
  const cast = castFor(name);
  if (name === "You") return <Portrait look={me.look} size={size} bg="var(--selected)" />;
  if (cast) return <Portrait look={cast.look} size={size} />;
  return <Avatar name={name} size={size} />;
}

export function ScenarioBubble(p: { sender: { name: string; role: string }; channel: string; stakes: string; body: string; title?: string }) {
  const tone = channelTone(p.channel);
  return (
    <figure className="flex items-start gap-3" aria-label={`Message from ${p.sender.name}`}>
      <SenderPortrait name={p.sender.name} />
      <div className="min-w-0 grow">
        <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong>{p.sender.name}</strong>
          <span className="text-muted">{p.sender.role}</span>
        </figcaption>
        <blockquote className={`msg-bubble tone-${tone} relative mt-1 rounded-[16px] rounded-tl-sm border-2 border-b-4 px-4 py-3.5 text-xl leading-relaxed text-ink`} data-tone={tone}>
          {p.body}
        </blockquote>
        <div className="mt-2 flex flex-wrap gap-2">
          <ChannelTag channel={p.channel} />
          <StakesTag stakes={p.stakes} />
        </div>
      </div>
    </figure>
  );
}
