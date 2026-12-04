import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
      "server-only": path.resolve(import.meta.dirname, "tests/helpers/empty.ts"),
    },
  },
  css: { postcss: {} },
  // Same JSX runtime as Next.js, so components can render in unit tests.
  esbuild: { jsx: "automatic" },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/helpers/global-setup.ts"],
    fileParallelism: false,
    env: {
      DATABASE_URL: "file:./test.db",
      PILOT_ACCESS_CODE: "test-code",
      SESSION_SECRET: "test-secret-test-secret-test-secret",
      SERVE_DRAFT_CONTENT: "true",
      NODE_ENV: "test",
      ANTHROPIC_API_KEY: "",
    },
  },
});
