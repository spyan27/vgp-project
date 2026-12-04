import { expect, test } from "@playwright/test";
import { db } from "./helpers";

test("R-STORE-01 R-XP-01: buy and wear an avatar in the XP store; earned XP and levels stay the same", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  const prisma = db();
  const demo = await prisma.user.findUniqueOrThrow({ where: { email: "demo@unwritten.local" }, include: { skills: true } });

  await page.getByRole("link", { name: "Store" }).click();
  await expect(page.getByRole("heading", { name: "Store" })).toBeVisible();
  // Not enough XP yet: the buy button says how much more is needed.
  await page.getByRole("button", { name: /^Coffee Run/ }).click();
  await expect(page.getByRole("button", { name: /Need 300 XP/ })).toBeDisabled();

  await page.goto("/profile");
  await page.getByRole("button", { name: "Add 1,500 store XP" }).click();
  await expect(page.getByRole("heading", { name: "Store" })).toBeVisible();
  await page.getByRole("button", { name: /^Coffee Run/ }).click();
  await expect(page.getByText("Trying on")).toBeVisible();
  await page.getByRole("button", { name: "Buy", exact: true }).click();
  await page.getByRole("button", { name: "Spend 300 XP" }).click();
  await expect(page.getByRole("heading", { name: "It’s yours!" })).toBeVisible();
  await page.getByRole("button", { name: "Wear it now" }).click();
  await expect(page.getByRole("button", { name: /^Coffee Run.*wearing/i })).toBeVisible();

  const after = await prisma.user.findUniqueOrThrow({ where: { id: demo.id }, include: { skills: true } });
  expect(after.xp).toBe(demo.xp);
  expect(after.skills.map((s) => [s.skill, s.currentLevel, s.unlockedLevel])).toEqual(demo.skills.map((s) => [s.skill, s.currentLevel, s.unlockedLevel]));
  expect(JSON.parse(after.look).avatar).toBe("av-coffee");
  expect(await prisma.event.count({ where: { userId: demo.id, step: "store", ruleId: "R-STORE-01" } })).toBeGreaterThan(0);
  await prisma.$disconnect();
});

test("cutscene: plays before a high-stakes challenge, can be skipped, the timer starts at 2:00 on Start, and a reload neither replays it nor resets the timer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  // The demo learner starts Communication at Applied: C3 (high stakes) and C5 (branching) both get a scene.
  await page.goto("/play/start?skill=comm&level=1");
  await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveText(/^(2:00|1:59)$/);
  const prisma = db();
  const ev = await prisma.event.findFirst({ where: { step: "s5", payload: { contains: "timerStarted" } }, orderBy: { createdAt: "desc" } });
  expect(ev?.ruleId).toBe("R-RESP-01");
  await prisma.$disconnect();
  // R-RESP-01: a reload goes straight back to the question, with no scene and no fresh 2:00.
  await page.waitForTimeout(2500);
  await page.reload();
  await expect(page.getByRole("button", { name: "Check" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("timer")).not.toHaveText("2:00");
});

test("R-A11Y-01: WCAG 2.2 AA scan of the store, a purchase dialog and a cutscene (light and dark)", async ({ page }) => {
  const AxeBuilder = (await import("@axe-core/playwright")).default;
  const scan = async (name: string) => {
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), `${name} axe violations`).toEqual([]);
  };
  await page.goto("/");
  await page.getByRole("button", { name: "Skip setup: use the demo learner" }).click();
  await page.waitForURL(/\/learn/);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Add 1,500 store XP" }).click();
  await expect(page.getByRole("heading", { name: "Store" })).toBeVisible();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/store");
    await scan(`${scheme} store`);
    for (const tab of ["Hats", "Backdrops"]) {
      await page.getByRole("tab", { name: tab }).click();
      await scan(`${scheme} store ${tab}`);
    }
    await page.getByRole("button", { name: /^Rooftop Sunset/ }).click();
    await page.getByRole("button", { name: "Buy", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Get Rooftop Sunset/ })).toBeVisible();
    await scan(`${scheme} buy dialog`);
    await page.getByRole("button", { name: "Not now" }).click();
    await page.goto("/play/start?skill=comm&level=1");
    await page.waitForURL(/\/play\/(?!new\b)[^/?]+$/);
    await expect(page.getByRole("button", { name: "Start", exact: true })).toBeEnabled();
    await scan(`${scheme} cutscene`);
  }
});
