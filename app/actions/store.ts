"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { EQUIP_SLOTS, type EquipSlot } from "@/lib/engine/store";
import { beginAfterScene } from "@/lib/services/scenes";
import { buyItem, equipItem, grantDemoStoreXp, setCutscenes, setSkinTone, type BuyResult } from "@/lib/services/store";
import { currentUserId } from "@/lib/session";

async function uid() {
  const id = await currentUserId();
  if (!id) redirect("/");
  return id;
}

export async function buyAction(itemId: string): Promise<BuyResult> {
  const r = await buyItem(await uid(), String(itemId));
  revalidatePath("/store");
  return r;
}

export async function equipAction(slot: string, itemId: string | null): Promise<{ ok: boolean; message?: string }> {
  if (!(EQUIP_SLOTS as readonly string[]).includes(slot)) return { ok: false, message: "That item doesn’t go there." };
  const r = await equipItem(await uid(), slot as EquipSlot, itemId === null ? null : String(itemId));
  revalidatePath("/store");
  return r;
}

export async function skinToneAction(skin: number) {
  const r = await setSkinTone(await uid(), Number(skin));
  revalidatePath("/store");
  return r;
}

export async function cutscenesAction(f: FormData): Promise<void> {
  await setCutscenes(await uid(), f.get("on") === "true");
  revalidatePath("/profile");
}

/** Start the challenge timer once the cutscene ends (R-RESP-01). */
export async function beginAfterSceneAction(scenarioId: string, skipped: boolean) {
  return beginAfterScene(await uid(), String(scenarioId), Boolean(skipped));
}

/** Demo tools: spendable XP for showing the store live. Earned XP is untouched (R-XP-01). */
export async function demoStoreXpAction(): Promise<void> {
  const id = await uid();
  const u = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!u.isDemo && process.env.NODE_ENV === "production") redirect("/profile");
  await grantDemoStoreXp(id);
  redirect("/store");
}
