/**
 * `npm run metrics` — team-only success metrics export (CLAUDE.md §12).
 * Writes CSV files to metrics-out/<date>/. Demo learners are excluded unless
 * --include-demo is passed. No names or emails are written.
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { computeMetrics, toCsv } from "../lib/metrics";

async function main() {
  const includeDemo = process.argv.includes("--include-demo");
  const prisma = new PrismaClient();
  const users = await prisma.user.findMany({ where: includeDemo ? {} : { isDemo: false }, select: { id: true, pilotStartDate: true, isDemo: true } });
  const ids = users.map((u) => u.id);
  const [skills, attempts, scenarios, reports, events] = await Promise.all([
    prisma.skillState.findMany({ where: { userId: { in: ids } } }),
    // Attempts answered with "Let Claude play" (demo flag) are not learner evidence, so they are left out.
    prisma.attempt.findMany({ where: { userId: { in: ids }, answeredBy: "learner" }, include: { scenario: { select: { mode: true } } } }),
    prisma.scenarioInstance.findMany({ where: { userId: { in: ids } }, select: { source: true } }),
    prisma.report.findMany({ where: { userId: { in: ids } }, select: { attemptId: true } }),
    prisma.event.findMany({ where: { userId: { in: ids }, step: { in: ["s4b", "s7"] } }, select: { step: true, payload: true } }),
  ]);
  // Each attempt carries its scenario's mode (path or mix); baseline and assessment items have none.
  const rows = attempts.map(({ scenario, ...a }) => ({ ...a, mode: scenario?.mode }));
  const m = computeMetrics({ users, skills, attempts: rows, scenarios, reports, events });
  const dir = path.join(process.cwd(), "metrics-out", new Date().toISOString().slice(0, 10));
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, rows] of Object.entries(m)) fs.writeFileSync(path.join(dir, `${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}.csv`), toCsv(rows as Record<string, unknown>[]));
  console.log(`Metrics for ${users.length} learner(s)${includeDemo ? " (including demo)" : ""} written to ${path.relative(process.cwd(), dir)}/`);
  console.table(m.summary.map((s) => ({ objective: s.objective, metric: s.metric, value: s.value, target: s.target, met: s.met })));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
