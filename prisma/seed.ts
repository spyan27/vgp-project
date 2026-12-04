/** `npm run db:seed` — creates (or resets) both demo learners, Daniel and Sofia (CLAUDE.md §14). */
import { PrismaClient } from "@prisma/client";
import { loadContentFrom, CONTENT_DIR } from "../lib/content/load";
import { DEMO_KEYS, DEMO_PROFILES, resetDemoLearner } from "../lib/demo";

async function main() {
  const prisma = new PrismaClient();
  const content = loadContentFrom(CONTENT_DIR);
  for (const key of DEMO_KEYS) {
    const id = await resetDemoLearner(prisma, content, key);
    console.log(`Demo learner ready: ${DEMO_PROFILES[key].firstName} (${id}).`);
  }
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
