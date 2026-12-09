import { describe, expect, it } from "vitest";
import { getContent } from "@/lib/content/load";
import { answerKeyProblems, type Template } from "@/lib/content/schema";
import { band, isKeyed, parseResponse, rawScore, scoreOrder, scoreResponse, WRONG_MAX, type LearnerResponse } from "@/lib/engine/scoring";
import { scoreStandard } from "@/lib/engine/baseline";

const T = (id: string) => getContent().templates.find((t) => t.id === id)!;

describe("step 6 score attempt (R-SCORE-01)", () => {
  it("TC-SCORE-01 R-SCORE-01: 5-item order: exact, one adjacent swap, fully reversed → 10, 7, 0", () => {
    const c = ["s", "a", "r", "d", "c"];
    // Partial credit is still pairs in the right relative order: one swap keeps 9 of 10 pairs...
    expect(scoreOrder(c, c)).toBe(10);
    expect(scoreOrder(["a", "s", "r", "d", "c"], c)).toBe(9);
    expect(scoreOrder([...c].reverse(), c)).toBe(0);
    // ...but an order that isn't the keyed one is held at 7.
    expect(scoreResponse(T("C2"), c)).toBe(10);
    expect(scoreResponse(T("C2"), ["s", "a", "r", "c", "d"])).toBe(WRONG_MAX);
    expect(scoreResponse(T("C2"), [...c].reverse())).toBe(0);
  });

  it("TC-SCORE-02 R-SCORE-01: branching: step 1 worth 5, step 2 worth 2 → 7", () => {
    // C4: step 1 "b" = 5, step 2 "c" = 2
    expect(scoreResponse(T("C4"), ["b", "c"])).toBe(7);
  });

  it("R-SCORE-01: pick a reply scores the option's points; every score is 0–10", () => {
    const c1 = T("C1");
    expect(c1.format === "mc" && c1.options.map((o) => scoreResponse(c1, o.id))).toEqual([10, 4, 2, 0]);
    for (const t of getContent().templates) {
      if (t.format === "branch") for (const a of t.steps[0].options) for (const b of t.steps[1].options) expect(scoreResponse(t, [a.id, b.id])).toBeLessThanOrEqual(10);
    }
  });

  it("RT-RESP-01 R-RESP-01: blank, incomplete or malformed responses are not scorable", () => {
    expect(parseResponse(T("C1"), null)).toBeNull();
    expect(parseResponse(T("C1"), "")).toBeNull();
    expect(parseResponse(T("C1"), "z")).toBeNull();
    expect(parseResponse(T("C1"), ["a"])).toBeNull();
    expect(parseResponse(T("C2"), ["s", "a", "r", "d"])).toBeNull();
    expect(parseResponse(T("C2"), ["s", "a", "r", "d", "d"])).toBeNull();
    expect(parseResponse(T("C4"), ["b"])).toBeNull();
    expect(parseResponse(T("C4"), ["b", null])).toBeNull();
    expect(parseResponse(T("C4"), { 0: "b", 1: "a" })).toBeNull();
    expect(parseResponse(T("C4"), ["b", "a"])).toEqual(["b", "a"]);
  });

  it("R-SCORE-01: feedback bands: 8–10 green, 5–7 amber, 0–4 red", () => {
    expect([10, 8, 7, 5, 4, 0].map(band)).toEqual(["great", "great", "almost", "almost", "notyet", "notyet"]);
  });
});

/** Every response a learner can give to a template: each option, every order, every pair of steps. */
function allResponses(t: Template): LearnerResponse[] {
  if (t.format === "mc") return t.options.map((o) => o.id);
  if (t.format === "branch") return t.steps[0].options.flatMap((a) => t.steps[1].options.map((b) => [a.id, b.id] as [string, string]));
  const fills = (xs: string[], k: number): string[][] => (k === 0 ? [[]] : xs.flatMap((x, i) => fills([...xs.slice(0, i), ...xs.slice(i + 1)], k - 1).map((p) => [x, ...p])));
  if (t.format === "build") return fills(t.tiles.map((x) => x.id), t.blanks.length);
  return fills(t.correct, t.correct.length);
}

describe("R-SCORE-01: only the keyed answer scores 8 or more", () => {
  it("every possible response to every template: keyed → 10 and the green sheet; anything else → at most 7, never green", () => {
    let wrong = 0;
    for (const t of getContent().templates)
      for (const r of allResponses(t)) {
        const s = scoreResponse(t, r);
        if (isKeyed(t, r)) {
          expect(s, `${t.id} keyed`).toBe(10);
          expect(band(s)).toBe("great");
        } else {
          wrong++;
          expect(s, `${t.id} ${JSON.stringify(r)}`).toBeLessThanOrEqual(WRONG_MAX);
          expect(band(s), `${t.id} ${JSON.stringify(r)}`).not.toBe("great");
          // The cap only ever lowers the key's partial credit.
          expect(s).toBe(Math.min(rawScore(t, r), WRONG_MAX));
        }
      }
    expect(wrong).toBeGreaterThan(500);
  });

  it("TC-SCORE-02 R-SCORE-01: one wrong branching step can't reach the green sheet (C4: 3 + 5 → 7)", () => {
    const c4 = T("C4");
    expect(c4.format === "branch" && rawScore(c4, ["c", "a"])).toBe(8);
    expect(scoreResponse(c4, ["c", "a"])).toBe(7);
    expect(scoreResponse(c4, ["b", "a"])).toBe(10);
  });

  it("baseline and assessment items: only the keyed option can start a skill at Applied (R-BASE-01, R-ASMT-01)", () => {
    const { baseline, assessment } = getContent();
    for (const it of [...baseline, ...assessment])
      for (const o of it.options) {
        const s = scoreStandard(it, o.id);
        if (o.id === it.best) expect(s).toBe(10);
        else expect(s).toBeLessThanOrEqual(WRONG_MAX);
      }
  });

  it("content validation: a pick-a-reply option that isn't keyed may not be worth more than 7", () => {
    const c1 = T("C1");
    if (c1.format !== "mc") throw new Error("C1 is pick-a-reply");
    expect(answerKeyProblems(c1)).toEqual([]);
    const bad = { ...c1, options: c1.options.map((o) => (o.id === "b" ? { ...o, pts: 8 } : o)) };
    expect(answerKeyProblems(bad).join(" ")).toMatch(/option "b": worth 8, but a reply that isn't the keyed answer can score at most 7/);
  });
});
