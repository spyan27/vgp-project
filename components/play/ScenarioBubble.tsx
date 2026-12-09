"use client";

/**
 * The scenario as a message from the sender, with channel and stakes tags
 * (CLAUDE.md §10). The message is filled with its channel's color and the tags
 * are color-coded (lib/brand/tags.ts). Each channel has its own look, in our
 * own design: an email card with From, To and Subject; a chat or text message
 * with a timestamp; a line said in a meeting or on a call; a calendar invite;
 * a note. Nothing in a look hints at the answer (no thread or reply buttons).
 * Cast members appear as their hand-drawn sprite; a note to self shows the
 * learner's own avatar. Anyone else falls back to initials.
 */
import { useLearnerLook } from "@/components/sprites/LookContext";
import { Portrait } from "@/components/sprites/Sprite";
import { Avatar, ChannelTag, StakesTag } from "@/components/ui";
import { channelLook, channelTone, type ChannelLook } from "@/lib/brand/tags";
import { castFor } from "@/lib/sprites/cast";

export function SenderPortrait({ name, size = 52 }: { name: string; size?: number }) {
  const me = useLearnerLook();
  const cast = castFor(name);
  if (name === "You") return <Portrait look={me.look} size={size} bg="var(--selected)" />;
  if (cast) return <Portrait look={cast.look} size={size} />;
  return <Avatar name={name} size={size} />;
}

const LOOK_LABEL: Partial<Record<ChannelLook, string>> = {
  meeting: "Said in the meeting",
  video: "Said on the call",
  calendar: "Calendar invite",
  notes: "Note to self",
  planner: "Your planner",
};

export function ScenarioBubble(p: { sender: { name: string; role: string }; channel: string; stakes: string; body: string; subject?: string; title?: string }) {
  const tone = channelTone(p.channel);
  const look = channelLook(p.channel);
  const timed = look === "chat" || look === "text";
  return (
    <figure className="flex items-start gap-3" aria-label={`Message from ${p.sender.name}`}>
      <SenderPortrait name={p.sender.name} />
      <div className="min-w-0 grow">
        {/* An email card names its sender in its own From line, so it skips this one. */}
        {look !== "email" && (
          <figcaption className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <strong>{p.sender.name}</strong>
            <span className="text-muted">{p.sender.role}</span>
            {timed && <span className="text-muted">· just now</span>}
          </figcaption>
        )}
        {/* Shape per look (app/globals.css): a speech corner for chat and spoken lines, a phone corner for texts, a card for the rest. */}
        <div className={`msg-bubble tone-${tone} relative border-2 border-b-4 px-4 py-3.5 text-ink`} data-tone={tone} data-look={look}>
          {look === "email" && (
            <dl className="msg-head mb-2.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 border-b-2 pb-2.5 text-sm">
              <dt className="font-extrabold">From</dt>
              <dd className="min-w-0">
                <strong>{p.sender.name}</strong>
                {p.sender.role ? `, ${p.sender.role}` : ""}
              </dd>
              <dt className="font-extrabold">To</dt>
              <dd>You</dd>
              {p.subject && (
                <>
                  <dt className="font-extrabold">Subject</dt>
                  <dd className="min-w-0 font-bold">{p.subject}</dd>
                </>
              )}
            </dl>
          )}
          {LOOK_LABEL[look] && <p className="mb-1 text-xs font-extrabold tracking-wide uppercase">{LOOK_LABEL[look]}</p>}
          <blockquote className="text-xl leading-relaxed">{p.body}</blockquote>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <ChannelTag channel={p.channel} />
          <StakesTag stakes={p.stakes} />
        </div>
      </div>
    </figure>
  );
}
