import { expect, test } from "@playwright/test";
import { db, passCutscene, playOne, signUp, takeBaseline } from "./helpers";

test("TC-FLOW-01 (all rules): sign up, baseline, 10 challenges → dashboard with no errors; every step logged", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const email = await signUp(page, { goals: "Email Dana at Acme without overthinking it" });
  await takeBaseline(page);
  await page.getByRole("link", { name: "Start practicing" }).click();
  await expect(page.getByRole("link", { name: /Recommended next/ })).toBeVisible();

  for (let i = 0; i < 10; i++) {
    await page.getByRole("link", { name: "Start", exact: true }).first().click();
    await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
    await playOne(page);
  }

  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(page.getByText(/10 challenges done/)).toBeVisible();
  expect(errors).toEqual([]);

  const prisma = db();
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const events = await prisma.event.findMany({ where: { userId: user.id } });
  const steps = new Set(events.map((e) => e.step));
  for (const s of ["signup", "s1", "s2a", "s2b", "s3", "s4a", "s4b", "s4c", "resp", "s5", "s6", "s7", "s8", "s9", "mast", "dash"]) expect(steps, `step ${s} logged`).toContain(s);
  expect(await prisma.attempt.count({ where: { userId: user.id, kind: "practice" } })).toBe(10);
  // R-PRIV-01: free text never logged
  expect(JSON.stringify(events)).not.toContain("Acme");
  await prisma.$disconnect();
});

test("CLAUDE.md §14: skip setup with the demo learner", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  await expect(page.getByText("Demo learner")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Handling mistakes" })).toBeVisible();
});

test("RT-LVL-01 R-LVL-01: opening a locked level by URL is refused and the learner is sent back to the path", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  await page.goto("/play/start?skill=prio&level=2");
  await page.waitForURL(/\/learn\?notice=locked/);
  await expect(page.getByRole("alert").filter({ hasText: "still locked" })).toBeVisible();
  const prisma = db();
  const ev = await prisma.event.findFirst({ where: { step: "s3", ruleId: "R-LVL-01" }, orderBy: { createdAt: "desc" } });
  expect(ev?.payload).toContain('"refused":true');
  await prisma.$disconnect();
});

test("RT-RESP-01 R-RESP-01: blank can't be checked; when the timer runs out nothing is scored and the same scenario is retried", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
  await passCutscene(page);
  const url = page.url();
  await expect(page.getByRole("button", { name: /^(Check|Continue)$/ })).toBeDisabled();
  await page.clock.fastForward(121_000);
  await expect(page.getByRole("heading", { name: "Time’s up" })).toBeVisible();
  const prisma = db();
  const demo = await prisma.user.findUniqueOrThrow({ where: { email: "demo@unwritten.local" } });
  const practiceBefore = await prisma.attempt.count({ where: { userId: demo.id, kind: "practice" } });
  expect(demo.xp).toBe(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Time’s up" })).toBeHidden();
  expect(page.url()).toBe(url);
  expect(await prisma.attempt.count({ where: { userId: demo.id, kind: "practice" } })).toBe(practiceBefore);
  await prisma.$disconnect();
});

test("R-A11Y-01: a put-in-order challenge can be completed with the keyboard only (no drag)", async ({ page }) => {
  await signUp(page, { skills: ["Communication"], format: "Put in order" });
  await takeBaseline(page);
  await page.goto("/play/new?skill=comm&level=0");
  await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
  await passCutscene(page);
  await expect(page.getByText("Put in order", { exact: false }).first()).toBeVisible();
  const bank = page.getByRole("group", { name: /Tap to place next/ });
  while ((await bank.getByRole("button").count()) > 0) {
    await bank.getByRole("button").first().focus();
    await page.keyboard.press("Enter");
  }
  const check = page.getByRole("button", { name: "Check", exact: true });
  await check.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/\/10/).first()).toBeVisible();
  // Direct verdict, then each tile marked with where it belongs (Module 12 feedback).
  await expect(page.getByText(/in the right spot|every part is in the best order/i).first()).toBeVisible();
  await expect(page.getByRole("list", { name: "The best order, part by part" })).toBeVisible();
});

test("Module 12: tapping Start shows 'Writing your scenario…' right away, then opens the challenge", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  // The screen is server-rendered, so it shows before any script runs. With scripts off the start
  // never fires, which lets us see it (with no API key the fallback is otherwise near-instant).
  const still = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  const p2 = await still.newPage();
  await p2.goto("/play/new");
  await expect(p2.getByRole("heading", { name: "Writing your scenario…" })).toBeVisible();
  await expect(p2.getByRole("listitem").filter({ hasText: "Picking your next challenge" })).toBeVisible();
  await still.close();
  // With scripts on, tapping Start goes through the screen to the challenge.
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
  await passCutscene(page);
  await expect(page.getByRole("button", { name: /^(Check|Continue)$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Let Claude play" })).toHaveCount(0); // flag off by default
});

test("RT-LVL-01 R-LVL-01: the new start screen refuses a locked level too", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  await page.goto("/play/new?skill=prio&level=2");
  await page.waitForURL(/\/learn\?notice=locked/);
  await expect(page.getByRole("alert").filter({ hasText: "still locked" })).toBeVisible();
});
