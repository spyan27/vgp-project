/**
 * Brand voice guardrails (CLAUDE.md §10 Voice; lib/brand/voice.ts). The
 * mascot's slang stays short, emoji-free and kind, and never decides
 * anything: the reaction is chosen by score band, which the key sets.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEVEL_UP_LINES, MIX_LINES, REACTIONS, WAITING_LINE, XP_LINES, pick } from "@/lib/brand/voice";

const ALL = [...REACTIONS.great, ...REACTIONS.almost, ...REACTIONS.notyet, ...XP_LINES, ...LEVEL_UP_LINES, WAITING_LINE, ...Object.values(MIX_LINES)];
const EMOJI = /\p{Extended_Pictographic}/u;
// Words that would shame the learner rather than point to the fix.
const SHAMING = /\b(dumb|stupid|bad at|cringe|loser|embarrass|fail(ed|ure)?|terrible|awful|L\b)/i;

describe("Brand voice", () => {
  it("every band has at least two reactions", () => {
    for (const band of ["great", "almost", "notyet"] as const) expect(REACTIONS[band].length).toBeGreaterThanOrEqual(2);
  });

  it("R-EXPL-01 tone: every line is at most 6 words, has no emoji and never shames", () => {
    for (const line of ALL) {
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(6);
      expect(EMOJI.test(line), line).toBe(false);
      expect(SHAMING.test(line), line).toBe(false);
    }
  });

  it("a miss line always points to the fix or a better play", () => {
    for (const line of REACTIONS.notyet) expect(line, line).toMatch(/fix|better/i);
  });

  it("the 'You're fired' joke is always walked back in the same line", () => {
    for (const line of ALL.filter((l) => /fired/i.test(l))) expect(line).toMatch(/kidding/i);
  });

  it("pick is stable for the same seed and stays in range", () => {
    expect(pick(REACTIONS.great, "attempt-1")).toBe(pick(REACTIONS.great, "attempt-1"));
    const seen = new Set(Array.from({ length: 50 }, (_, i) => pick(REACTIONS.great, `a${i}`)));
    for (const s of seen) expect(REACTIONS.great).toContain(s);
    expect(seen.size).toBeGreaterThan(1);
  });

  it("R-GEN-01 R-PRIV-01: voice lines never reach the model prompts", () => {
    for (const f of ["prompts/write-scenario.md", "prompts/explain-score.md", "prompts/play-challenge.md"]) {
      const text = readFileSync(f, "utf8");
      for (const line of ALL) expect(text.includes(line), `${f} contains "${line}"`).toBe(false);
    }
  });
});
