import { prisma } from "@/lib/db";
import { getContent } from "@/lib/content/load";
import type { Template } from "@/lib/content/schema";
import { logEvent } from "@/lib/events";
import type { Deps } from "@/lib/services/game";
import { saveRatings, saveSkills } from "@/lib/services/setup";
import { submitBaseline } from "@/lib/services/standard";
import { failingModel } from "./mock-model";
import { makeLearner } from "./db";

export const deps = (over: Partial<Deps> = {}): Deps => ({ model: failingModel, log: logEvent, random: Math.random, now: () => new Date(), ...over });

/** A learner who finished setup with the given skills (baseline: all "b" answers → mid scores). */
export async function readyLearner(skills = ["comm", "prio", "meet", "mist"], over: Record<string, string> = {}, dailyTime = 10) {
  const id = await makeLearner(over);
  await saveSkills(id, skills);
  await saveRatings(id, { confidence: Object.fromEntries(skills.map((s) => [s, 3])), dailyTime, preferredFormat: "mixed" });
  const answers = Object.fromEntries(getContent().baseline.filter((b) => skills.includes(b.skill)).map((b) => [b.id, "b"]));
  const r = await submitBaseline(id, answers);
  if (!r.ok) throw new Error(r.error);
  return id;
}

/** The best response for a template, or a deliberately weaker one. */
export function responseFor(t: Template, quality: "best" | "worst" = "best"): unknown {
  if (t.format === "mc") return quality === "best" ? t.best : [...t.options].sort((a, b) => a.pts - b.pts)[0].id;
  if (t.format === "order") return quality === "best" ? t.correct : [...t.correct].reverse();
  if (t.format === "build") {
    if (quality === "best") return t.blanks.map((b) => b.best);
    // The weakest distinct tile for each part.
    const used = new Set<string>();
    return t.blanks.map((b) => {
      const pick = [...t.tiles].filter((x) => !used.has(x.id)).sort((x, y) => (b.pts[x.id] ?? 0) - (b.pts[y.id] ?? 0))[0].id;
      used.add(pick);
      return pick;
    });
  }
  return t.steps.map((s) => (quality === "best" ? s.best : [...s.options].sort((a, b) => a.pts - b.pts)[0].id));
}

export async function templateOf(scenarioId: string) {
  const si = await prisma.scenarioInstance.findUniqueOrThrow({ where: { id: scenarioId } });
  return getContent().templates.find((t) => t.id === si.templateId)!;
}
