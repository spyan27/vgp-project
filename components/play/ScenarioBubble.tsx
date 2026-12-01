/** The scenario as a speech bubble from a simple avatar, with channel and stakes chips (CLAUDE.md §10). */
import { Avatar, Chip } from "@/components/ui";

export function ScenarioBubble(p: { sender: { name: string; role: string }; channel: string; stakes: string; body: string; title?: string }) {
  const tone = p.stakes === "High" ? "high" : p.stakes === "Medium" ? "medium" : "low";
  return (
    <figure className="flex items-start gap-3" aria-label={`Message from ${p.sender.name}`}>
      <Avatar name={p.sender.name === "You" ? "Me" : p.sender.name} />
      <div className="min-w-0 grow">
        <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <strong>{p.sender.name}</strong>
          <span className="text-muted">{p.sender.role}</span>
        </figcaption>
        <blockquote className="relative mt-1 rounded-[16px] rounded-tl-sm border-2 border-b-4 border-line bg-bg px-4 py-3 text-lg leading-snug">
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
