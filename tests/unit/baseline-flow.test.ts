import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { saveRatings, saveSkills } from "@/lib/services/setup";
import { itemsFor, submitBaseline, toStandardView } from "@/lib/services/standard";
import { makeLearner } from "../helpers/db";

async function readyForBaseline(skills: string[], conf: Record<string, number>, team = "Finance") {
  const id = await makeLearner({ teamType: team });
  await saveSkills(id, skills);
  await saveRatings(id, { confidence: conf, dailyTime: 10, preferredFormat: "mixed" });
  return id;
}

describe("baseline test (Module 3)", () => {
  it("R-BASE-01: every learner gets the same standard items, whatever their team", () => {
    const a = itemsFor("baseline", ["mist", "comm"]).map((i) => i.id);
    const b = itemsFor("baseline", ["comm", "mist"]).map((i) => i.id);
    expect(a).toEqual(["B-comm", "B-mist"]);
    expect(b).toEqual(a);
    expect(itemsFor("baseline", ["comm", "prio", "meet", "mist"])).toHaveLength(4);
  });

  it("R-BASE-01: no feedback before the end; the browser never receives points or the key", () => {
    const view = toStandardView(itemsFor("baseline", ["comm"])[0]);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/"pts"|"best"|"why"/);
  });

  it("R-BASE-01: 8+ starts at Applied, otherwise Foundations; confidence gap saved", async () => {
    const id = await readyForBaseline(["comm", "prio", "meet"], { comm: 2, prio: 5, meet: 3 });
    const r = await submitBaseline(id, { "B-comm": "a", "B-prio": "c", "B-meet": "b" });
    expect(r.ok).toBe(true);
    const states = Object.fromEntries((await prisma.skillState.findMany({ where: { userId: id } })).map((s) => [s.skill, s]));
    expect(states.comm).toMatchObject({ baselineScore: 10, startLevel: 1, currentLevel: 1, unlockedLevel: 1, confidenceGap: -6 });
    expect(states.prio).toMatchObject({ baselineScore: 3, startLevel: 0, currentLevel: 0, confidenceGap: 7 });
    expect(states.meet).toMatchObject({ baselineScore: 6, startLevel: 0, confidenceGap: 0 });
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).setupStage).toBe("done");
    expect(await prisma.attempt.count({ where: { userId: id, kind: "baseline" } })).toBe(3);
    const events = await prisma.event.findMany({ where: { userId: id, step: "s2b" } });
    expect(events.every((e) => e.ruleId === "R-BASE-01")).toBe(true);
  });

  it("R-RESP-01: a blank or invalid baseline answer is not scored and saves nothing", async () => {
    const id = await readyForBaseline(["comm", "prio"], { comm: 3, prio: 3 });
    expect((await submitBaseline(id, { "B-comm": "a" })).ok).toBe(false);
    expect((await submitBaseline(id, { "B-comm": "a", "B-prio": "z" })).ok).toBe(false);
    expect((await submitBaseline(id, { "B-comm": "a", "B-prio": "" })).ok).toBe(false);
    expect(await prisma.attempt.count({ where: { userId: id } })).toBe(0);
  });

  it("R-BASE-01: the baseline can only be taken once", async () => {
    const id = await readyForBaseline(["comm"], { comm: 3 });
    expect((await submitBaseline(id, { "B-comm": "b" })).ok).toBe(true);
    expect((await submitBaseline(id, { "B-comm": "a" })).ok).toBe(false);
    expect((await prisma.skillState.findFirstOrThrow({ where: { userId: id } })).baselineScore).toBe(4);
  });
});
