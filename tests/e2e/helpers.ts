import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

export const db = () => new PrismaClient({ datasourceUrl: "file:./e2e.db" });

export async function signUp(page: Page, opts: { name?: string; email?: string; skills?: string[]; format?: string; goals?: string } = {}) {
  const email = opts.email ?? `e2e${Date.now()}${Math.floor(Math.random() * 1e4)}@example.com`;
  await page.goto("/");
  await page.getByRole("link", { name: "Get started" }).click();
  await page.getByLabel("First name").fill(opts.name ?? "Riley");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Pilot access code").fill("e2e-code");
  await page.getByLabel("Team").selectOption("Finance");
  if (opts.goals) await page.getByLabel(/What do you want to get better at/).fill(opts.goals);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "What do you want to practice?" })).toBeVisible();
  for (const s of opts.skills ?? ["Communication", "Prioritization", "Meetings", "Handling mistakes"]) await page.getByText(s, { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How confident are you?" })).toBeVisible();
  for (const group of await page.locator("fieldset").all()) {
    const legend = (await group.locator("legend").textContent()) ?? "";
    if (["Communication", "Prioritization", "Meetings", "Handling mistakes"].includes(legend)) await group.getByText("3", { exact: true }).click();
  }
  if (opts.format) await page.getByText(opts.format, { exact: true }).click();
  await page.getByRole("button", { name: "Start the quick test" }).click();
  return email;
}

export async function takeBaseline(page: Page) {
  for (;;) {
    await expect(page.getByText(/Quick test ·/)).toBeVisible();
    await page.getByRole("radio").first().click();
    const btn = page.getByRole("button", { name: /Next question|See my results/ });
    const last = (await btn.textContent())?.includes("See my results");
    await btn.click();
    if (last) break;
  }
  await expect(page.getByRole("heading", { name: "Here’s where you’re starting." })).toBeVisible();
}

/** If a cutscene opens before the challenge, skip it and tap Start (the timer starts then, R-RESP-01). */
export async function passCutscene(page: Page) {
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  const start = page.getByRole("button", { name: "Start", exact: true });
  const ready = page.getByRole("button", { name: /^(Check|Continue)$/ });
  await Promise.race([skip.waitFor(), start.waitFor(), ready.waitFor()]);
  // Under reduced motion the first painted frame shows Skip, then the scene jumps to its final
  // frame with Start, so the button seen first may be gone a moment later. Keep tapping whichever
  // is showing until the challenge itself is on screen.
  await expect(async () => {
    if (await ready.isVisible()) return;
    if (await skip.isVisible()) await skip.click({ timeout: 1000 });
    if (await start.isVisible()) await start.click({ timeout: 1000 });
    await expect(ready).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
}

/** Answer whatever challenge is on screen (first option / tiles in bank order) and go on to the XP screen. */
export async function answerAndScore(page: Page) {
  await passCutscene(page);
  await expect(page.getByRole("button", { name: /^(Check|Continue)$/ })).toBeVisible();
  const label = (await page.getByText(/Pick a reply|Put in order|Build a reply|Branching, step/).first().textContent()) ?? "";
  if (label.includes("Build a reply")) {
    // Each tap fills the highlighted part; the bank label names it until every part is full.
    const bank = page.getByRole("group", { name: /Tap a tile to fill/ });
    while (await bank.isVisible()) await bank.getByRole("button").first().click();
  } else if (label.includes("Put in order")) {
    const bank = page.getByRole("group", { name: /Tap to place next|All placed/ });
    while ((await bank.getByRole("button").count()) > 0) await bank.getByRole("button").first().click();
  } else if (label.includes("Branching")) {
    await page.getByRole("radio").first().click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("What happened next")).toBeVisible();
    await page.getByRole("radio").first().click();
  } else {
    await page.getByRole("radio").first().click();
  }
  await page.getByRole("button", { name: "Check", exact: true }).click();
  const sheet = page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Continue" }) });
  await expect(sheet.getByLabel(/^Score \d+ out of 10$/)).toBeVisible();
  await sheet.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
}

/** Answer whatever challenge is on screen (first option / tiles in bank order) and go back to the path. */
export async function playOne(page: Page) {
  await answerAndScore(page);
  // The XP screen offers "Next challenge" and "Back to the path"; the celebration (a level-up) has only "Continue".
  await page.getByRole("button", { name: /^(Back to the path|Continue)$/ }).click();
  const keep = page.getByRole("button", { name: "Keep practicing" });
  const proDone = page.getByRole("heading", { name: "Pro mastered!" });
  await Promise.race([page.waitForURL(/\/learn/), keep.waitFor(), proDone.waitFor()]);
  if (await keep.isVisible()) await keep.click();
  if (await proDone.isVisible()) await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/learn/);
}
