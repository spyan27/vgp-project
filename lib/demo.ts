/**
 * Demo learner (CLAUDE.md §14). A normal learner record that has finished
 * setup and the baseline. Scores come from the real key and R-BASE-01 rules.
 */
import type { PrismaClient } from "@prisma/client";
import type { Content } from "./content/load";
import type { Skill } from "./content/schema";
import { confidenceGap, scoreStandard, startLevelFor } from "./engine/baseline";
import { buildEvent } from "./events";
import { toJson } from "./json";

export const DEMO_EMAIL = "demo@unwritten.local";

/** The demo learner's setup answers: confidence and baseline choice per skill. */
export const DEMO_SETUP: Record<Skill, { confidence: number; choice: string }> = {
  comm: { confidence: 4, choice: "a" }, // 10 → Applied
  prio: { confidence: 3, choice: "b" }, // 5 → Foundations
  meet: { confidence: 3, choice: "b" }, // 6 → Foundations
  mist: { confidence: 4, choice: "c" }, // 3 → Foundations (weakest)
};

/** Delete and recreate the demo learner. Returns the new user id. */
export async function resetDemoLearner(prisma: PrismaClient, content: Content): Promise<string> {
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  const user = await prisma.user.create({
    data: {
      firstName: "Alex",
      email: DEMO_EMAIL,
      role: "Intern",
      teamType: "Marketing",
      dailyTime: 10,
      preferredFormat: "mixed",
      timezone: "America/New_York",
      setupStage: "done",
      isDemo: true,
    },
  });
  for (const skill of Object.keys(DEMO_SETUP) as Skill[]) {
    const { confidence, choice } = DEMO_SETUP[skill];
    const item = content.baseline.find((b) => b.skill === skill);
    if (!item) throw new Error(`No baseline item for ${skill}`);
    const score = scoreStandard(item.options, choice);
    const level = startLevelFor(score);
    const gap = confidenceGap(confidence, score);
    await prisma.skillState.create({
      data: { userId: user.id, skill, confidence, baselineScore: score, startLevel: level, currentLevel: level, unlockedLevel: level, confidenceGap: gap },
    });
    await prisma.attempt.create({
      data: { userId: user.id, templateId: item.id, contentVersion: content.version, skill, level: 0, format: "mc", response: toJson(choice), score, kind: "baseline" },
    });
    await prisma.event.create({
      data: buildEvent({ userId: user.id, step: "s2b", tag: "RULE", ruleId: "R-BASE-01", payload: { seeded: true, skill, itemId: item.id, score, startLevel: level, confidence, gap } }),
    });
  }
  await prisma.event.create({
    data: buildEvent({ userId: user.id, step: "system", tag: "INPUT", payload: { seeded: "demo learner", contentVersion: content.version } }),
  });
  return user.id;
}

/** The demo learner's id, creating it if it does not exist yet. */
export async function ensureDemoLearner(prisma: PrismaClient, content: Content): Promise<string> {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  return existing ? existing.id : resetDemoLearner(prisma, content);
}
