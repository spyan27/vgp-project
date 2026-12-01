/**
 * Runs once when the Next.js server starts. Validates /content and refuses to
 * start if it is invalid (CLAUDE.md §4, §7). Node-only code lives in
 * instrumentation-node.ts so the edge bundle never sees node:fs.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
