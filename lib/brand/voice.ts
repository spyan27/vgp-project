/**
 * Brand voice: the mascot's short reactions (CLAUDE.md §10, Voice).
 *
 * Where slang goes: only in these one-line reactions, beside a label that
 * already says plainly what happened ("Nice!", "Almost.", "Not quite.").
 * Never in instructions, scenario text, answer options, the key's rationale or
 * the AI explanation: those model the workplace English we're teaching.
 *
 * Rules for every line: at most 6 words, no emoji, never mocks the learner,
 * and a "miss" line always points to the fix. Content is code, not answer-key
 * content, so editing it doesn't bump content/VERSION. Tested in
 * tests/unit/brand-voice.test.ts.
 */
export type Band = "great" | "almost" | "notyet";

export const REACTIONS: Record<Band, readonly string[]> = {
  great: ["That’s fye.", "No notes.", "Understood the assignment.", "Certified team player."],
  almost: ["Lowkey close.", "So close. Small tweak.", "Almost the move."],
  notyet: ["You’re fired. Kidding! Here’s the fix.", "Not the move. Easy fix.", "Plot twist: there’s a better play."],
};

export const XP_LINES: readonly string[] = ["XP secured.", "Bag secured.", "Stacking those W’s.", "Résumé glow-up."];

export const LEVEL_UP_LINES: readonly string[] = ["Promotion energy.", "Main character moment.", "Leveling up, no cap."];

export const WAITING_LINE = "Let it cook.";

/** The Mix tab: starting a round, and coming back to one in progress. */
export const MIX_LINES = { start: "Mix it up. Stay sharp.", resume: "Back for more? Let’s go." } as const;

/** A stable pick, so the same attempt shows the same line on every render. */
export function pick(lines: readonly string[], seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return lines[h % lines.length];
}
