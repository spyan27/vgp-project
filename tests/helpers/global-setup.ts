import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Fresh SQLite test database for every `npm test` run. The test db is a
 * throwaway file (prisma/test.db), separate from the dev db, so it is deleted
 * and recreated instead of using `prisma db push --force-reset`.
 */
export default function setup() {
  for (const f of ["test.db", "test.db-journal"]) fs.rmSync(path.join(process.cwd(), "prisma", f), { force: true });
  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: "file:./test.db", PRISMA_HIDE_UPDATE_MESSAGE: "1" },
    stdio: "ignore",
  });
}
