/**
 * Two demo learners and the Tone / Professional Language test batch
 * (CLAUDE.md §14): Daniel (clear but blunt) and Sofia (warm but informal).
 * Sign-up and setup are retired; the learners arrive with seeded history.
 * Every score below comes from the answer key (R-SCORE-01); AI steps use the
 * deterministic fallback unless a test says otherwise.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { DEMO_KEYS, DEMO_PROFILES, demoKeyForEmail, ensureDemoLearner, isDemoKey, LEGACY_DEMO_EMAIL, resetDemoLearner, type DemoKey } from "@/lib/demo";
import { getContent } from "@/lib/content/load";
import { average, rankSkills } from "@/lib/engine/selection";
import { fromJson } from "@/lib/json";
import { fillTemplate, type SlotValues } from "@/lib/engine/slots";
import { buildReview } from "@/lib/engine/review";
import { lookFor, parseEquipped } from "@/lib/engine/store";
import { setupEnabled } from "@/lib/setup-flag";
import { DEFAULT_AVATAR, FREE_ITEM_IDS } from "@/lib/store/catalog";
import { submitAttempt } from "@/lib/services/attempt";
import { startChallenge } from "@/lib/services/game";
import { loadLearner, snapshots } from "@/lib/services/plan";
import { validValuesModel } from "../helpers/mock-model";
import { deps } from "../helpers/game";

const content = getContent();
const tpl = (id: string) => content.templates.find((t) => t.id === id)!;
const pts = (id: string) => Object.fromEntries((tpl(id) as Extract<ReturnType<typeof tpl>, { format: "mc" }>).options.map((o) => [o.id, o.pts]));

/** Reset a demo learner and return its id. */
const fresh = (k: DemoKey) => resetDemoLearner(prisma, content, k);

const practice = (userId: string) => prisma.attempt.findMany({ where: { userId, kind: "practice" }, orderBy: { createdAt: "asc" } });

/** Start the next challenge for a learner (engine pick), then answer with `choice` and return the scored result. */
async function playNext(userId: string, choice: string, expectTemplate: string) {
  const s = await startChallenge(userId, undefined, deps());
  if (!s.ok) throw new Error(s.error);
  const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
  expect(si.templateId).toBe(expectTemplate);
  const r = await submitAttempt(userId, s.scenarioId, choice, deps());
  if (r.status !== "scored") throw new Error(r.status);
  return r;
}

describe("demo learners: Daniel and Sofia (CLAUDE.md §14)", () => {
  it("lists exactly two profiles, looked up by email, and rejects anything else", () => {
    expect(DEMO_KEYS).toEqual(["daniel", "sofia"]);
    expect(DEMO_KEYS.map((k) => DEMO_PROFILES[k].firstName)).toEqual(["Daniel", "Sofia"]);
    expect(isDemoKey("daniel")).toBe(true);
    expect(isDemoKey("alex")).toBe(false);
    expect(isDemoKey(undefined)).toBe(false);
    expect(demoKeyForEmail("sofia@unwritten.local")).toBe("sofia");
    expect(demoKeyForEmail("someone@else.com")).toBeNull();
  });

  it("sign-up and setup are retired unless SETUP_ENABLED=true", () => {
    expect(setupEnabled({} as never)).toBe(false);
    expect(setupEnabled({ SETUP_ENABLED: "false" } as never)).toBe(false);
    expect(setupEnabled({ SETUP_ENABLED: "true" } as never)).toBe(true);
  });

  it("R-BASE-01: both finish setup through the real baseline rules, every skill starting at Applied; the old single demo learner is removed", async () => {
    await prisma.user.create({ data: { firstName: "Alex", email: LEGACY_DEMO_EMAIL, role: "Intern", teamType: "Marketing", isDemo: true, setupStage: "done" } });
    for (const k of DEMO_KEYS) {
      const id = await fresh(k);
      expect(await ensureDemoLearner(prisma, content, k)).toBe(id);
      const u = await prisma.user.findUniqueOrThrow({ where: { id }, include: { skills: true } });
      expect(u).toMatchObject({ firstName: DEMO_PROFILES[k].firstName, isDemo: true, setupStage: "done" });
      expect(u.skills).toHaveLength(4);
      for (const s of u.skills) expect(s).toMatchObject({ baselineScore: 10, startLevel: 1, currentLevel: 1, unlockedLevel: 1, proMastered: false });
      expect(await prisma.attempt.count({ where: { userId: id, kind: "baseline" } })).toBe(4);
    }
    expect(await prisma.user.count({ where: { email: LEGACY_DEMO_EMAIL } })).toBe(0);
  });

  it("R-SEL-01: seeded state is Communication average 5.5, every other skill 8, at Applied; the engine picks Communication", async () => {
    for (const k of DEMO_KEYS) {
      const l = (await loadLearner(await fresh(k)))!;
      const snaps = snapshots(l);
      for (const s of snaps) {
        expect(s.currentLevel).toBe(1);
        expect(average(s.scoresAtCurrentLevel.slice(-3))).toBe(s.skill === "comm" ? 5.5 : 8);
      }
      expect(snaps.find((s) => s.skill === "comm")!.scoresAtCurrentLevel).toHaveLength(2);
      expect(rankSkills(snaps)[0]).toMatchObject({ skill: "comm", level: 1 });
    }
  });

  it("R-SCORE-01 R-MAST-01: seeded scores come from the key, and no unit starts out mastered", async () => {
    for (const k of DEMO_KEYS) {
      const id = await fresh(k);
      const u = await prisma.user.findUniqueOrThrow({ where: { id }, include: { skills: true } });
      expect(u.skills.every((s) => s.unlockedLevel === 1)).toBe(true);
      const comm = (await practice(id)).filter((a) => a.skill === "comm");
      for (const a of comm) expect(pts(a.templateId)[fromJson<string>(a.response, "")]).toBe(a.score);
      expect(u.xp).toBeGreaterThan(0);
    }
  });

  it("Daniel's history: Professional Language 7, then Tone 4. Sofia's: Tone 7, then Professional Language 4", async () => {
    const hist = async (k: DemoKey) => (await practice(await fresh(k))).filter((a) => a.skill === "comm").map((a) => [a.templateId, a.score]);
    expect(await hist("daniel")).toEqual([["C8", 7], ["C7", 4]]);
    expect(await hist("sofia")).toEqual([["C7", 7], ["C8", 4]]);
  });
});

describe("Tone (C7) and Professional Language (C8) keys", () => {
  it("R-SCORE-01 R-QC-01: each is a draft Applied Communication pick-a-reply with exactly one 10 and a distinct score per option", () => {
    for (const id of ["C7", "C8"]) {
      const t = tpl(id);
      expect(t).toMatchObject({ skill: "comm", level: 1, format: "mc", status: "draft" });
      const p = Object.values(pts(id));
      expect(p.filter((x) => x === 10)).toHaveLength(1);
      expect(new Set(p).size).toBe(p.length);
    }
  });
});

describe.each([
  { key: "daniel" as const, name: "DAN", previous: "C7", latestChoice: "c", skillLabel: "Tone", TC: "TC-DAN-01" },
  { key: "sofia" as const, name: "SOF", previous: "C8", latestChoice: "c", skillLabel: "Professional Language", TC: "TC-SOF-01" },
])("$TC R-SEL-01 R-SEL-02 R-GEN-01: $key's next challenge", ({ key, previous }) => {
  it(`serves the same ${previous} template in a new setting with the key unchanged (fallback slots)`, async () => {
    const id = await fresh(key);
    const prev = await prisma.scenarioInstance.findFirstOrThrow({ where: { userId: id, templateId: previous }, orderBy: { createdAt: "desc" } });
    const s = await startChallenge(id, undefined, deps());
    if (!s.ok) throw new Error(s.error);
    const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
    const t = tpl(si.templateId);
    expect(t).toMatchObject({ skill: "comm", level: 1 });
    expect(si.templateId).toBe(previous);
    expect(si.slotSignature).not.toBe(prev.slotSignature);
    const before = fromJson<SlotValues>(prev.slotValues, {});
    const after = fromJson<SlotValues>(si.slotValues, {});
    expect(Object.keys(after).some((k) => after[k] !== before[k])).toBe(true);
    // The learner-visible template keeps every option's points and the keyed answer.
    const shown = fillTemplate(t, after, content.slots, DEMO_PROFILES[key].firstName).filled;
    expect(shown.format === "mc" && shown.options.map((o) => [o.id, o.pts])).toEqual((t as never as { options: { id: string; pts: number }[] }).options.map((o) => [o.id, o.pts]));
    expect(shown.format === "mc" && shown.best).toBe((t as never as { best: string }).best);
    // R-SEL-02 and R-SEL-01 both logged with their rule IDs.
    const ev = await prisma.event.findMany({ where: { userId: id, step: { in: ["s3", "s4a"] } } });
    expect(ev.map((e) => e.ruleId).sort()).toEqual(["R-SEL-01", "R-SEL-02"]);
  });

  it("also holds when a (mock) model picks the slot values", async () => {
    const id = await fresh(key);
    const prev = await prisma.scenarioInstance.findFirstOrThrow({ where: { userId: id, templateId: previous }, orderBy: { createdAt: "desc" } });
    const s = await startChallenge(id, undefined, deps({ model: validValuesModel().model }));
    if (!s.ok) throw new Error(s.error);
    const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
    expect(si.templateId).toBe(previous);
    expect(si.slotSignature).not.toBe(prev.slotSignature);
    expect(si.qcPassed).toBe(true);
  });
});

describe("TC-DAN-02 R-SCORE-01 R-EXPL-01: Tone, a correction that is clear and respectful", () => {
  it("the respectful option scores higher than the blaming one, and the feedback names the blame", async () => {
    const respectful = await playNext(await fresh("daniel"), "a", "C7"); // "Slide 4 still shows the earlier figures. Please update slide 4 by 3 p.m."
    const blaming = await playNext(await fresh("daniel"), "c", "C7"); // "You used the wrong figures again. ..."
    expect(respectful.score).toBe(pts("C7").a);
    expect(blaming.score).toBe(pts("C7").c);
    expect(respectful.score).toBeGreaterThan(blaming.score);
    expect(respectful.explanationSource).toBe("fallback");
    if (blaming.review.format !== "mc") throw new Error("expected mc review");
    expect(blaming.review.yours.why).toMatch(/blames/i);
    expect(blaming.review.yours.why).toMatch(/wrong figures again/i);
    expect(blaming.explanation).toMatch(/blames/i);
    // Both options state the action and deadline; only the first is faithful to "keep what works".
    expect(tpl("C7")).toBeTruthy();
    const opts = (tpl("C7") as { options: { id: string; text: string }[] }).options;
    for (const id of ["a", "c"]) expect(opts.find((o) => o.id === id)!.text).toMatch(/update slide 4 by 3 p\.m\./);
  });
});

describe("RT-DAN-01 R-SCORE-01 R-EXPL-01: friendly but no request", () => {
  it("'Thanks so much for all your work on this!' gets its keyed low score and feedback about the missing request", async () => {
    const friendly = await playNext(await fresh("daniel"), "d", "C7");
    const actionable = await playNext(await fresh("daniel"), "a", "C7");
    expect(friendly.score).toBe(pts("C7").d);
    expect(friendly.score).toBeLessThan(actionable.score);
    expect(friendly.score).toBeLessThan(6);
    if (friendly.review.format !== "mc") throw new Error("expected mc review");
    expect(friendly.review.yours.text).toBe("Thanks so much for all your work on this!");
    expect(friendly.review.yours.why).toMatch(/never asks/i);
    expect(friendly.review.yours.why).toMatch(/update slide 4/i);
    expect(friendly.explanation).toMatch(/never asks/i);
  });
});

describe("TC-SOF-02 R-SCORE-01 R-EXPL-01: Professional language that keeps the warmth", () => {
  it("the client-ready option scores higher than the texting one, and the feedback names the wording and a fix", async () => {
    const clientReady = await playNext(await fresh("sofia"), "a", "C8"); // "I understand you need it for your meeting. ..."
    const texting = await playNext(await fresh("sofia"), "c", "C8"); // "Totally get why u need it ... :)"
    expect(clientReady.score).toBe(pts("C8").a);
    expect(texting.score).toBe(pts("C8").c);
    expect(clientReady.score).toBeGreaterThan(texting.score);
    if (texting.review.format !== "mc") throw new Error("expected mc review");
    expect(texting.review.yours.why).toMatch(/“u”/);
    expect(texting.review.yours.why).toMatch(/smiley/i);
    expect(texting.review.yours.why).toMatch(/Write “you”/);
    expect(texting.explanation).toMatch(/Write “you”/);
  });
});

describe("RT-SOF-01 R-SCORE-01 R-EXPL-01: formal but the client's question goes unanswered", () => {
  it("'Your request has been duly noted' gets its keyed low score and feedback about the missing time confirmation", async () => {
    const formal = await playNext(await fresh("sofia"), "d", "C8");
    const confirms = await playNext(await fresh("sofia"), "a", "C8");
    expect(formal.score).toBe(pts("C8").d);
    expect(formal.score).toBeLessThan(confirms.score);
    expect(formal.score).toBeLessThan(6);
    if (formal.review.format !== "mc") throw new Error("expected mc review");
    expect(formal.review.yours.text).toMatch(/duly noted/);
    expect(formal.review.yours.why).toMatch(/never answers/i);
    expect(formal.review.yours.why).toMatch(/arrive by 3 p\.m\./);
    expect(formal.explanation).toMatch(/arrive by 3 p\.m\./);
  });
});

describe("R-SEL-02: after the retry, the learner moves on", () => {
  it("a 10 on the re-served template ends the re-serve loop, so selection stays an engine decision", async () => {
    const id = await fresh("daniel");
    await playNext(id, "a", "C7");
    const l = (await loadLearner(id))!;
    expect(snapshots(l).find((s) => s.skill === "comm")!.scoresAtCurrentLevel.slice(-3)).toEqual([7, 4, 10]);
  });
});

beforeAll(() => {
  expect(content.templates.filter((t) => t.skill === "comm" && t.level === 1).map((t) => t.id)).toEqual(expect.arrayContaining(["C3", "C5", "C7", "C8"]));
});

describe("persona coaching notes and avatars (CLAUDE.md §14)", () => {
  const opts = (id: string) => (tpl(id) as { options: { id: string; why: string; coach?: { direct?: string; warm?: string } }[] }).options;

  it("R-SCORE-01 R-QC-01: C7 and C8 carry a direct and a warm note on every option, and the key's points and rationale are untouched", () => {
    for (const id of ["C7", "C8"]) for (const o of opts(id)) {
      expect(o.coach?.direct, `${id}${o.id} direct`).toBeTruthy();
      expect(o.coach?.warm, `${id}${o.id} warm`).toBeTruthy();
      expect(o.coach!.direct).not.toBe(o.coach!.warm);
    }
    // b was 8 until content v4: a reply that isn't keyed can score at most 7 (R-SCORE-01).
    expect(pts("C7")).toEqual({ a: 10, b: 7, c: 4, d: 2 });
    expect(pts("C8")).toEqual({ a: 10, b: 7, c: 4, d: 2 });
  });

  it("each demo learner is stored with their writing style", async () => {
    expect((await prisma.user.findUniqueOrThrow({ where: { id: await fresh("daniel") } })).writingStyle).toBe("direct");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: await fresh("sofia") } })).writingStyle).toBe("warm");
  });

  it("R-EXPL-01: each learner sees their own note after the same kind of miss, with the key's score and rationale unchanged", async () => {
    // Each learner's first challenge is the template they last missed: Daniel's Tone (C7), Sofia's Professional Language (C8).
    const d = await playNext(await fresh("daniel"), "c", "C7"); // blaming reply
    const s = await playNext(await fresh("sofia"), "c", "C8"); // texting reply
    if (d.review.format !== "mc" || s.review.format !== "mc") throw new Error("expected mc review");
    expect(d.score).toBe(pts("C7").c);
    expect(s.score).toBe(pts("C8").c);
    expect(d.review.yours.coach).toMatch(/clarity is the strength/i);
    expect(s.review.yours.coach).toMatch(/your pattern to watch/i);
    // The best answer, when missed, carries the note too.
    expect(d.review.best?.coach).toMatch(/clear style/i);
    expect(s.review.best?.coach).toMatch(/register to aim for/);
  });

  it("the same miss on the same template reads differently for the two styles, with identical score and rationale", () => {
    for (const id of ["C7", "C8"]) {
      const t = tpl(id);
      const f = fillTemplate(t, { manager: "Hannah Cho", coworker: "Ava Patel", client: "Grace Lin", project: "sprint demo" }, content.slots, "Ana").filled;
      for (const choice of ["a", "b", "c", "d"]) {
        const d = buildReview(f, choice, null, "direct");
        const w = buildReview(f, choice, null, "warm");
        const n = buildReview(f, choice, null, null);
        if (d.format !== "mc" || w.format !== "mc" || n.format !== "mc") throw new Error("expected mc review");
        expect(d.yours.pts).toBe(w.yours.pts);
        expect(d.yours.why).toBe(w.yours.why);
        expect(d.yours.coach).toBeTruthy();
        expect(d.yours.coach).not.toBe(w.yours.coach);
        expect(n.yours.coach).toBeUndefined();
      }
    }
  });

  it("R-GEN-01 R-PRIV-01: a learner without a style, and templates without notes, get no note; the note never reaches the model", async () => {
    const id = await fresh("daniel");
    await prisma.user.update({ where: { id }, data: { writingStyle: null } });
    const r = await playNext(id, "c", "C7");
    if (r.review.format !== "mc") throw new Error("expected mc review");
    expect(r.review.yours.coach).toBeUndefined();
    // Explanation requests are built from the key's `why`, never from `coach`.
    const { model, requests } = validValuesModel();
    const id2 = await fresh("sofia");
    const s = await startChallenge(id2, undefined, deps({ model }));
    if (!s.ok) throw new Error(s.error);
    await submitAttempt(id2, s.scenarioId, "c", deps({ model }));
    expect(requests.length).toBeGreaterThan(0);
    for (const q of requests) expect(JSON.stringify(q)).not.toMatch(/For your writing|your pattern to watch|clarity is the strength|coach/i);
  });

  it("R-STORE-01: the avatars differ, are worn from the start, and seeding spends no XP", async () => {
    const looks: Record<string, unknown> = {};
    for (const k of DEMO_KEYS) {
      const id = await fresh(k);
      const u = await prisma.user.findUniqueOrThrow({ where: { id } });
      looks[k] = JSON.parse(u.look);
      expect(u.xpSpent).toBe(0);
      const e = DEMO_PROFILES[k].look;
      // Everything worn is owned, so Profile and Store can show and change it.
      const owned = new Set((await prisma.purchase.findMany({ where: { userId: id } })).map((p) => p.itemId));
      for (const item of [e.hat, e.glasses, e.held, e.backdrop, e.avatar]) if (item && !FREE_ITEM_IDS.includes(item)) expect(owned.has(item), item).toBe(true);
      expect((await prisma.purchase.findMany({ where: { userId: id } })).every((p) => p.price === 0)).toBe(true);
    }
    expect(looks.daniel).not.toEqual(looks.sofia);
    expect(parseEquipped(JSON.stringify(looks.daniel)).avatar).toBe("av-dayone");
    expect(parseEquipped(JSON.stringify(looks.sofia)).avatar).toBe("av-fresh");
    expect(lookFor(parseEquipped(JSON.stringify(looks.daniel)))).not.toEqual(lookFor(parseEquipped(JSON.stringify(looks.sofia))));
    // Not the default avatar.
    expect(parseEquipped(JSON.stringify(looks.daniel)).avatar).not.toBe(DEFAULT_AVATAR);
    expect(parseEquipped(JSON.stringify(looks.sofia)).avatar).not.toBe(DEFAULT_AVATAR);
  });
});
