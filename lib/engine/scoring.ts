/**
 * Step 5 (check response, R-RESP-01) and step 6 (score attempt, R-SCORE-01).
 * Scores come only from the answer key, 0 to 10. No AI call.
 */
import { BUILD_BEST_PTS, type BuildTemplate, type Template } from "../content/schema";
import { WRONG_MAX } from "../types";

export type McResponse = string;
export type OrderResponse = string[];
export type BranchResponse = [string, string];
/** Build a reply: one tile id per part, in the parts' order. */
export type BuildResponse = string[];
export type LearnerResponse = McResponse | OrderResponse | BranchResponse | BuildResponse;

/**
 * R-RESP-01: returns the cleaned response, or null if it is blank, incomplete
 * or malformed (then it is not scored and no attempt is created).
 */
export function parseResponse(t: Template, raw: unknown): LearnerResponse | null {
  if (t.format === "mc") {
    return typeof raw === "string" && t.options.some((o) => o.id === raw) ? raw : null;
  }
  if (t.format === "order") {
    if (!Array.isArray(raw) || raw.length !== t.items.length) return null;
    const ids = t.items.map((i) => i.id);
    if (!raw.every((x) => typeof x === "string" && ids.includes(x)) || new Set(raw).size !== ids.length) return null;
    return raw as string[];
  }
  if (t.format === "build") {
    // An unfilled part counts as blank; each tile can fill one part only.
    if (!Array.isArray(raw) || raw.length !== t.blanks.length) return null;
    const ids = t.tiles.map((x) => x.id);
    if (!raw.every((x) => typeof x === "string" && ids.includes(x)) || new Set(raw).size !== raw.length) return null;
    return raw as string[];
  }
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const ok = raw.every((x, i) => typeof x === "string" && t.steps[i].options.some((o) => o.id === x));
  return ok ? [raw[0], raw[1]] : null;
}

/** Put in order: round(10 × pairs in the correct relative order ÷ total pairs). */
export function scoreOrder(order: string[], correct: string[]): number {
  const pos = new Map(correct.map((id, i) => [id, i]));
  let pairs = 0;
  let good = 0;
  for (let i = 0; i < order.length; i++)
    for (let j = i + 1; j < order.length; j++) {
      pairs++;
      if (pos.get(order[i])! < pos.get(order[j])!) good++;
    }
  return pairs ? Math.round((10 * good) / pairs) : 0;
}

/** Build a reply: round(10 × points earned ÷ maximum). A tile earns its points for the part it's in (0 if not listed). */
export function scoreBuild(fill: string[], t: BuildTemplate): number {
  const earned = t.blanks.reduce((n, b, i) => n + (b.pts[fill[i]] ?? 0), 0);
  return Math.round((10 * earned) / (BUILD_BEST_PTS * t.blanks.length));
}

/**
 * R-SCORE-01: a response that isn't the keyed answer scores at most 7, so a
 * score of 8 or more always means the keyed answer (and the green sheet, XP
 * and mastery all agree on what "right" is).
 */
export { WRONG_MAX };

/** True when the response is the keyed answer: the best option, the exact order, the best option at both steps, or the best tile in every part. */
export function isKeyed(t: Template, r: LearnerResponse): boolean {
  if (t.format === "mc") return r === t.best;
  if (t.format === "order") return (r as string[]).every((id, i) => id === t.correct[i]);
  if (t.format === "build") return t.blanks.every((b, i) => (r as string[])[i] === b.best);
  const [a, b] = r as BranchResponse;
  return a === t.steps[0].best && b === t.steps[1].best;
}

/** The key's partial credit before the cap: option points, ordered pairs, the two steps' points, or each part's tile points. */
export function rawScore(t: Template, r: LearnerResponse): number {
  if (t.format === "mc") return t.options.find((o) => o.id === r)!.pts;
  if (t.format === "order") return scoreOrder(r as string[], t.correct);
  if (t.format === "build") return scoreBuild(r as string[], t);
  const [a, b] = r as BranchResponse;
  return t.steps[0].options.find((o) => o.id === a)!.pts + t.steps[1].options.find((o) => o.id === b)!.pts;
}

/** R-SCORE-01: score a valid response from the key alone, 0 to 10; anything but the keyed answer stops at WRONG_MAX. */
export function scoreResponse(t: Template, r: LearnerResponse): number {
  const raw = rawScore(t, r);
  return isKeyed(t, r) ? raw : Math.min(raw, WRONG_MAX);
}

export type Band = "great" | "almost" | "notyet";
/**
 * Feedback band (CLAUDE.md §10): 8–10 correct colors, 5–7 a plain "Almost." sheet, 0–4 incorrect colors.
 * Because of WRONG_MAX, only the keyed answer reaches "great".
 */
export const band = (score: number): Band => (score >= 8 ? "great" : score >= 5 ? "almost" : "notyet");
