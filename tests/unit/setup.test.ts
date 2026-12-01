import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { getContent } from "@/lib/content/load";
import { ensureDemoLearner, resetDemoLearner } from "@/lib/demo";
import { saveRatings, saveSkills, signIn, signUp } from "@/lib/services/setup";
import { eventsFor, makeLearner } from "../helpers/db";

describe("sign-up and setup (Module 2)", () => {
  it("R-PRIV-01: sign-up stores writing goals but never logs email or goals", async () => {
    const goals = "Write to Jane Doe at Acme Corp (jane@acme.com) without overthinking";
    const id = await makeLearner({ writingGoals: goals, email: "privacy-check@example.com" });
    const u = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(u.writingGoals).toBe(goals);
    const dump = JSON.stringify(await eventsFor(id));
    expect(dump).not.toContain("privacy-check@example.com");
    expect(dump).not.toContain("Acme");
    const signup = (await eventsFor(id)).find((e) => e.step === "signup")!;
    expect(JSON.parse(signup.payload)).toMatchObject({ hasWritingGoals: true, role: "Intern" });
  });

  it("R-PRIV-01: wrong access code, bad email, and duplicate email are refused with plain messages", async () => {
    const base = { firstName: "Sam", email: "dup@example.com", accessCode: "test-code", role: "Intern", teamType: "Tech" } as const;
    expect(await signUp({ ...base, accessCode: "nope" })).toMatchObject({ ok: false, field: "accessCode" });
    expect(await signUp({ ...base, email: "not-an-email" })).toMatchObject({ ok: false, field: "email" });
    expect((await signUp(base)).ok).toBe(true);
    expect(await signUp(base)).toMatchObject({ ok: false, error: expect.stringMatching(/Sign in instead/) });
    expect((await signIn("DUP@example.com", "TEST-CODE")).ok).toBe(true);
    expect((await signIn("dup@example.com", "wrong")).ok).toBe(false);
  });

  it("R-PRIV-01: arbitrary free-form input never crashes sign-up", async () => {
    for (const firstName of ["", "   ", "x".repeat(300), "Robert'); DROP TABLE User;--", "Zoë 🙂", "{manager}"]) {
      const r = await signUp({ firstName, email: `ff${Math.random()}@example.com`, accessCode: "test-code", role: "Intern", teamType: "Other" });
      expect(typeof r.ok).toBe("boolean");
    }
    const bad = await signUp({ firstName: "A", email: "a@b.co", accessCode: "test-code", role: "CEO" as never, teamType: "Other" });
    expect(bad.ok).toBe(false);
  });

  it("R-SEL-01: step 1 saves only valid chosen skills and requires at least one", async () => {
    const id = await makeLearner();
    expect((await saveSkills(id, [])).ok).toBe(false);
    expect((await saveSkills(id, ["prio", "bogus", "comm"])).ok).toBe(true);
    const states = await prisma.skillState.findMany({ where: { userId: id } });
    expect(states.map((s) => s.skill).sort()).toEqual(["comm", "prio"]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).setupStage).toBe("rate");
  });

  it("R-BASE-01: step 2a saves confidence for every chosen skill and the practice preferences", async () => {
    const id = await makeLearner();
    await saveSkills(id, ["comm", "meet"]);
    expect((await saveRatings(id, { confidence: { comm: 4 }, dailyTime: 10, preferredFormat: "mc" })).ok).toBe(false);
    expect((await saveRatings(id, { confidence: { comm: 4, meet: 9 }, dailyTime: 10, preferredFormat: "mc" })).ok).toBe(false);
    expect((await saveRatings(id, { confidence: { comm: 4, meet: 2 }, dailyTime: 15, preferredFormat: "order" })).ok).toBe(true);
    const u = await prisma.user.findUniqueOrThrow({ where: { id }, include: { skills: true } });
    expect(u).toMatchObject({ dailyTime: 15, preferredFormat: "order", setupStage: "baseline" });
    expect(Object.fromEntries(u.skills.map((s) => [s.skill, s.confidence]))).toEqual({ comm: 4, meet: 2 });
  });

  it("R-BASE-01: the demo learner is set up through the real baseline rules", async () => {
    const id = await resetDemoLearner(prisma, getContent());
    expect(await ensureDemoLearner(prisma, getContent())).toBe(id);
    const states = await prisma.skillState.findMany({ where: { userId: id } });
    const by = Object.fromEntries(states.map((s) => [s.skill, s]));
    expect(by.comm).toMatchObject({ baselineScore: 10, startLevel: 1, currentLevel: 1, unlockedLevel: 1, confidenceGap: -2 });
    expect(by.mist).toMatchObject({ baselineScore: 3, startLevel: 0, confidenceGap: 5 });
    expect(await prisma.attempt.count({ where: { userId: id, kind: "baseline" } })).toBe(4);
  });
});
