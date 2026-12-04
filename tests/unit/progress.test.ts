import { describe, expect, it } from "vitest";
import { chooseLevel, evaluateMastery, growthVsBaseline, meetsMasteryAverage, requiredTemplates } from "@/lib/engine/progress";

/** Unit attempts across two templates (A, B alternating), so the variety half of R-MAST-01 is met unless a test says otherwise. */
const mixed = (scores: number[], servedTemplates = 2) => ({ scores, templateIds: scores.map((_, i) => (i % 2 ? "B" : "A")), servedTemplates });
import { awardXp, localDate, streak } from "@/lib/engine/xp";

describe("progress engine (steps 8–11)", () => {
  it("TC-MAST-01 R-MAST-01 R-LVL-01: last three at Foundations 8, 9, 7 → average 8.0, Applied unlocked, current level still Foundations", () => {
    const { outcome, next } = evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, mixed([8, 9, 7]));
    expect(outcome).toMatchObject({ status: "unlocked", average: 8, unlockedLevel: 1 });
    expect(next).toEqual({ currentLevel: 0, unlockedLevel: 1, proMastered: false });
  });

  it("R-MAST-01: needs 3 attempts and uses only the last 3", () => {
    expect(meetsMasteryAverage([10, 10])).toBe(false);
    expect(meetsMasteryAverage([2, 8, 8, 8])).toBe(true);
    expect(meetsMasteryAverage([10, 10, 3])).toBe(false);
    expect(evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, mixed([9, 9])).outcome).toMatchObject({ status: "not-yet", reason: "attempts" });
    expect(evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, mixed([10, 10, 3])).outcome).toMatchObject({ status: "not-yet", reason: "average" });
  });

  it("R-MAST-01: mastering Pro marks it; mastering an already-unlocked level unlocks nothing new", () => {
    expect(evaluateMastery({ currentLevel: 2, unlockedLevel: 2, proMastered: false }, 2, mixed([9, 9, 9]))).toMatchObject({ outcome: { status: "pro-mastered", first: true }, next: { proMastered: true } });
    expect(evaluateMastery({ currentLevel: 0, unlockedLevel: 2, proMastered: false }, 0, mixed([9, 9, 9])).outcome.status).toBe("already-unlocked");
  });

  it("R-MAST-01: the last 3 must cover 2 different templates; a re-served template can't carry a unit alone", () => {
    const fresh = { currentLevel: 0, unlockedLevel: 0, proMastered: false };
    // 4, then the same template re-served (R-SEL-02) three times at 10: average 10, but one template.
    const same = evaluateMastery(fresh, 0, { scores: [4, 10, 10, 10], templateIds: ["P2", "P2", "P2", "P2"], servedTemplates: 2 });
    expect(same.outcome).toMatchObject({ status: "not-yet", reason: "variety", distinctTemplates: 1, requiredTemplates: 2, average: 10 });
    expect(same.next.unlockedLevel).toBe(0);
    // One different template in the last 3 is enough.
    const varied = evaluateMastery(fresh, 0, { scores: [10, 9, 8], templateIds: ["P2", "P5", "P2"], servedTemplates: 2 });
    expect(varied.outcome).toMatchObject({ status: "unlocked", unlockedLevel: 1 });
    // Only the last 3 count: an older different template doesn't help.
    const old = evaluateMastery(fresh, 0, { scores: [9, 9, 9, 9], templateIds: ["P5", "P2", "P2", "P2"], servedTemplates: 2 });
    expect(old.outcome).toMatchObject({ status: "not-yet", reason: "variety" });
    // Pro is held to the same rule.
    expect(evaluateMastery({ currentLevel: 2, unlockedLevel: 2, proMastered: false }, 2, { scores: [9, 9, 9], templateIds: ["X3", "X3", "X3"], servedTemplates: 2 }).outcome.status).toBe("not-yet");
  });

  it("R-MAST-01: a unit that serves only one template needs only that one", () => {
    expect(requiredTemplates(1)).toBe(1);
    expect(requiredTemplates(2)).toBe(2);
    expect(requiredTemplates(5)).toBe(2);
    const r = evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, { scores: [8, 8, 8], templateIds: ["C3", "C3", "C3"], servedTemplates: 1 });
    expect(r.outcome).toMatchObject({ status: "unlocked", unlockedLevel: 1 });
  });

  it("R-LVL-01: the learner chooses; locked levels are refused; unlocked levels stay unlocked", () => {
    const s = { currentLevel: 0, unlockedLevel: 1, proMastered: false };
    expect(chooseLevel(s, 2)).toEqual({ ok: false });
    const up = chooseLevel(s, 1);
    expect(up).toEqual({ ok: true, next: { currentLevel: 1, unlockedLevel: 1, proMastered: false } });
    const down = chooseLevel({ ...s, currentLevel: 1 }, 0);
    expect(down.ok && down.next.unlockedLevel).toBe(1);
    // a poor run after unlocking never re-locks
    expect(evaluateMastery({ currentLevel: 1, unlockedLevel: 1, proMastered: false }, 0, mixed([1, 1, 1])).next.unlockedLevel).toBe(1);
  });

  it("TC-XP-01 R-XP-01: daily goal 2; scores 7 then 9 on the same day → +70, then +90 and +50 once; streak 1", () => {
    const first = awardXp({ score: 7, dailyGoal: 2, completedBefore: 0, bonusAlreadyAwarded: false });
    expect(first).toMatchObject({ earned: 70, bonus: 0, completedToday: 1 });
    const second = awardXp({ score: 9, dailyGoal: 2, completedBefore: 1, bonusAlreadyAwarded: false });
    expect(second).toMatchObject({ earned: 90, bonus: 50, completedToday: 2 });
    const third = awardXp({ score: 10, dailyGoal: 2, completedBefore: 2, bonusAlreadyAwarded: true });
    expect(third.bonus).toBe(0);
    expect(streak(["2026-12-01"], "2026-12-01")).toBe(1);
  });

  it("R-XP-01: streak counts consecutive local days; a gap resets it; yesterday still counts until today ends", () => {
    expect(streak(["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01"], "2026-12-01")).toBe(4);
    expect(streak(["2026-11-29", "2026-11-30"], "2026-12-01")).toBe(2);
    expect(streak(["2026-11-27", "2026-11-29", "2026-12-01"], "2026-12-01")).toBe(1);
    expect(streak(["2026-11-28"], "2026-12-01")).toBe(0);
  });

  it("R-XP-01: local day uses the learner's timezone", () => {
    const at = new Date("2026-12-02T03:30:00Z");
    expect(localDate(at, "America/New_York")).toBe("2026-12-01");
    expect(localDate(at, "Asia/Tokyo")).toBe("2026-12-02");
    expect(localDate(at, "Not/AZone")).toBe("2026-12-02");
  });

  it("R-MAST-01: growth vs baseline = last-3 average at the starting level − baseline, after 3 attempts", () => {
    expect(growthVsBaseline(4, [6, 7])).toBeNull();
    expect(growthVsBaseline(4, [6, 7, 8])).toBe(3);
  });
});
