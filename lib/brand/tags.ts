/**
 * Color coding for scenario messages and their tags (CLAUDE.md §10, §14).
 *
 * - Channel: each family of channel has its own hue. The message bubble is
 *   filled with it and the channel chip carries it, so Teams, Slack, Email,
 *   text messages, meetings and notes look different at a glance. Each channel
 *   also has its own look (`channelLook`): an email card, a chat message, a
 *   text message, a meeting or call line, a calendar invite, a note.
 * - Stakes: low is slate, medium amber, high a solid plum, plus the 1-to-3 bar
 *   meter, so the level never depends on color alone (WCAG 1.4.1).
 *
 * None of these hues is the correct green (#236448) or the incorrect red
 * (#A13746), so a tag never looks like answer feedback before Check. The
 * colors themselves live in app/globals.css (`.tone-*`), where a test checks
 * their contrast. Pure, so it runs anywhere.
 */

export type ChannelTone = "teams" | "slack" | "email" | "text" | "meeting" | "notes";
export type StakesTone = "low" | "medium" | "high";

/** Every channel the content uses today, by family. Unknown channels read as notes (neutral). */
const CHANNEL_TONES: Record<string, ChannelTone> = {
  Teams: "teams",
  Slack: "slack",
  Email: "email",
  "Text message": "text",
  Meeting: "meeting",
  "Video call": "meeting",
  Calendar: "meeting",
  "Your notes": "notes",
  Planner: "notes",
};

export function channelTone(channel: string): ChannelTone {
  return CHANNEL_TONES[channel] ?? "notes";
}

export function stakesTone(stakes: string): StakesTone {
  return stakes === "High" ? "high" : stakes === "Medium" ? "medium" : "low";
}

/** Bars in the stakes meter: 1, 2 or 3. */
export const STAKES_BARS: Record<StakesTone, number> = { low: 1, medium: 2, high: 3 };

export const KNOWN_CHANNELS = Object.keys(CHANNEL_TONES);
export const CHANNEL_TONE_LIST: readonly ChannelTone[] = ["teams", "slack", "email", "text", "meeting", "notes"];

/**
 * How a channel's message is drawn (CLAUDE.md §10, Module 20). Our own design:
 * no real logos or copied interfaces.
 */
export type ChannelLook = "email" | "chat" | "text" | "meeting" | "video" | "calendar" | "notes" | "planner";
const CHANNEL_LOOKS: Record<string, ChannelLook> = {
  Teams: "chat",
  Slack: "chat",
  Email: "email",
  "Text message": "text",
  Meeting: "meeting",
  "Video call": "video",
  Calendar: "calendar",
  "Your notes": "notes",
  Planner: "planner",
};
export function channelLook(channel: string): ChannelLook {
  return CHANNEL_LOOKS[channel] ?? "notes";
}
export const STAKES_TONE_LIST: readonly StakesTone[] = ["low", "medium", "high"];
