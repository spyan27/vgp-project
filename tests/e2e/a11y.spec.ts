import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { passCutscene } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: import("@playwright/test").Page, name: string) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s) — ${v.help} — ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${n.failureSummary?.split("\n").slice(1).join(" ") ?? ""}`).join(" | ")}`);
  expect(summary, `${name} axe violations`).toEqual([]);
}

test("R-A11Y-01: WCAG 2.2 AA automated scan of the main screens (light and dark)", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/");
    await scan(page, `${scheme} welcome`);
    await page.goto("/signup");
    await scan(page, `${scheme} sign-up`);
  }
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/learn");
    await scan(page, `${scheme} learn`);
    await page.goto("/progress");
    await scan(page, `${scheme} progress`);
    await page.goto("/profile");
    await scan(page, `${scheme} profile`);
    await page.goto("/store");
    await scan(page, `${scheme} store`);
    await page.goto("/play/start");
    await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
    if (await page.getByRole("button", { name: "Start", exact: true }).isVisible()) await scan(page, `${scheme} cutscene`);
    await passCutscene(page);
    await expect(page.getByRole("button", { name: /^(Check|Continue)$/ })).toBeVisible();
    await scan(page, `${scheme} challenge`);
  }
});

test("R-A11Y-01: no horizontal scroll at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);
  for (const path of ["/learn", "/progress", "/store", "/profile"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("R-A11Y-01 R-EXPL-01: WCAG 2.2 AA scan of the feedback sheet with the writing-style note, light and dark", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/play/start");
    await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
    await passCutscene(page);
    await page.getByRole("radio", { name: /wrong figures again/ }).click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByText("For your writing:").first()).toBeVisible();
    await scan(page, `${scheme} feedback with note`);
    // Fresh state for the next scheme.
    await page.goto("/profile");
    await page.getByRole("button", { name: "Reset this demo learner" }).click();
    await page.waitForURL(/\/learn/);
  }
});
