/** `npm run db:seed` — creates (or resets) the demo learner (CLAUDE.md §14). */
import { PrismaClient } from "@prisma/client";
import { loadContentFrom, CONTENT_DIR } from "../lib/content/load";
import { resetDemoLearner } from "../lib/demo";

async function main() {
  const prisma = new PrismaClient();
  const id = await resetDemoLearner(prisma, loadContentFrom(CONTENT_DIR));
  console.log(`Demo learner ready: Alex (${id}).`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
