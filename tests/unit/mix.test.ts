/**
 * The Mix tab (CLAUDE.md §14, proposed R-SEL-04): the pure picker, rounds of 5
 * on the real services, events, and the metrics breakdown.
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { getContent } from "@/lib/content/load";
import { MIX_ROUND_SIZE, pickMixUnit, type MixSkill } from "@/lib/engine/selection";
import { computeMetrics, type MAttempt } from "@/lib/metrics";
import { submitAttempt } from "@/lib/services/attempt";
import { startChallenge } from "@/lib/services/game";
import { latestRound, mixHome, roundSummary } from "@/lib/services/mix";
import { eventsFor } from "../helpers/db";
import { deps, readyLearner, responseFor, templateOf } from "../helpers/game";

const all: MixSkill[] = [
  { skill: "comm", currentLevel: 1, unlockedLevel: 1, hasContent: true },
  { skill: "prio", currentLevel: 0, unlockedLevel: 1, hasContent: true },
  { skill: "meet", currentLevel: 2, unlockedLevel: 2, hasContent: true },
  { skill: "mist", currentLevel: 0, unlockedLevel: 0, hasContent: true },
];
/** A seeded random so the long runs are reproducible. */
const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("pickMixUnit (proposed R-SEL-04)", () => {
  it("TC-MIX-01 R-SEL-04: never the same skill twice in a row, over 500 picks, and every skill comes up", () => {
    const random = seeded();
    let prev = null as MixSkill["skill"] | null;
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const r = pickMixUnit({ skills: all, previousSkill: prev, random });
      expect(r.pick).not.toBeNull();
      expect(r.pick!.skill).not.toBe(prev);
      if (prev) expect(r.excluded).toBe(prev);
      seen.add(r.pick!.skill);
      prev = r.pick!.skill;
    }
    expect(seen).toEqual(new Set(["comm", "prio", "meet", "mist"]));
  });

  it("TC-MIX-02 R-SEL-04 R-LVL-01: each skill comes at its current level only; a locked level or a unit with no content is never picked", () => {
    const random = seeded(11);
    const odd: MixSkill[] = [
      { skill: "comm", currentLevel: 1, unlockedLevel: 2, hasContent: true }, // unlocked above, still served at its current level
      { skill: "prio", currentLevel: 2, unlockedLevel: 1, hasContent: true }, // inconsistent state: locked, never served
      { skill: "meet", currentLevel: 0, unlockedLevel: 0, hasContent: false }, // no content
    ];
    for (let i = 0; i < 100; i++) {
      const r = pickMixUnit({ skills: odd, previousSkill: null, random });
      expect(r.pick).toEqual({ skill: "comm", level: 1 });
      expect(r.candidates).toEqual([{ skill: "comm", level: 1 }]);
    }
    for (const s of all) {
      const r = pickMixUnit({ skills: all, previousSkill: null, random: () => all.indexOf(s) / all.length });
      expect(r.pick).toEqual({ skill: s.skill, level: s.currentLevel });
    }
  });

  it("TC-MIX-03 R-SEL-04: a learner with one skill still gets a full round of it; nothing to pick gives no pick", () => {
    const one = [all[1]];
    for (let i = 0; i < MIX_ROUND_SIZE; i++) {
      const r = pickMixUnit({ skills: one, previousSkill: "prio", random: Math.random });
      expect(r.pick).toEqual({ skill: "prio", level: 0 });
      expect(r.excluded).toBeNull();
    }
    expect(pickMixUnit({ skills: [], previousSkill: null }).pick).toBeNull();
    expect(pickMixUnit({ skills: [{ ...all[0], hasContent: false }], previousSkill: null }).pick).toBeNull();
  });
});

describe("Mix rounds on the real services", () => {
  it("R-SEL-04 R-XP-01: a round is 5 scored challenges with no skill twice in a row; each one counts as normal practice; the 6th starts a new round", async () => {
    const id = await readyLearner();
    const skills: string[] = [];
    let roundId: string | null = null;
    for (let i = 1; i <= MIX_ROUND_SIZE; i++) {
      const s = await startChallenge(id, { mode: "mix" }, deps());
      if (!s.ok) throw new Error(s.error);
      const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
      expect(si.mode).toBe("mix");
      expect(si.roundIndex).toBe(i);
      roundId ??= si.roundId;
      expect(si.roundId).toBe(roundId);
      const t = await templateOf(s.scenarioId);
      skills.push(t.skill);
      const xpBefore = (await prisma.user.findUniqueOrThrow({ where: { id } })).xp;
      const r = await submitAttempt(id, s.scenarioId, responseFor(t, "best"), deps());
      if (r.status !== "scored") throw new Error(r.status);
      expect(r.mix).toEqual({ roundId, scored: i, size: MIX_ROUND_SIZE, finished: i === MIX_ROUND_SIZE });
      // Normal practice: XP = score × 10 (plus the daily-goal bonus once), attempt kind "practice".
      const xpAfter = (await prisma.user.findUniqueOrThrow({ where: { id } })).xp;
      expect(xpAfter - xpBefore).toBe(r.xp.earned + r.xp.bonus);
      expect(r.xp.earned).toBe(r.score * 10);
    }
    for (let i = 1; i < skills.length; i++) expect(skills[i], `challenge ${i + 1}`).not.toBe(skills[i - 1]);
    expect(await prisma.attempt.count({ where: { userId: id, kind: "practice" } })).toBe(MIX_ROUND_SIZE);
    expect(await latestRound(id)).toEqual({ roundId, scored: MIX_ROUND_SIZE, finished: true });

    const sum = await roundSummary(id, roundId!);
    expect(sum!.rows.map((r) => r.index)).toEqual([1, 2, 3, 4, 5]);
    expect(sum!.rows.map((r) => r.skill)).toEqual(skills);
    expect(sum!.xp).toBe(sum!.rows.reduce((n, r) => n + r.score * 10, 0));
    expect(sum!.finished).toBe(true);
    // Another learner can't open this round.
    const other = await readyLearner(["comm"]);
    expect(await roundSummary(other, roundId!)).toBeNull();

    const next = await startChallenge(id, { mode: "mix" }, deps());
    if (!next.ok) throw new Error(next.error);
    const n = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: next.scenarioId } });
    expect(n.roundId).not.toBe(roundId);
    expect(n.roundIndex).toBe(1);
  });

  it("R-SEL-04 R-RESP-01: a challenge left unanswered doesn't fill a slot, and the next pick avoids its skill", async () => {
    const id = await readyLearner();
    const a = await startChallenge(id, { mode: "mix" }, deps());
    if (!a.ok) throw new Error(a.error);
    const ta = await templateOf(a.scenarioId);
    const b = await startChallenge(id, { mode: "mix" }, deps());
    if (!b.ok) throw new Error(b.error);
    const [sa, sb] = await Promise.all([a, b].map((x) => prisma.scenarioInstance.findUniqueOrThrow({ where: { id: (x as { scenarioId: string }).scenarioId } })));
    expect(sb.roundId).toBe(sa.roundId);
    expect(sb.roundIndex).toBe(1);
    expect((await templateOf(b.scenarioId)).skill).not.toBe(ta.skill);
    expect(await latestRound(id)).toEqual({ roundId: sa.roundId, scored: 0, finished: false });
  });

  it("TC-MIX-04 R-SEL-02 R-SEL-04: inside the mix, a score below 6 still brings the same template back with new details", async () => {
    const id = await readyLearner(["prio"]);
    const a = await startChallenge(id, { mode: "mix" }, deps());
    if (!a.ok) throw new Error(a.error);
    const t = await templateOf(a.scenarioId);
    const r = await submitAttempt(id, a.scenarioId, responseFor(t, "worst"), deps());
    expect(r.status === "scored" && r.score).toBeLessThan(6);
    const b = await startChallenge(id, { mode: "mix" }, deps());
    if (!b.ok) throw new Error(b.error);
    const [sa, sb] = await Promise.all([a, b].map((x) => prisma.scenarioInstance.findUniqueOrThrow({ where: { id: (x as { scenarioId: string }).scenarioId } })));
    expect(sb.templateId).toBe(sa.templateId);
    expect(sb.slotSignature).not.toBe(sa.slotSignature);
    expect(sb.roundIndex).toBe(2);
  });

  it("R-SEL-04: the Mix choice (PERSON) and the pick (RULE) are logged with the candidates and the skill left out", async () => {
    const id = await readyLearner();
    for (let i = 0; i < 2; i++) {
      const s = await startChallenge(id, { mode: "mix" }, deps());
      if (!s.ok) throw new Error(s.error);
    }
    const ev = (await eventsFor(id)).filter((e) => e.ruleId === "R-SEL-04");
    expect(ev.filter((e) => e.tag === "PERSON")).toHaveLength(2);
    const picks = ev.filter((e) => e.tag === "RULE" && JSON.parse(e.payload).candidates);
    expect(picks).toHaveLength(2);
    const second = JSON.parse(picks[1].payload);
    expect(second.excluded).toBe(second.previousSkill);
    expect(second.candidates.map((c: { skill: string }) => c.skill)).not.toContain(second.previousSkill);
    expect(ev.filter((e) => e.tag === "RULE" && JSON.parse(e.payload).roundIndex)).toHaveLength(2);
  });

  it("the path is unchanged: a path challenge is mode 'path' with no round, and its result has no Mix progress", async () => {
    const id = await readyLearner(["comm"]);
    const s = await startChallenge(id, undefined, deps());
    if (!s.ok) throw new Error(s.error);
    const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
    expect(si.mode).toBe("path");
    expect(si.roundId).toBeNull();
    const r = await submitAttempt(id, s.scenarioId, responseFor(await templateOf(s.scenarioId)), deps());
    expect(r.status === "scored" && r.mix).toBeUndefined();
    expect(await latestRound(id)).toBeNull();
  });

  it("the Mix tab lists each chosen skill at its current level", async () => {
    const id = await readyLearner(["comm", "mist"]);
    const h = await mixHome(id);
    expect(h.units.map((u) => u.skill)).toEqual(["comm", "mist"]);
    const states = await prisma.skillState.findMany({ where: { userId: id } });
    for (const u of h.units) expect(u.level).toBe(states.find((s) => s.skill === u.skill)!.currentLevel);
    expect(h.units.every((u) => u.ready)).toBe(getContent().templates.length > 0);
    expect(h.size).toBe(5);
    expect(h.round).toBeNull();
  });
});

describe("metrics: path and Mix", () => {
  it("practice is broken down by mode; missing mode counts as path; baseline items don't count", () => {
    const day = new Date(Date.UTC(2026, 10, 2));
    const att = (score: number, mode?: string, kind = "practice"): MAttempt => ({ id: `${score}${mode}${kind}`, userId: "u1", templateId: "P1", skill: "prio", level: 0, score, kind, createdAt: day, explanationSource: "model", mode });
    const m = computeMetrics({
      users: [{ id: "u1", pilotStartDate: new Date(Date.UTC(2026, 10, 1)), isDemo: false }],
      skills: [],
      attempts: [att(8, "path"), att(6), att(10, "mix"), att(4, "mix"), att(9, undefined, "baseline")],
      scenarios: [],
      reports: [],
      events: [],
    });
    expect(m.modes).toEqual([
      { mode: "path", attempts: 2, learners: 1, averageScore: 7 },
      { mode: "mix", attempts: 2, learners: 1, averageScore: 7 },
    ]);
    expect(m.summary.find((s) => s.metric.includes("Mix tab"))!.value).toBe(0.5);
  });
});
