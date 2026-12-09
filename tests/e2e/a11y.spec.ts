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

test("R-A11Y-01 R-PERF-01: 'Writing your scenario' plays one of the mascot's three loops, and a still frame under reduced motion", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);
  // Server-rendered, so with scripts off the screen stays up (the start never fires) and we can inspect it.
  const still = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const p = await still.newPage();
  const seen = new Set<string>();
  for (let i = 0; i < 9; i++) {
    await p.goto("/play/new");
    await expect(p.getByRole("heading", { name: "Writing your scenario…" })).toBeVisible();
    const anim = await p.locator("svg.capy-anim").getAttribute("data-anim");
    expect(["tie", "type", "coffee"]).toContain(anim);
    seen.add(anim!);
  }
  // Picked at random per visit: 9 visits all landing on one loop has odds of 1 in 6,561.
  expect(seen.size).toBeGreaterThan(1);

  // Motion allowed: the slots animate and the still frame is hidden, so one picture shows at a time.
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto("/play/new");
  const slot = p.locator("svg.capy-anim .capy-slot").first();
  await expect(slot).toHaveCSS("animation-name", "capy-slot");
  await expect(p.locator("svg.capy-anim .capy-still")).toHaveCSS("display", "none");

  // Reduced motion: no slot is shown, only the still frame.
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/play/new");
  await expect(p.locator("svg.capy-anim .capy-slot").first()).toHaveCSS("display", "none");
  await expect(p.locator("svg.capy-anim .capy-still")).not.toHaveCSS("display", "none");
  await still.close();

  // axe needs scripts, so scan the real server HTML with the app's own scripts stripped (the screen then stays up).
  const scanCtx = await browser.newContext({ storageState: await page.context().storageState() });
  const s = await scanCtx.newPage();
  await s.route("**/play/new", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/<script\b[\s\S]*?<\/script>/g, "") });
  });
  for (const motion of ["no-preference", "reduce"] as const) {
    await s.emulateMedia({ reducedMotion: motion });
    await s.goto("/play/new");
    await expect(s.locator("svg.capy-anim")).toBeVisible();
    await scan(s, `writing your scenario (${motion})`);
  }
  await scanCtx.close();

  // With scripts on, the screen doesn't wait for a loop to finish: the challenge opens as soon as it's ready.
  const t0 = Date.now();
  await page.goto("/play/new");
  await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
  // Loose bound: the dev server may compile the challenge page on first visit.
  expect(Date.now() - t0).toBeLessThan(10_000);
});
