import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { assessmentStatus, pilotDay } from "@/lib/services/home";
import { itemsFor, submitAssessment } from "@/lib/services/standard";
import { readyLearner } from "../helpers/game";

describe("week-four assessment (Module 10)", () => {
  it("R-ASMT-01: uses the parallel item set, never baseline items", () => {
    const a = itemsFor("assessment", ["comm", "prio", "meet", "mist"]);
    const b = itemsFor("baseline", ["comm", "prio", "meet", "mist"]);
    expect(a.map((i) => i.id)).toEqual(["A-comm", "A-prio", "A-meet", "A-mist"]);
    expect(a.map((i) => i.skill)).toEqual(b.map((i) => i.skill));
    for (const x of a) expect(b.some((y) => y.id === x.id || y.body === x.body)).toBe(false);
  });

  it("R-ASMT-01: opens on pilot day 22 in the learner's local time", async () => {
    expect(pilotDay(new Date("2026-11-01T12:00:00Z"), new Date("2026-11-22T12:00:00Z"), "UTC")).toBe(22);
    const id = await readyLearner(["comm"]);
    expect((await assessmentStatus(id)).open).toBe(false);
    await prisma.user.update({ where: { id }, data: { pilotStartDate: new Date(Date.now() - 21 * 86_400_000) } });
    expect(await assessmentStatus(id)).toMatchObject({ open: true, day: 22 });
  });

  it("R-ASMT-01: scored like the baseline, never changes levels, taken once", async () => {
    const id = await readyLearner(["comm", "prio"]);
    const before = await prisma.skillState.findMany({ where: { userId: id }, orderBy: { skill: "asc" } });
    expect((await submitAssessment(id, { "A-comm": "a" })).ok).toBe(false); // blank → not scored (R-RESP-01)
    const r = await submitAssessment(id, { "A-comm": "a", "A-prio": "a" });
    expect(r.ok && r.value.map((x) => x.score)).toEqual([10, 10]);
    const after = await prisma.skillState.findMany({ where: { userId: id }, orderBy: { skill: "asc" } });
    expect(after).toEqual(before);
    expect((await submitAssessment(id, { "A-comm": "a", "A-prio": "a" })).ok).toBe(false);
    expect(await prisma.attempt.count({ where: { userId: id, kind: "assessment" } })).toBe(2);
    expect((await assessmentStatus(id)).taken).toBe(true);
  });
});
