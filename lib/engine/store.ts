/**
 * XP store rules as pure functions (CLAUDE.md §14, R-STORE-01).
 *
 * R-STORE-01 (proposed): the store is cosmetic. Spending draws on a separate
 * balance (earned − spent) and never lowers earned XP (R-XP-01), levels,
 * mastery, streaks or any metric. Cosmetics never affect selection, scoring,
 * feedback or what is sent to the model. Rewards are earned, not bought, and
 * stay owned once earned.
 */
import { z } from "zod";
import { CATALOG, DEFAULT_AVATAR, DEFAULT_BACKDROP, FREE_ITEM_IDS, itemById, type Earn, type ItemKind, type StoreItem } from "../store/catalog";
import { SKIN_TONES, type Look, type SkinTone } from "../sprites/look";
import type { BackdropId } from "../sprites/scenes";
import { addDays } from "./xp";

/** XP available to spend. Never negative. */
export const spendable = (earned: number, spent: number) => Math.max(0, earned - spent);

export interface RewardStats {
  longestStreak: number;
  unitsMastered: number;
  proSkills: number;
}

export function rewardEarned(e: Earn, s: RewardStats): boolean {
  if (e.type === "streak") return s.longestStreak >= e.days;
  if (e.type === "mastered") return s.unitsMastered >= e.units;
  return s.proSkills >= e.skills;
}

/** Progress toward a reward, for "3 of 7 days" labels. */
export function rewardProgress(e: Earn, s: RewardStats): { have: number; need: number } {
  if (e.type === "streak") return { have: Math.min(s.longestStreak, e.days), need: e.days };
  if (e.type === "mastered") return { have: Math.min(s.unitsMastered, e.units), need: e.units };
  return { have: Math.min(s.proSkills, e.skills), need: e.skills };
}

/** Rewards whose condition is met and that aren't owned yet. */
export function newlyEarned(stats: RewardStats, owned: Set<string>): StoreItem[] {
  return CATALOG.filter((i) => i.earn && !owned.has(i.id) && rewardEarned(i.earn, stats));
}

/** Longest run of consecutive local dates (YYYY-MM-DD). */
export function longestStreak(dates: string[]): number {
  const set = new Set(dates);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue;
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

export const ownedIds = (purchased: string[]) => new Set([...FREE_ITEM_IDS, ...purchased]);

export type PurchaseCheck =
  | { ok: true; item: StoreItem; price: number; balanceAfter: number }
  | { ok: false; reason: "unknown" | "owned" | "reward" | "insufficient"; message: string };

export function checkPurchase(itemId: string, ctx: { owned: Set<string>; balance: number }): PurchaseCheck {
  const item = itemById(itemId);
  if (!item) return { ok: false, reason: "unknown", message: "That item isn’t in the store." };
  if (ctx.owned.has(item.id)) return { ok: false, reason: "owned", message: "You already own this one." };
  if (item.price === null) return { ok: false, reason: "reward", message: "This one can’t be bought. Earn it by practicing." };
  if (ctx.balance < item.price) {
    const short = item.price - ctx.balance;
    return { ok: false, reason: "insufficient", message: `You need ${short} more XP. A couple more challenges will get you there.` };
  }
  return { ok: true, item, price: item.price, balanceAfter: ctx.balance - item.price };
}

// ---------------------------------------------------------------------------
// What the learner is wearing
// ---------------------------------------------------------------------------

export const EQUIP_SLOTS = ["avatar", "hat", "glasses", "held", "backdrop"] as const satisfies readonly ItemKind[];
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

export interface Equipped {
  avatar: string;
  skin: SkinTone;
  hat: string | null;
  glasses: string | null;
  held: string | null;
  backdrop: string;
}

export const DEFAULT_EQUIPPED: Equipped = { avatar: DEFAULT_AVATAR, skin: 1, hat: null, glasses: null, held: null, backdrop: DEFAULT_BACKDROP };

const equippedSchema = z
  .object({
    avatar: z.string().optional(),
    skin: z.number().int().min(0).max(SKIN_TONES.length - 1).optional(),
    hat: z.string().nullable().optional(),
    glasses: z.string().nullable().optional(),
    held: z.string().nullable().optional(),
    backdrop: z.string().optional(),
  })
  .passthrough();

/** Parse the stored JSON. Unknown or mismatched ids fall back to defaults, so a bad value can't break a page. */
export function parseEquipped(json: string | null | undefined): Equipped {
  let raw: unknown = {};
  try {
    raw = JSON.parse(json || "{}");
  } catch {
    raw = {};
  }
  const r = equippedSchema.safeParse(raw);
  const v = r.success ? r.data : {};
  const ofKind = (id: string | null | undefined, kind: ItemKind) => {
    const it = itemById(id ?? null);
    return it && it.kind === kind ? it.id : null;
  };
  return {
    avatar: ofKind(v.avatar, "avatar") ?? DEFAULT_EQUIPPED.avatar,
    skin: (v.skin ?? DEFAULT_EQUIPPED.skin) as SkinTone,
    hat: ofKind(v.hat, "hat"),
    glasses: ofKind(v.glasses, "glasses"),
    held: ofKind(v.held, "held"),
    backdrop: ofKind(v.backdrop, "backdrop") ?? DEFAULT_EQUIPPED.backdrop,
  };
}

export type EquipCheck = { ok: true; next: Equipped } | { ok: false; message: string };

/** Equip an owned item, or take one off (itemId null) for the optional slots. */
export function checkEquip(current: Equipped, slot: EquipSlot, itemId: string | null, owned: Set<string>): EquipCheck {
  if (itemId === null) {
    if (slot === "avatar" || slot === "backdrop") return { ok: false, message: "You always need one of these." };
    return { ok: true, next: { ...current, [slot]: null } };
  }
  const item = itemById(itemId);
  if (!item || item.kind !== slot) return { ok: false, message: "That item doesn’t go there." };
  if (!owned.has(item.id)) return { ok: false, message: "Get this item first, then you can wear it." };
  return { ok: true, next: { ...current, [slot]: item.id } };
}

export function withSkin(current: Equipped, skin: number): Equipped | null {
  if (!Number.isInteger(skin) || skin < 0 || skin >= SKIN_TONES.length) return null;
  return { ...current, skin: skin as SkinTone };
}

/** Turn what's equipped into a drawable Look. An equipped hat or item replaces the avatar's own. */
export function lookFor(e: Equipped): Look {
  const av = itemById(e.avatar);
  const base = av && av.kind === "avatar" ? av.look : (itemById(DEFAULT_AVATAR) as Extract<StoreItem, { kind: "avatar" }>).look;
  const hat = itemById(e.hat);
  const gl = itemById(e.glasses);
  const held = itemById(e.held);
  return {
    ...base,
    skin: e.skin,
    hat: hat?.kind === "hat" ? hat.hat : base.hat,
    glasses: gl?.kind === "glasses" ? gl.glasses : base.glasses,
    held: held?.kind === "held" ? held.held : base.held,
  };
}

export function backdropFor(e: Equipped): BackdropId {
  const b = itemById(e.backdrop);
  return b?.kind === "backdrop" ? b.backdrop : "office";
}
