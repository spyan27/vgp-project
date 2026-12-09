import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { answerAndScore, passCutscene } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function scan(page: import("@playwright/test").Page, name: string) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`), `${name} axe violations`).toEqual([]);
}

test("TC-MIX-05 R-SEL-04 R-LVL-01 R-A11Y-01: a full Mix round from the tab, with a reload mid-round, ends on the round summary", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in as Daniel" }).click();
  await page.waitForURL(/\/learn/);

  // The Mix tab sits between Learn and Progress.
  const tabs = page.getByRole("navigation", { name: "Main" }).getByRole("link");
  await expect(tabs).toHaveText(["Learn", "Mix", "Progress", "Store", "Profile"]);
  await tabs.filter({ hasText: "Mix" }).click();
  await page.waitForURL(/\/mix$/);
  await expect(page.getByRole("heading", { name: "Mix", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mix" })).toHaveAttribute("aria-current", "page");
  for (const s of ["Communication", "Prioritization", "Meetings", "Handling mistakes"]) await expect(page.getByText(s, { exact: true })).toBeVisible();
  await scan(page, "mix tab");

  await page.getByRole("link", { name: "Start a round" }).click();
  const skills: string[] = [];
  let previous = "";
  for (let i = 1; i <= 5; i++) {
    // Wait for this challenge's own page: the previous challenge's URL matches the same pattern,
    // so without the check a level-up's "Keep practicing" would let the test read the old page.
    await page.waitForURL((u) => /^\/play\/(?!new$)[^/]+$/.test(u.pathname) && u.pathname !== previous);
    previous = new URL(page.url()).pathname;
    await passCutscene(page);
    // The challenge's eyebrow names its skill: "Communication · Applied · Pick a reply".
    await expect(page.getByText(/· (Foundations|Applied|Pro) ·/).first()).toBeVisible();
    skills.push(((await page.getByText(/· (Foundations|Applied|Pro) ·/).first().textContent()) ?? "").split("·")[0].trim().toLowerCase());
    await expect(page.getByRole("link", { name: "Close challenge and go back to Mix" })).toBeVisible();
    await answerAndScore(page);
    await expect(page.getByText(`Mix round: ${i} of 5 done`)).toBeVisible();
    // A level-up comes first (R-LVL-01): the XP screen shows a single Continue, then the learner chooses.
    const levelUp = page.getByRole("button", { name: "Continue", exact: true });
    const next = page.getByRole("button", { name: i < 5 ? `Next in mix (${i + 1} of 5)` : "See round summary" });
    await expect(levelUp.or(next)).toBeVisible();
    if (await levelUp.isVisible()) {
      await levelUp.click();
      await page.getByRole("button", { name: "Keep practicing" }).click();
    } else {
      await expect(page.getByRole("button", { name: "Back to Mix" })).toBeVisible();
      if (i === 2) {
        // Reload mid-round: the Mix tab picks the round up where it was.
        await page.goto("/mix");
        await expect(page.getByText("Mix round: 2 of 5 done")).toBeVisible();
        await page.getByRole("link", { name: "Continue round (3 of 5)" }).click();
        continue;
      }
      await next.click();
    }
  }
  for (let i = 1; i < skills.length; i++) expect(skills[i], `challenge ${i + 1}`).not.toBe(skills[i - 1]);

  await page.waitForURL(/\/mix\/round\//);
  await expect(page.getByRole("heading", { name: "Round complete" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Challenges in this round" }).getByRole("listitem")).toHaveCount(5);
  await scan(page, "round summary");

  // The tab now offers a new round and the last one.
  await page.goto("/mix");
  await expect(page.getByRole("link", { name: "Start a round" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See your last round" })).toBeVisible();

  // Leave Daniel as the seed made him for the other tests.
  await page.goto("/profile");
  await page.getByRole("button", { name: "Reset this demo learner" }).click();
  await page.waitForURL(/\/learn/);
});
