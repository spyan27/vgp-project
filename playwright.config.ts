import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (CLAUDE.md §11). Runs its own dev server on port 3100 with
 * a throwaway SQLite db and no API key, so every AI step uses the
 * deterministic fallback and runs are reproducible.
 */
const env = {
  DATABASE_URL: "file:./e2e.db",
  PILOT_ACCESS_CODE: "e2e-code",
  SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-e2e",
  SERVE_DRAFT_CONTENT: "true",
  SETUP_ENABLED: "true", // the sign-up and setup screens are retired by default; the e2e suite still covers them
  ANTHROPIC_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: ".next-e2e",
};

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100", ...devices["iPhone 13"], browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    // The e2e db is a throwaway file: delete it so each run starts clean, then recreate it.
    command: "rm -f prisma/e2e.db prisma/e2e.db-journal && npx prisma db push --skip-generate && npx next dev -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: false,
    timeout: 180_000,
    env,
  },
});
