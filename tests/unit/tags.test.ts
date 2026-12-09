/**
 * Color-coded scenario messages and tags (lib/brand/tags.ts, components/ui.tsx,
 * components/play/ScenarioBubble.tsx, app/globals.css; CLAUDE.md §14).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScenarioBubble } from "@/components/play/ScenarioBubble";
import { ChannelTag, StakesTag } from "@/components/ui";
import { CHANNEL_TONE_LIST, channelTone, KNOWN_CHANNELS, STAKES_BARS, STAKES_TONE_LIST, stakesTone } from "@/lib/brand/tags";
import { CONTENT_DIR, loadContentFrom } from "@/lib/content/load";

const content = loadContentFrom(CONTENT_DIR);
const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

function tone(selector: string) {
  const m = new RegExp(`\\.${selector} \\{ --tone-soft: (#[0-9a-f]{6}); --tone-ink: (#[0-9a-f]{6}); --tone-edge: (#[0-9a-f]{6}); \\}`).exec(css);
  if (!m) throw new Error(`no tone rule for .${selector}`);
  return { soft: m[1], ink: m[2], edge: m[3] };
}
function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
function hue(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
const PAGE = "#f5f7fa";
const INK = "#18283f";
const FEEDBACK = ["#e5f4ea", "#236448", "#fcebed", "#a13746"];
const ALL = [...CHANNEL_TONE_LIST.map((t) => [`tone-${t}`, tone(`tone-${t}`)] as const), ...STAKES_TONE_LIST.map((t) => [`stakes-${t}`, tone(`stakes-${t}`)] as const)];

describe("channel and stakes color coding", () => {
  it("every channel and stakes value in the content has its own color family", () => {
    const items = [...content.templates, ...content.baseline, ...content.assessment];
    for (const it of items) {
      expect(KNOWN_CHANNELS, `${it.id}: ${it.channel}`).toContain(it.channel);
      expect(["Low", "Medium", "High"], `${it.id}: ${it.stakes}`).toContain(it.stakes);
    }
  });

  it("channels map to families: Teams, Email, meetings (meeting, video call, calendar), notes; anything new reads as notes", () => {
    expect(channelTone("Teams")).toBe("teams");
    expect(channelTone("Email")).toBe("email");
    for (const c of ["Meeting", "Video call", "Calendar"]) expect(channelTone(c)).toBe("meeting");
    for (const c of ["Your notes", "Planner", "Carrier pigeon"]) expect(channelTone(c)).toBe("notes");
    expect(stakesTone("High")).toBe("high");
    expect(stakesTone("Medium")).toBe("medium");
    expect(stakesTone("Low")).toBe("low");
    expect(STAKES_BARS).toEqual({ low: 1, medium: 2, high: 3 });
  });

  it("R-A11Y-01: every tag's text meets AA on its fill, and every tag's shape shows against the page", () => {
    for (const [name, t] of ALL) {
      expect(contrast(t.ink, t.soft), `${name} text`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.edge, PAGE), `${name} border on page`).toBeGreaterThanOrEqual(3);
      // A pale fill needs its border to mark the edge; a dark fill (high stakes) marks it by itself.
      if (contrast(t.soft, PAGE) < 3) expect(contrast(t.edge, t.soft), `${name} border on fill`).toBeGreaterThanOrEqual(3);
    }
  });

  it("R-A11Y-01: message text (ink) meets AA on every channel's bubble fill", () => {
    for (const t of CHANNEL_TONE_LIST) expect(contrast(INK, tone(`tone-${t}`).soft), t).toBeGreaterThanOrEqual(4.5);
  });

  it("the four channel families and three stakes levels are each a different color", () => {
    expect(new Set(CHANNEL_TONE_LIST.map((t) => tone(`tone-${t}`).soft)).size).toBe(4);
    expect(new Set(STAKES_TONE_LIST.map((t) => tone(`stakes-${t}`).soft)).size).toBe(3);
  });

  it("no tag borrows the feedback colors: none is the correct green or incorrect red, or near their hues", () => {
    for (const [name, t] of ALL) {
      for (const c of [t.soft, t.ink, t.edge]) {
        expect(FEEDBACK, `${name}: ${c}`).not.toContain(c);
        const h = hue(c);
        if (h === null || c === "#ffffff") continue;
        // Green (feedback "correct") and red (feedback "incorrect") hue bands are off limits.
        expect(h >= 90 && h <= 165, `${name}: ${c} is green (hue ${h.toFixed(0)})`).toBe(false);
        expect(h >= 345 || h <= 15, `${name}: ${c} is red (hue ${h.toFixed(0)})`).toBe(false);
      }
    }
  });
});

describe("tags and bubble render", () => {
  it("the channel tag shows its name and icon in its family's color", () => {
    const html = renderToStaticMarkup(createElement(ChannelTag, { channel: "Email" }));
    expect(html).toContain("tone-email");
    expect(html).toContain(">Email<");
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it("R-A11Y-01: the stakes tag says the level in words and shows the matching number of bars", () => {
    for (const [stakes, on] of [["Low", 1], ["Medium", 2], ["High", 3]] as const) {
      const html = renderToStaticMarkup(createElement(StakesTag, { stakes }));
      expect(html).toContain(`stakes-${stakes.toLowerCase()}`);
      expect(html).toContain(`Stakes: ${stakes.toLowerCase()}`);
      expect(html.match(/stakes-bar-on/g)?.length).toBe(on);
      expect(html.match(/stakes-bar-off/g)?.length ?? 0).toBe(3 - on);
    }
  });

  it("the message bubble is filled with its channel's color, with larger text", () => {
    for (const [channel, t] of [["Teams", "teams"], ["Email", "email"], ["Video call", "meeting"], ["Your notes", "notes"]] as const) {
      const html = renderToStaticMarkup(createElement(ScenarioBubble, { sender: { name: "Priya Nair", role: "Manager" }, channel, stakes: "High", body: "Can you send the deck by 3?" }));
      expect(html).toMatch(new RegExp(`<blockquote class="msg-bubble tone-${t} [^"]*text-xl`));
      expect(html).toContain(`tone-${t}`);
      expect(html).toContain("stakes-high");
      expect(html).toContain("Can you send the deck by 3?");
    }
  });
});
