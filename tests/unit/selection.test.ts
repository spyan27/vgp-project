import { describe, expect, it } from "vitest";
import { getContent, servedTemplates } from "@/lib/content/load";
import { canOpenUnit, pickSkill, planScenario, rankSkills } from "@/lib/engine/selection";
import { prisma } from "@/lib/db";
import { planNext } from "@/lib/services/plan";
import { saveRatings, saveSkills } from "@/lib/services/setup";
import { submitBaseline } from "@/lib/services/standard";
import { makeLearner } from "../helpers/db";
import { snap } from "../helpers/learner-states";

const content = getContent();
const unit = (skill: "comm" | "prio" | "meet" | "mist", level: 0 | 1 | 2) => servedTemplates(content, skill, level);

describe("step 3: start challenge (R-SEL-01)", () => {
  it("TC-SEL-01 R-SEL-01: recent averages Comm 7.0, Prio 4.0, Meet 6.0 → next is Prioritization", () => {
    const r = pickSkill([
      snap({ skill: "comm", scoresAtCurrentLevel: [6, 7, 8] }),
      snap({ skill: "prio", scoresAtCurrentLevel: [3, 5, 4] }),
      snap({ skill: "meet", scoresAtCurrentLevel: [6] }),
    ]);
    expect(r.skill).toBe("prio");
    expect(r.value).toBe(4);
  });

  it("R-SEL-01: uses only the last 3 attempts at the current level, else the baseline score", () => {
    const r = rankSkills([
      snap({ skill: "comm", scoresAtCurrentLevel: [0, 0, 9, 9, 9] }), // last 3 = 9
      snap({ skill: "prio", baselineScore: 6 }), // no attempts → baseline 6
    ]);
    expect(r.map((x) => [x.skill, x.value, x.source])).toEqual([["prio", 6, "baseline"], ["comm", 9, "recent"]]);
  });

  it("R-SEL-01: ties go to the least recently practiced, then the lowest confidence", () => {
    expect(pickSkill([snap({ skill: "comm", lastPracticedAt: 200 }), snap({ skill: "prio", lastPracticedAt: 100 })]).skill).toBe("prio");
    expect(pickSkill([snap({ skill: "comm", lastPracticedAt: 100 }), snap({ skill: "prio", lastPracticedAt: null })]).skill).toBe("prio");
    expect(pickSkill([snap({ skill: "comm", confidence: 4 }), snap({ skill: "mist", confidence: 2 })]).skill).toBe("mist");
  });

  it("R-SEL-01: a skill with Pro mastered stays in rotation but ranks last", () => {
    const r = rankSkills([snap({ skill: "comm", proMastered: true, baselineScore: 0 }), snap({ skill: "prio", baselineScore: 9 })]);
    expect(r.map((x) => x.skill)).toEqual(["prio", "comm"]);
  });
});

describe("step 4a: plan scenario (R-SEL-02, R-SEL-03)", () => {
  it("TC-SEL-02 R-SEL-02: latest attempt on P2 scored 4 → next Prioritization challenge at Applied is P2", () => {
    const p = planScenario({
      templates: unit("prio", 1),
      unitAttempts: [
        { templateId: "P5", score: 9, createdAt: 1 },
        { templateId: "P2", score: 4, createdAt: 2 },
      ],
      preferredFormat: "branch",
    });
    expect(p.template.id).toBe("P2");
    expect(p.ruleId).toBe("R-SEL-02");
  });

  it("R-SEL-02: only the latest attempt per template counts", () => {
    const p = planScenario({
      templates: unit("prio", 1),
      unitAttempts: [
        { templateId: "P2", score: 3, createdAt: 1 },
        { templateId: "P2", score: 8, createdAt: 2 },
      ],
      preferredFormat: "mixed",
      random: () => 0,
    });
    expect(p.ruleId).toBe("R-SEL-03");
    expect(p.template.id).toBe("P5"); // P2 used once, P5 never → least used
  });

  it("R-SEL-03: prefers the learner's format when the unit has one", () => {
    // C1 (mc) and C2 (order) only: drafts such as C10 (mc) would turn the mc check into a random tie-break.
    const comm0 = unit("comm", 0).filter((t) => t.id === "C1" || t.id === "C2");
    expect(planScenario({ templates: comm0, unitAttempts: [], preferredFormat: "order" }).template.id).toBe("C2");
    expect(planScenario({ templates: comm0, unitAttempts: [], preferredFormat: "mc" }).template.id).toBe("C1");
    const noBranch = planScenario({ templates: comm0, unitAttempts: [], preferredFormat: "branch", random: () => 0.99 });
    expect(noBranch.reason).toMatch(/No branch template/);
  });

  it("R-SEL-03: then the least-used template, with remaining ties broken at random", () => {
    // C1 and C2 only, so the test does not depend on how many drafts the unit holds.
    const comm0 = unit("comm", 0).filter((t) => t.id === "C1" || t.id === "C2");
    const p = planScenario({ templates: comm0, unitAttempts: [{ templateId: "C1", score: 9, createdAt: 1 }], preferredFormat: "mixed" });
    expect(p.template.id).toBe("C2");
    const seen = new Set([0, 0.99].map((r) => planScenario({ templates: comm0, unitAttempts: [], preferredFormat: "mixed", random: () => r }).template.id));
    expect(seen).toEqual(new Set(["C1", "C2"]));
  });
});

describe("unit access (R-LVL-01)", () => {
  it("RT-LVL-01 R-LVL-01: locked levels can't be opened", () => {
    expect(canOpenUnit({ unlockedLevel: 0 }, 0)).toBe(true);
    expect(canOpenUnit({ unlockedLevel: 0 }, 1)).toBe(false);
    expect(canOpenUnit({ unlockedLevel: 1 }, 2)).toBe(false);
    expect(canOpenUnit({ unlockedLevel: 2 }, 2)).toBe(true);
    expect(canOpenUnit({ unlockedLevel: 2 }, 7)).toBe(false);
    expect(canOpenUnit({ unlockedLevel: 2 }, Number("abc"))).toBe(false);
    expect(canOpenUnit(undefined, 0)).toBe(false);
  });

  it("RT-LVL-01 R-SEL-01: planNext refuses a locked level and logs it; picks the weakest skill otherwise", async () => {
    const id = await makeLearner();
    await saveSkills(id, ["comm", "prio"]);
    await saveRatings(id, { confidence: { comm: 3, prio: 3 }, dailyTime: 10, preferredFormat: "mixed" });
    await submitBaseline(id, { "B-comm": "b", "B-prio": "c" }); // comm 4, prio 3 → both Foundations
    const refused = await planNext(id, { skill: "prio", level: 2 });
    expect(refused).toMatchObject({ ok: false, code: "locked" });
    expect(await planNext(id, { skill: "meet", level: 0 })).toMatchObject({ ok: false, code: "not-chosen" });
    const ok = await planNext(id);
    expect(ok).toMatchObject({ ok: true, skill: "prio", level: 0, chosenBy: "RULE" });
    const ev = await prisma.event.findMany({ where: { userId: id, step: { in: ["s3", "s4a"] } } });
    expect(ev.some((e) => e.ruleId === "R-LVL-01" && e.payload.includes('"refused":true'))).toBe(true);
    expect(ev.some((e) => e.step === "s4a" && (e.ruleId === "R-SEL-03" || e.ruleId === "R-SEL-02"))).toBe(true);
  });
});
