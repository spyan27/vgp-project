import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  checkEquip,
  checkPurchase,
  DEFAULT_EQUIPPED,
  longestStreak,
  lookFor,
  newlyEarned,
  ownedIds,
  parseEquipped,
  rewardEarned,
  spendable,
} from "@/lib/engine/store";
import { submitAttempt } from "@/lib/services/attempt";
import { getScenarioView, retryScenario, startChallenge } from "@/lib/services/game";
import { beginAfterScene, planCutscene, sceneKindFor, wantsCutscene } from "@/lib/services/scenes";
import { buyItem, equipItem, getStore, grantDemoStoreXp, grantRewards, learnerLook, setCutscenes, setSkinTone } from "@/lib/services/store";
import { CATALOG, FREE_ITEM_IDS, itemById } from "@/lib/store/catalog";
import { getContent } from "@/lib/content/load";
import { recordingModel, validValuesModel } from "../helpers/mock-model";
import { deps, readyLearner, responseFor, templateOf } from "../helpers/game";
import { eventsFor } from "../helpers/db";

async function withXp(xp: number) {
  const id = await readyLearner(["comm"]);
  await prisma.user.update({ where: { id }, data: { xp } });
  return id;
}

/** Everything spending must never touch (R-STORE-01). */
async function progressSnapshot(id: string) {
  const [u, skills, attempts, days] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id }, select: { xp: true } }),
    prisma.skillState.findMany({ where: { userId: id }, orderBy: { skill: "asc" } }),
    prisma.attempt.findMany({ where: { userId: id }, orderBy: { id: "asc" } }),
    prisma.dailyActivity.findMany({ where: { userId: id }, orderBy: { date: "asc" } }),
  ]);
  return JSON.stringify({ u, skills, attempts, days });
}

describe("XP store rules (pure)", () => {
  it("R-STORE-01: balance is earned minus spent and never negative", () => {
    expect(spendable(500, 200)).toBe(300);
    expect(spendable(100, 400)).toBe(0);
  });

  it("R-STORE-01: purchase checks: unknown, owned, rewards not for sale, not enough XP", () => {
    const owned = ownedIds([]);
    expect(checkPurchase("nope", { owned, balance: 9999 })).toMatchObject({ ok: false, reason: "unknown" });
    expect(checkPurchase("av-rookie", { owned, balance: 9999 })).toMatchObject({ ok: false, reason: "owned" });
    expect(checkPurchase("held-trophy", { owned, balance: 9999 })).toMatchObject({ ok: false, reason: "reward" });
    expect(checkPurchase("av-coffee", { owned, balance: 299 })).toMatchObject({ ok: false, reason: "insufficient" });
    expect(checkPurchase("av-coffee", { owned, balance: 300 })).toMatchObject({ ok: true, price: 300, balanceAfter: 0 });
  });

  it("R-STORE-01: you can only wear what you own, in its own slot; avatar and backdrop can't be removed", () => {
    const owned = ownedIds(["hat-cap"]);
    expect(checkEquip(DEFAULT_EQUIPPED, "hat", "hat-cap", owned)).toMatchObject({ ok: true, next: { hat: "hat-cap" } });
    expect(checkEquip(DEFAULT_EQUIPPED, "hat", "hat-beanie", owned).ok).toBe(false);
    expect(checkEquip(DEFAULT_EQUIPPED, "held", "hat-cap", owned).ok).toBe(false);
    expect(checkEquip(DEFAULT_EQUIPPED, "avatar", null, owned).ok).toBe(false);
    expect(checkEquip({ ...DEFAULT_EQUIPPED, hat: "hat-cap" }, "hat", null, owned)).toMatchObject({ ok: true, next: { hat: null } });
  });

  it("free starter items and skin tones are owned by everyone", () => {
    expect(FREE_ITEM_IDS.filter((id) => itemById(id)?.kind === "avatar").length).toBeGreaterThanOrEqual(6);
    for (const i of CATALOG) if (i.price === 0) expect(ownedIds([]).has(i.id)).toBe(true);
    for (const i of CATALOG) expect(i.price === null ? !!i.earn : i.price >= 0).toBe(true);
  });

  it("stored looks are parsed defensively: junk, wrong kinds and bad skin tones fall back", () => {
    expect(parseEquipped("not json")).toEqual(DEFAULT_EQUIPPED);
    expect(parseEquipped(JSON.stringify({ avatar: "hat-cap", hat: "av-coffee", skin: 99 }))).toEqual(DEFAULT_EQUIPPED);
    expect(parseEquipped(JSON.stringify({ avatar: "av-coffee", hat: "hat-cap", skin: 4 }))).toMatchObject({ avatar: "av-coffee", hat: "hat-cap", skin: 4 });
  });

  it("an equipped hat replaces the avatar's own; skin tone is the learner's", () => {
    const l = lookFor({ ...DEFAULT_EQUIPPED, avatar: "av-wizard", hat: "hat-cap", skin: 5 });
    expect(l.hat).toBe("cap");
    expect(l.skin).toBe(5);
    expect(lookFor({ ...DEFAULT_EQUIPPED, avatar: "av-wizard" }).hat).toBe("wizard");
  });

  it("rewards: streak, mastery and Pro conditions; longest streak counts any past run", () => {
    expect(longestStreak(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-07"])).toBe(3);
    expect(longestStreak([])).toBe(0);
    expect(rewardEarned({ type: "streak", days: 7 }, { longestStreak: 7, unitsMastered: 0, proSkills: 0 })).toBe(true);
    expect(rewardEarned({ type: "mastered", units: 1 }, { longestStreak: 0, unitsMastered: 0, proSkills: 0 })).toBe(false);
    expect(newlyEarned({ longestStreak: 0, unitsMastered: 1, proSkills: 0 }, ownedIds([])).map((i) => i.id)).toEqual(["av-golden"]);
    expect(newlyEarned({ longestStreak: 0, unitsMastered: 1, proSkills: 0 }, ownedIds(["av-golden"]))).toEqual([]);
  });
});

describe("XP store (database)", () => {
  it("R-STORE-01 R-XP-01: buying spends the store balance and leaves earned XP, levels, attempts and streak untouched", async () => {
    const id = await withXp(1000);
    const before = await progressSnapshot(id);
    const r = await buyItem(id, "av-coffee");
    expect(r).toMatchObject({ ok: true, balance: 700 });
    expect(await progressSnapshot(id)).toBe(before);
    const u = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(u.xp).toBe(1000);
    expect(u.xpSpent).toBe(300);
    const store = await getStore(id);
    expect(store.balance).toBe(700);
    expect(store.items.find((i) => i.item.id === "av-coffee")?.owned).toBe(true);
    const ev = (await eventsFor(id)).filter((e) => e.step === "store" && e.tag === "PERSON");
    expect(ev.some((e) => e.ruleId === "R-STORE-01" && JSON.parse(e.payload).buy === "av-coffee")).toBe(true);
  });

  it("R-STORE-01: no double purchase, no overspending, and refusals spend nothing", async () => {
    const id = await withXp(450);
    expect((await buyItem(id, "av-coffee")).ok).toBe(true);
    expect(await buyItem(id, "av-coffee")).toMatchObject({ ok: false });
    expect(await buyItem(id, "av-dev")).toMatchObject({ ok: false });
    expect(await buyItem(id, "held-trophy")).toMatchObject({ ok: false });
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).xpSpent).toBe(300);
    expect(await prisma.purchase.count({ where: { userId: id } })).toBe(1);
  });

  it("R-STORE-01: quick double taps on two items can't overspend", async () => {
    const id = await withXp(400);
    const rs = await Promise.all([buyItem(id, "av-dev"), buyItem(id, "bd-home")]);
    expect(rs.filter((r) => r.ok).length).toBe(1);
    const u = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(u.xp - u.xpSpent).toBeGreaterThanOrEqual(0);
  });

  it("R-STORE-01: equipping needs ownership; skin tone is free; the look shows up for scenarios", async () => {
    const id = await withXp(200);
    expect((await equipItem(id, "hat", "hat-cap")).ok).toBe(false);
    await buyItem(id, "hat-cap");
    expect((await equipItem(id, "hat", "hat-cap")).ok).toBe(true);
    expect((await setSkinTone(id, 4)).ok).toBe(true);
    expect((await setSkinTone(id, 9)).ok).toBe(false);
    const me = await learnerLook(id);
    expect(me.look).toMatchObject({ hat: "cap", skin: 4 });
  });

  it("R-STORE-01: rewards are granted once when earned and stay owned", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { startLevel: 0, unlockedLevel: 1 } });
    expect((await grantRewards(id)).map((i) => i.id)).toEqual(["av-golden"]);
    expect(await grantRewards(id)).toEqual([]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 0 } });
    expect((await getStore(id)).items.find((i) => i.item.id === "av-golden")?.owned).toBe(true);
    expect(await prisma.purchase.findFirst({ where: { userId: id, itemId: "av-golden" } })).toMatchObject({ price: 0 });
  });

  it("R-STORE-01 R-BASE-01: starting at Applied from the baseline is not a mastered unit, so no mastery reward", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { startLevel: 1, currentLevel: 1, unlockedLevel: 1 } });
    expect(await grantRewards(id)).toEqual([]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 2 } });
    expect((await grantRewards(id)).map((i) => i.id)).toEqual(["av-golden"]);
  });

  it("R-STORE-01 R-XP-01: demo store credit raises the balance but not earned XP", async () => {
    const id = await withXp(100);
    await grantDemoStoreXp(id, 1500);
    const u = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(u.xp).toBe(100);
    expect(spendable(u.xp, u.xpSpent)).toBe(1600);
  });

  it("R-STORE-01 R-PRIV-01: cosmetics never reach the model and never change a score", async () => {
    const id = await withXp(2000);
    await buyItem(id, "av-astro");
    await equipItem(id, "avatar", "av-astro");
    const rec = validValuesModel();
    const s = await startChallenge(id, { skill: "comm", level: 0 }, deps({ model: rec.model }));
    if (!s.ok) throw new Error(s.error);
    const t = await templateOf(s.scenarioId);
    const explain = recordingModel(() => {
      throw new Error("down");
    });
    const r = await submitAttempt(id, s.scenarioId, responseFor(t), deps({ model: explain.model }));
    expect(r).toMatchObject({ status: "scored", score: 10 });
    const sent = JSON.stringify([...rec.requests, ...explain.requests]);
    for (const word of ["av-astro", "Astro", "spacesuit", "look", "xpSpent"]) expect(sent).not.toContain(word);
  });
});

describe("cutscenes", () => {
  const content = getContent();

  it("play before high-stakes, branching and in-person meeting challenges only; scene by channel", () => {
    for (const t of content.templates) expect(wantsCutscene(t)).toBe(t.stakes === "High" || t.format === "branch" || t.channel === "Meeting");
    expect(content.templates.some((t) => wantsCutscene(t) && sceneKindFor(t.channel) === "meeting")).toBe(true);
    expect(sceneKindFor("Meeting")).toBe("meeting");
    expect(sceneKindFor("Video call")).toBe("video");
    expect(sceneKindFor("Teams")).toBe("desk");
    expect(sceneKindFor("Email")).toBe("desk");
  });

  it("R-RESP-01: the 120 s timer starts when the learner taps Start, not while the scene plays", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 2 } });
    const s = await startChallenge(id, { skill: "comm", level: 2 }, deps());
    if (!s.ok) throw new Error(s.error);
    // Pretend the scene took 30 seconds.
    await prisma.scenarioInstance.update({ where: { id: s.scenarioId }, data: { servedAt: new Date(Date.now() - 30_000) } });
    const later = new Date();
    expect(await beginAfterScene(id, s.scenarioId, false, later)).toBe(true);
    const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
    expect(si.servedAt.getTime()).toBe(later.getTime());
    const ev = await eventsFor(id);
    expect(ev.some((e) => e.step === "s5" && e.ruleId === "R-RESP-01" && JSON.parse(e.payload).timerStarted)).toBe(true);
    expect(ev.some((e) => e.step === "scene" && e.tag === "OUTPUT")).toBe(true);
  });

  it("R-RESP-01: a scored scenario can't be restarted from a scene", async () => {
    const id = await readyLearner(["prio"]);
    const s = await startChallenge(id, undefined, deps());
    if (!s.ok) throw new Error(s.error);
    await submitAttempt(id, s.scenarioId, responseFor(await templateOf(s.scenarioId)), deps());
    expect(await beginAfterScene(id, s.scenarioId, true)).toBe(false);
  });

  it("R-RESP-01: the timer restarts only once, so replaying the scene can't buy more time", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 2 } });
    const s = await startChallenge(id, { skill: "comm", level: 2 }, deps());
    if (!s.ok) throw new Error(s.error);
    const first = new Date(Date.now() - 100_000);
    expect(await beginAfterScene(id, s.scenarioId, false, first)).toBe(true);
    // A second Start (from a reload, a replay or a crafted request) is refused and leaves the timer alone.
    expect(await beginAfterScene(id, s.scenarioId, false, new Date())).toBe(false);
    const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: s.scenarioId } });
    expect(si.servedAt.getTime()).toBe(first.getTime());
    expect((await getScenarioView(id, s.scenarioId))!.secondsLeft).toBeLessThanOrEqual(20);
    const ev = await eventsFor(id);
    expect(ev.some((e) => e.step === "s5" && e.ruleId === "R-RESP-01" && JSON.parse(e.payload).timerStarted === false)).toBe(true);
  });

  it("R-RESP-01: the scene plays once per scenario, not again on a reload or a timeout retry", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 2, currentLevel: 2 } });
    const s = await startChallenge(id, { skill: "comm", level: 2 }, deps());
    if (!s.ok) throw new Error(s.error);
    const fresh = { secondsLeft: 120, timeLimit: 120, scored: false };
    expect(await planCutscene(id, s.scenarioId, fresh)).not.toBeNull();
    expect(await beginAfterScene(id, s.scenarioId, true)).toBe(true);
    // Reload right after Start: the view looks fresh, but the scene is done.
    expect(await planCutscene(id, s.scenarioId, fresh)).toBeNull();
    // Timeout, then retry: the retry gives a fresh 120 s, with no scene in front of it.
    expect(await retryScenario(id, s.scenarioId)).toBe(true);
    const view = (await getScenarioView(id, s.scenarioId))!;
    expect(view.secondsLeft).toBe(120);
    expect(await planCutscene(id, s.scenarioId, view)).toBeNull();
    expect(await beginAfterScene(id, s.scenarioId, true)).toBe(false);
  });

  it("no scene when turned off, already scored, or mid-challenge after a reload", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.skillState.updateMany({ where: { userId: id }, data: { unlockedLevel: 2, currentLevel: 2 } });
    let s = await startChallenge(id, { skill: "comm", level: 2 }, deps());
    if (!s.ok) throw new Error(s.error);
    const fresh = { secondsLeft: 120, timeLimit: 120, scored: false };
    expect(await planCutscene(id, s.scenarioId, fresh)).toMatchObject({ kind: expect.any(String) });
    expect(await planCutscene(id, s.scenarioId, { ...fresh, secondsLeft: 60 })).toBeNull();
    expect(await planCutscene(id, s.scenarioId, { ...fresh, scored: true })).toBeNull();
    await setCutscenes(id, false);
    expect(await planCutscene(id, s.scenarioId, fresh)).toBeNull();
    // Low-stakes, non-branching: no scene even when on.
    await setCutscenes(id, true);
    s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
    if (!s.ok) throw new Error(s.error);
    const t = await templateOf(s.scenarioId);
    if (!wantsCutscene(t)) expect(await planCutscene(id, s.scenarioId, fresh)).toBeNull();
  });
});
