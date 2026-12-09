import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { passCutscene } from "./helpers";

/**
 * Module 21, "Build a reply" (CLAUDE.md §14): fill each part of a message from
 * a tile bank by keyboard alone, by tap, and by an optional mouse drag; the
 * key scores it (R-SCORE-01) and the sheet shows each part (R-EXPL-01).
 * Daniel's favorite format is set to Build a reply so Meetings at Applied
 * serves M7 (R-SEL-03), a note to self with no cutscene.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function scan(page: Page, name: string) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), `${name} axe violations`).toEqual([]);
}

async function openBuild(page: Page) {
  await page.goto("/play/new?skill=meet&level=1");
  await page.waitForURL((u) => /^\/play\/(?!new$)[^/]+$/.test(u.pathname));
  await passCutscene(page);
  await expect(page.getByText(/Build a reply/).first()).toBeVisible();
}

const reply = (page: Page) => page.getByRole("list", { name: "Your reply" });
const bank = (page: Page) => page.getByRole("group", { name: /Tap a tile to fill|All parts filled/ });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);
  await page.goto("/profile");
  await page.getByLabel("Favorite format").selectOption("build");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
});

test.afterEach(async ({ page }) => {
  // Leave Daniel as the seed made him for the other tests.
  await page.goto("/profile");
  await page.getByRole("button", { name: "Reset this demo learner" }).click();
  await page.waitForURL(/\/learn/);
});

test("R-A11Y-01 R-RESP-01 R-SCORE-01: Build a reply works by keyboard alone; Check waits for every part; the key scores it", async ({ page }) => {
  await openBuild(page);
  await scan(page, "build, empty");
  const check = page.getByRole("button", { name: "Check", exact: true });
  await expect(check).toBeDisabled();
  const parts = reply(page).getByRole("button");
  const n = await parts.count();
  expect(n).toBeGreaterThanOrEqual(3);
  await expect(parts.first()).toHaveAccessibleName(/: empty\. The next tile goes here\./);

  // Keyboard only: focus the first tile and press Enter for each part. Focus stays in the bank.
  await bank(page).getByRole("button").first().focus();
  for (let i = 0; i < n; i++) {
    await page.keyboard.press("Enter");
    await expect(bank(page).locator("button:focus")).toHaveCount(1);
  }
  for (let i = 0; i < n; i++) await expect(parts.nth(i)).toHaveAccessibleName(/Tap to take it out\./);
  await expect(page.getByText("All parts filled. Tap a part to change it.")).toBeVisible();
  // Scan from the top: wherever the page stops, a tile half under the sticky Check bar reads to axe as a small target.
  await page.evaluate(() => window.scrollTo(0, 0));
  await scan(page, "build, filled");

  // Take one tile out by keyboard: Check turns off, and the emptied part is next to fill.
  await parts.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(check).toBeDisabled();
  await expect(parts.nth(1)).toHaveAccessibleName(/: empty\. The next tile goes here\./);
  await bank(page).getByRole("button").first().focus();
  await page.keyboard.press("Enter");
  await expect(check).toBeEnabled();

  await check.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Continue" }) });
  await expect(sheet.getByLabel(/^Score \d+ out of 10$/)).toBeVisible();
  await expect(sheet.getByText(/Right: every part of your reply is the best fit\.|\d of \d parts are the best fit\./)).toBeVisible();
  await expect(sheet.getByText("The pattern")).toBeVisible();
  await scan(page, "build feedback");
  await sheet.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
});

test("R-A11Y-01: a mouse drag onto a part places a tile, near an edge the page scrolls, and a drag onto the bank takes it out", async ({ page }) => {
  await openBuild(page);
  const parts = reply(page).getByRole("button");
  const h = page.viewportSize()!.height;

  // Drag a tile onto the third part with the mouse.
  const tile = bank(page).getByRole("button").last();
  const text = (await tile.textContent())!.trim();
  await tile.scrollIntoViewIfNeeded();
  const a = (await tile.boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 15);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + 5, { steps: 3 });
  // Holding near the top edge scrolls the page up to the part.
  const target = page.locator('[data-drop="blank:2"]');
  await page.mouse.move(200, 15, { steps: 5 });
  await expect(async () => expect((await target.boundingBox())!.y).toBeGreaterThan(140)).toPass({ timeout: 5000 });
  await page.mouse.move(200, h / 2, { steps: 2 });
  await page.waitForTimeout(100);
  const b = (await target.boundingBox())!;
  await page.mouse.move(b.x + 30, b.y + 15, { steps: 4 });
  await page.mouse.up();
  await expect(parts.nth(2)).toHaveText(text);

  // Dragging it back onto the bank takes it out again.
  const placed = parts.nth(2);
  await placed.scrollIntoViewIfNeeded();
  const p = (await placed.boundingBox())!;
  await page.mouse.move(p.x + 20, p.y + 15);
  await page.mouse.down();
  await page.mouse.move(p.x + 40, p.y + 30, { steps: 3 });
  // Holding near the bottom edge scrolls down to the bank; drop on a tile in it.
  const bankTile = bank(page).getByRole("button").first();
  await page.mouse.move(200, h - 10, { steps: 5 });
  await expect(async () => expect((await bankTile.boundingBox())!.y).toBeLessThan(h / 2)).toPass({ timeout: 8000 });
  await page.mouse.move(200, h / 2, { steps: 2 });
  await page.waitForTimeout(100);
  const k = (await bankTile.boundingBox())!;
  await page.mouse.move(k.x + 20, k.y + k.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(parts.nth(2)).toHaveAccessibleName(/: empty/);
});
