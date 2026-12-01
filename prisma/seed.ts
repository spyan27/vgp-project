/**
 * `npm run db:seed` — creates (or resets) the demo learner (CLAUDE.md §14).
 * The demo learner has finished setup and the baseline, so the live demo can
 * start on the lesson path. Scores come from the real answer key and the real
 * R-BASE-01 rules, not hard-coded levels.
 */
import { PrismaClient } from "@prisma/client";
import { loadContentFrom, CONTENT_DIR } from "../lib/content/load";
import { confidenceGap, scoreStandard, startLevelFor } from "../lib/engine/baseline";
import { buildEvent } from "../lib/events";
import { toJson } from "../lib/json";
import type { Skill } from "../lib/content/schema";

export const DEMO_EMAIL = "demo@unwritten.local";

/** The demo learner's setup answers: chosen skills, confidence, and baseline choices. */
const DEMO_SETUP: Record<Skill, { confidence: number; choice: string }> = {
  comm: { confidence: 4, choice: "a" }, // 10 → Applied
  prio: { confidence: 3, choice: "b" }, // 5 → Foundations (weakest-ish)
  meet: { confidence: 3, choice: "b" }, // 6 → Foundations
  mist: { confidence: 4, choice: "c" }, // 3 → Foundations (weakest)
};

async function main() {
  const prisma = new PrismaClient();
  const content = loadContentFrom(CONTENT_DIR);

  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  const user = await prisma.user.create({
    data: {
      firstName: "Alex",
      email: DEMO_EMAIL,
      role: "Intern",
      teamType: "Marketing",
      writingGoals: null,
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
    await prisma.skillState.create({
      data: {
        userId: user.id,
        skill,
        confidence,
        baselineScore: score,
        startLevel: level,
        currentLevel: level,
        unlockedLevel: level,
        confidenceGap: confidenceGap(confidence, score),
      },
    });
    await prisma.attempt.create({
      data: {
        userId: user.id,
        templateId: item.id,
        contentVersion: content.version,
        skill,
        level: 0,
        format: "mc",
        response: toJson(choice),
        score,
        kind: "baseline",
      },
    });
    await prisma.event.create({
      data: buildEvent({
        userId: user.id,
        step: "s2b",
        tag: "RULE",
        ruleId: "R-BASE-01",
        payload: { seeded: true, skill, itemId: item.id, score, startLevel: level, confidence, gap: confidenceGap(confidence, score) },
      }),
    });
  }
  await prisma.event.create({
    data: buildEvent({ userId: user.id, step: "system", tag: "INPUT", payload: { seeded: "demo learner", contentVersion: content.version } }),
  });

  console.log(`Demo learner ready: ${user.firstName} (${user.id}).`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
