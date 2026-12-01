import { describe, expect, it } from "vitest";
import { chooseLevel, evaluateMastery, growthVsBaseline, isMastered } from "@/lib/engine/progress";
import { awardXp, localDate, streak } from "@/lib/engine/xp";

describe("progress engine (steps 8–11)", () => {
  it("TC-MAST-01 R-MAST-01 R-LVL-01: last three at Foundations 8, 9, 7 → average 8.0, Applied unlocked, current level still Foundations", () => {
    const { outcome, next } = evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, [8, 9, 7]);
    expect(outcome).toMatchObject({ status: "unlocked", average: 8, unlockedLevel: 1 });
    expect(next).toEqual({ currentLevel: 0, unlockedLevel: 1, proMastered: false });
  });

  it("R-MAST-01: needs 3 attempts and uses only the last 3", () => {
    expect(isMastered([10, 10])).toBe(false);
    expect(isMastered([2, 8, 8, 8])).toBe(true);
    expect(isMastered([10, 10, 3])).toBe(false);
    expect(evaluateMastery({ currentLevel: 0, unlockedLevel: 0, proMastered: false }, 0, [9, 9]).outcome.status).toBe("not-yet");
  });

  it("R-MAST-01: mastering Pro marks it; mastering an already-unlocked level unlocks nothing new", () => {
    expect(evaluateMastery({ currentLevel: 2, unlockedLevel: 2, proMastered: false }, 2, [9, 9, 9])).toMatchObject({ outcome: { status: "pro-mastered", first: true }, next: { proMastered: true } });
    expect(evaluateMastery({ currentLevel: 0, unlockedLevel: 2, proMastered: false }, 0, [9, 9, 9]).outcome.status).toBe("already-unlocked");
  });

  it("R-LVL-01: the learner chooses; locked levels are refused; unlocked levels stay unlocked", () => {
    const s = { currentLevel: 0, unlockedLevel: 1, proMastered: false };
    expect(chooseLevel(s, 2)).toEqual({ ok: false });
    const up = chooseLevel(s, 1);
    expect(up).toEqual({ ok: true, next: { currentLevel: 1, unlockedLevel: 1, proMastered: false } });
    const down = chooseLevel({ ...s, currentLevel: 1 }, 0);
    expect(down.ok && down.next.unlockedLevel).toBe(1);
    // a poor run after unlocking never re-locks
    expect(evaluateMastery({ currentLevel: 1, unlockedLevel: 1, proMastered: false }, 0, [1, 1, 1]).next.unlockedLevel).toBe(1);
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
