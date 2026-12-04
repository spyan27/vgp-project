/**
 * XP store: browse, buy, equip, earn rewards (CLAUDE.md §14, R-STORE-01).
 * Spending only touches User.xpSpent, User.look and Purchase. It never
 * touches User.xp, SkillState, Attempt or DailyActivity.
 */
import { prisma } from "../db";
import { CATALOG, itemById, type StoreItem } from "../store/catalog";
import {
  checkEquip,
  checkPurchase,
  longestStreak,
  lookFor,
  backdropFor,
  newlyEarned,
  ownedIds,
  parseEquipped,
  rewardProgress,
  spendable,
  withSkin,
  type EquipSlot,
  type Equipped,
  type RewardStats,
} from "../engine/store";
import { logEvent } from "../events";
import { toJson } from "../json";
import type { Look } from "../sprites/look";
import type { BackdropId } from "../sprites/scenes";

export async function rewardStats(userId: string): Promise<RewardStats> {
  const [days, states] = await Promise.all([
    prisma.dailyActivity.findMany({ where: { userId, challengesCompleted: { gt: 0 } }, select: { date: true } }),
    prisma.skillState.findMany({ where: { userId } }),
  ]);
  return {
    longestStreak: longestStreak(days.map((d) => d.date)),
    // Only levels mastered through practice count; a level the baseline started you at was not "mastered" (R-BASE-01, R-MAST-01).
    unitsMastered: states.reduce((n, s) => n + Math.max(0, s.unlockedLevel - (s.startLevel ?? 0)) + (s.proMastered ? 1 : 0), 0),
    proSkills: states.filter((s) => s.proMastered).length,
  };
}

/** Grant any rewards the learner has earned. Idempotent; earned rewards stay owned. */
export async function grantRewards(userId: string, stats?: RewardStats): Promise<StoreItem[]> {
  const s = stats ?? (await rewardStats(userId));
  const have = await prisma.purchase.findMany({ where: { userId }, select: { itemId: true } });
  const fresh = newlyEarned(s, ownedIds(have.map((h) => h.itemId)));
  for (const item of fresh) {
    const created = await prisma.purchase.createMany({ data: [{ userId, itemId: item.id, price: 0 }] }).catch(() => ({ count: 0 }));
    if (created.count) await logEvent({ userId, step: "store", tag: "RULE", ruleId: "R-STORE-01", payload: { rewardEarned: item.id, condition: item.earn, stats: s } });
  }
  return fresh;
}

export interface StoreItemView {
  item: StoreItem;
  owned: boolean;
  equipped: boolean;
  affordable: boolean;
  progress?: { have: number; need: number };
}

export interface StoreView {
  balance: number;
  earned: number;
  spent: number;
  equipped: Equipped;
  look: Look;
  backdrop: BackdropId;
  items: StoreItemView[];
  newRewards: string[];
  cutscenes: boolean;
}

const isEquipped = (e: Equipped, item: StoreItem) =>
  item.kind === "avatar" ? e.avatar === item.id : item.kind === "backdrop" ? e.backdrop === item.id : e[item.kind] === item.id;

export async function getStore(userId: string): Promise<StoreView> {
  const stats = await rewardStats(userId);
  const fresh = await grantRewards(userId, stats);
  const [user, purchases] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.purchase.findMany({ where: { userId }, select: { itemId: true } }),
  ]);
  const owned = ownedIds(purchases.map((p) => p.itemId));
  const equipped = parseEquipped(user.look);
  const balance = spendable(user.xp, user.xpSpent);
  return {
    balance,
    earned: user.xp,
    spent: user.xpSpent,
    equipped,
    look: lookFor(equipped),
    backdrop: backdropFor(equipped),
    cutscenes: user.cutscenes,
    newRewards: fresh.map((f) => f.id),
    items: CATALOG.map((item) => ({
      item,
      owned: owned.has(item.id),
      equipped: isEquipped(equipped, item),
      affordable: item.price !== null && balance >= item.price,
      progress: item.earn ? rewardProgress(item.earn, stats) : undefined,
    })),
  };
}

export type BuyResult = { ok: true; balance: number; itemId: string } | { ok: false; message: string };

export async function buyItem(userId: string, itemId: string): Promise<BuyResult> {
  try {
    const r = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const purchases = await tx.purchase.findMany({ where: { userId }, select: { itemId: true } });
      const check = checkPurchase(itemId, { owned: ownedIds(purchases.map((p) => p.itemId)), balance: spendable(user.xp, user.xpSpent) });
      if (!check.ok) return check;
      // Spend first, then re-check inside the transaction so two quick taps can't overspend.
      const after = await tx.user.update({ where: { id: userId }, data: { xpSpent: { increment: check.price } } });
      if (after.xp - after.xpSpent < 0) throw new Error("insufficient");
      await tx.purchase.create({ data: { userId, itemId: check.item.id, price: check.price } });
      return { ok: true as const, balance: spendable(after.xp, after.xpSpent), price: check.price, itemId: check.item.id };
    });
    if (!r.ok) {
      await logEvent({ userId, step: "store", tag: "PERSON", ruleId: "R-STORE-01", payload: { buy: itemId, refused: r.reason } });
      return { ok: false, message: r.message };
    }
    await logEvent({ userId, step: "store", tag: "PERSON", ruleId: "R-STORE-01", payload: { buy: r.itemId, price: r.price, balanceAfter: r.balance, earnedXpUnchanged: true } });
    return { ok: true, balance: r.balance, itemId: r.itemId };
  } catch {
    return { ok: false, message: "That purchase didn’t go through, and no XP was spent. Try again." };
  }
}

async function saveEquipped(userId: string, next: Equipped) {
  await prisma.user.update({ where: { id: userId }, data: { look: toJson(next) } });
}

export async function equipItem(userId: string, slot: EquipSlot, itemId: string | null): Promise<{ ok: boolean; message?: string }> {
  const [user, purchases] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.purchase.findMany({ where: { userId }, select: { itemId: true } }),
  ]);
  const r = checkEquip(parseEquipped(user.look), slot, itemId, ownedIds(purchases.map((p) => p.itemId)));
  if (!r.ok) {
    await logEvent({ userId, step: "store", tag: "PERSON", ruleId: "R-STORE-01", payload: { equip: itemId, slot, refused: true } });
    return { ok: false, message: r.message };
  }
  await saveEquipped(userId, r.next);
  await logEvent({ userId, step: "store", tag: "PERSON", ruleId: "R-STORE-01", payload: { equip: itemId, slot } });
  return { ok: true };
}

export async function setSkinTone(userId: string, skin: number): Promise<{ ok: boolean }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const next = withSkin(parseEquipped(user.look), skin);
  if (!next) return { ok: false };
  await saveEquipped(userId, next);
  await logEvent({ userId, step: "store", tag: "PERSON", payload: { skinTone: skin } });
  return { ok: true };
}

export async function setCutscenes(userId: string, on: boolean) {
  await prisma.user.update({ where: { id: userId }, data: { cutscenes: on } });
  await logEvent({ userId, step: "scene", tag: "PERSON", payload: { cutscenes: on } });
}

/** The learner's drawable look, for scenarios, cutscenes, the path and the profile. */
export async function learnerLook(userId: string): Promise<{ look: Look; backdrop: BackdropId; cutscenes: boolean; firstName: string }> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const e = parseEquipped(user.look);
  return { look: lookFor(e), backdrop: backdropFor(e), cutscenes: user.cutscenes, firstName: user.firstName };
}

/** Demo tools only: add spendable XP without touching earned XP, so the store can be shown live. */
export async function grantDemoStoreXp(userId: string, amount = 1500) {
  await prisma.user.update({ where: { id: userId }, data: { xpSpent: { decrement: amount } } });
  await logEvent({ userId, step: "store", tag: "PERSON", ruleId: "R-STORE-01", payload: { demoCredit: amount, earnedXpUnchanged: true } });
}

export { itemById };
