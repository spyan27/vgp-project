/**
 * Step 5 (check response, R-RESP-01) and step 6 (score attempt, R-SCORE-01).
 * Scores come only from the answer key, 0 to 10. No AI call.
 */
import type { Template } from "../content/schema";

export type McResponse = string;
export type OrderResponse = string[];
export type BranchResponse = [string, string];
export type LearnerResponse = McResponse | OrderResponse | BranchResponse;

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

/** R-SCORE-01: score a valid response from the key alone. */
export function scoreResponse(t: Template, r: LearnerResponse): number {
  if (t.format === "mc") return t.options.find((o) => o.id === r)!.pts;
  if (t.format === "order") return scoreOrder(r as string[], t.correct);
  const [a, b] = r as BranchResponse;
  return t.steps[0].options.find((o) => o.id === a)!.pts + t.steps[1].options.find((o) => o.id === b)!.pts;
}

export type Band = "great" | "almost" | "notyet";
/** Feedback colour band (CLAUDE.md §10): 8–10 green, 5–7 amber, 0–4 red. */
export const band = (score: number): Band => (score >= 8 ? "great" : score >= 5 ? "almost" : "notyet");
