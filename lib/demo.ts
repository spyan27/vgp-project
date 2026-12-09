/**
 * Demo learners (CLAUDE.md §14). Two seeded learners stand in for sign-up and
 * setup while those screens are retired:
 *
 *  - Daniel: clear, concise writing that can sound too blunt.
 *  - Sofia: empathetic writing that can sound too informal.
 *
 * Both are normal learner records that finished setup and the baseline (every
 * skill starts at Applied), and both arrive with a short practice history so
 * the selection engine has real scores to work from. Every score is produced
 * by the real answer key (R-SCORE-01), the baseline by R-BASE-01.
 */
import type { PrismaClient } from "@prisma/client";
import type { Content } from "./content/load";
import { SKILLS, type Skill, type Template, type WritingStyle } from "./content/schema";
import { confidenceGap, scoreStandard, startLevelFor } from "./engine/baseline";
import { scoreResponse, type LearnerResponse } from "./engine/scoring";
import { allowedValues, neededSlots, slotSignature } from "./engine/slots";
import { awardXp, localDate } from "./engine/xp";
import { buildEvent } from "./events";
import { toJson } from "./json";
import type { Equipped } from "./engine/store";
import { FREE_ITEM_IDS } from "./store/catalog";
import { dailyGoal } from "./types";

export const DEMO_KEYS = ["daniel", "sofia"] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];

/** One seeded practice attempt: the template, the key's option (or a search target) and how many days ago. */
interface SeedAttempt {
  skill: Skill;
  templateId: string;
  /** Option id for pick-a-reply templates; other formats are searched for `target`. */
  choice?: string;
  target?: number;
  daysAgo: number;
  /** Minutes after the day's first attempt, so order within a day is stable. */
  minute: number;
}

export interface DemoProfile {
  key: DemoKey;
  firstName: string;
  email: string;
  role: "Intern" | "Co-op" | "Entry-level";
  teamType: "Marketing" | "Finance" | "Operations" | "Tech" | "Other";
  blurb: string;
  /** Picks the coaching line on keyed options (CLAUDE.md §14): direct = clear but blunt, warm = kind but informal. */
  writingStyle: WritingStyle;
  /** What the avatar wears. Items that cost XP are seeded as owned at price 0, so no XP moves. */
  look: Equipped;
  confidence: Record<Skill, number>;
  attempts: SeedAttempt[];
}

/**
 * Other skills: three tries averaging 8 on one Applied template, so no unit is
 * mastered yet (R-MAST-01 needs 2 different templates). Communication: exactly
 * two tries, so its last-3 average is 5.5, the lowest, and the engine picks it
 * (R-SEL-01). The latest scored 4, so R-SEL-02 serves that template again.
 * A near-miss scores at most 7 (R-SCORE-01), so an 8 average takes two 7s and
 * one exact answer.
 */
const OTHER_SKILLS: SeedAttempt[] = (
  [
    // P2 is a pick-a-reply with options worth 10, 4, 3 and 0, so its three tries are 4, 10, 10.
    ["prio", "P2", [4, 10, 10]],
    // M2 and X2 are 4-tile orders: two near-misses (held at 7) and then the exact order.
    ["meet", "M2", [7, 7, 10]],
    ["mist", "X2", [7, 7, 10]],
  ] as const
).flatMap(([skill, templateId, targets], i) => targets.map((target, j) => ({ skill, templateId, target, daysAgo: [3, 2, 2][j], minute: i * 10 + j })));

export const DEMO_PROFILES: Record<DemoKey, DemoProfile> = {
  daniel: {
    key: "daniel",
    firstName: "Daniel",
    email: "daniel@unwritten.local",
    role: "Intern",
    teamType: "Marketing",
    blurb: "Clear and concise, but his messages can sound too blunt.",
    writingStyle: "direct",
    // Day One takes notes in every meeting; square frames and a clipboard say "means business".
    look: { avatar: "av-dayone", skin: 3, hat: null, glasses: "gl-square", held: "held-clipboard", backdrop: "bd-office" },
    confidence: { comm: 4, prio: 3, meet: 3, mist: 3 },
    attempts: [
      ...OTHER_SKILLS,
      // Professional Language 7, then Tone 4 (the correction that blamed a teammate).
      { skill: "comm", templateId: "C8", choice: "b", daysAgo: 1, minute: 0 },
      { skill: "comm", templateId: "C7", choice: "c", daysAgo: 1, minute: 20 },
    ],
  },
  sofia: {
    key: "sofia",
    firstName: "Sofia",
    email: "sofia@unwritten.local",
    role: "Entry-level",
    teamType: "Operations",
    blurb: "Warm and empathetic, but her wording can sound too informal.",
    writingStyle: "warm",
    // Fresh Start asks good questions early; a flower crown, an iced latte and the corner café say "approachable".
    look: { avatar: "av-fresh", skin: 2, hat: "hat-flowers", glasses: null, held: "held-coffee", backdrop: "bd-cafe" },
    confidence: { comm: 4, prio: 3, meet: 3, mist: 3 },
    attempts: [
      ...OTHER_SKILLS,
      // Tone 7, then Professional Language 4 (a warm client email with texting abbreviations).
      { skill: "comm", templateId: "C7", choice: "b", daysAgo: 1, minute: 0 },
      { skill: "comm", templateId: "C8", choice: "c", daysAgo: 1, minute: 20 },
    ],
  },
};

/** Email of the single demo learner that existed before two profiles; removed on seed. */
export const LEGACY_DEMO_EMAIL = "demo@unwritten.local";

export const isDemoKey = (k: unknown): k is DemoKey => typeof k === "string" && (DEMO_KEYS as readonly string[]).includes(k);

export function demoKeyForEmail(email: string): DemoKey | null {
  return DEMO_KEYS.find((k) => DEMO_PROFILES[k].email === email) ?? null;
}

/** A response to `t` whose key score is `target` (or the closest available). Deterministic. */
export function responseScoring(t: Template, target: number): { response: LearnerResponse; score: number } {
  const best = (cands: LearnerResponse[]) => {
    let pick = { response: cands[0], score: scoreResponse(t, cands[0]) };
    for (const c of cands) {
      const s = scoreResponse(t, c);
      if (Math.abs(s - target) < Math.abs(pick.score - target)) pick = { response: c, score: s };
    }
    return pick;
  };
  if (t.format === "mc") return best(t.options.map((o) => o.id));
  if (t.format === "branch") {
    const [a, b] = t.steps;
    return best(a.options.flatMap((x) => b.options.map((y) => [x.id, y.id] as [string, string])));
  }
  if (t.format === "build") {
    // Every way to fill the parts with distinct tiles.
    const fills = (xs: string[], k: number): string[][] => (k === 0 ? [[]] : xs.flatMap((x, i) => fills([...xs.slice(0, i), ...xs.slice(i + 1)], k - 1).map((p) => [x, ...p])));
    return best(fills(t.tiles.map((x) => x.id), t.blanks.length));
  }
  const perms = (xs: string[]): string[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  return best(perms(t.correct));
}

/** Delete and recreate one demo learner. Returns the new user id. */
export async function resetDemoLearner(prisma: PrismaClient, content: Content, key: DemoKey = "daniel", now = new Date()): Promise<string> {
  const p = DEMO_PROFILES[key];
  const timezone = "America/New_York";
  await prisma.user.deleteMany({ where: { email: { in: [p.email, LEGACY_DEMO_EMAIL] } } });
  const user = await prisma.user.create({
    data: {
      firstName: p.firstName,
      email: p.email,
      role: p.role,
      teamType: p.teamType,
      dailyTime: 10,
      preferredFormat: "mixed",
      timezone,
      pilotStartDate: new Date(now.getTime() - 3 * 86_400_000),
      setupStage: "done",
      isDemo: true,
      writingStyle: p.writingStyle,
      look: toJson(p.look),
    },
  });
  // Equipping needs ownership. Seeded as owned at price 0 (like earned rewards), so XP and the store balance are untouched.
  for (const itemId of [p.look.avatar, p.look.hat, p.look.glasses, p.look.held, p.look.backdrop])
    if (itemId && !FREE_ITEM_IDS.includes(itemId)) await prisma.purchase.create({ data: { userId: user.id, itemId, price: 0 } });

  // Baseline (R-BASE-01): the key's best answer for every skill, so each skill starts at Applied.
  for (const skill of SKILLS) {
    const item = content.baseline.find((b) => b.skill === skill);
    if (!item) throw new Error(`No baseline item for ${skill}`);
    const score = scoreStandard(item, item.best);
    const level = startLevelFor(score);
    const confidence = p.confidence[skill];
    const gap = confidenceGap(confidence, score);
    await prisma.skillState.create({
      data: { userId: user.id, skill, confidence, baselineScore: score, startLevel: level, currentLevel: level, unlockedLevel: level, confidenceGap: gap },
    });
    await prisma.attempt.create({
      data: { userId: user.id, templateId: item.id, contentVersion: content.version, skill, level: 0, format: "mc", response: toJson(item.best), score, kind: "baseline", createdAt: new Date(now.getTime() - 3 * 86_400_000) },
    });
    await prisma.event.create({
      data: buildEvent({ userId: user.id, step: "s2b", tag: "RULE", ruleId: "R-BASE-01", payload: { seeded: true, skill, itemId: item.id, score, startLevel: level, confidence, gap } }),
    });
  }

  // Practice history at Applied, scored by the real key, with XP and daily activity (R-XP-01).
  const perDay = new Map<string, { done: number; bonus: boolean }>();
  let xp = 0;
  for (const [i, a] of p.attempts.entries()) {
    const t = content.templates.find((x) => x.id === a.templateId);
    if (!t || t.skill !== a.skill || t.level !== 1) throw new Error(`Seed attempt ${a.templateId} is not an Applied ${a.skill} template`);
    const { response, score } = a.choice !== undefined ? { response: a.choice as LearnerResponse, score: scoreResponse(t, a.choice) } : responseScoring(t, a.target ?? 8);
    const at = new Date(now.getTime() - a.daysAgo * 86_400_000 + a.minute * 60_000);
    const allowed = allowedValues(t, content.slots, p.teamType);
    const values = Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, v[i % v.length]]));
    const scenario = await prisma.scenarioInstance.create({
      data: {
        userId: user.id,
        templateId: t.id,
        contentVersion: content.version,
        slotValues: toJson(values),
        slotSignature: slotSignature(values, neededSlots(t)),
        source: "fallback",
        qcPassed: true,
        servedAt: at,
        createdAt: at,
      },
    });
    await prisma.attempt.create({
      data: { userId: user.id, scenarioId: scenario.id, templateId: t.id, contentVersion: content.version, skill: a.skill, level: 1, format: t.format, response: toJson(response), score, kind: "practice", createdAt: at },
    });
    const day = localDate(at, timezone);
    const before = perDay.get(day) ?? { done: 0, bonus: false };
    const award = awardXp({ score, dailyGoal: dailyGoal(10), completedBefore: before.done, bonusAlreadyAwarded: before.bonus });
    xp += award.earned + award.bonus;
    perDay.set(day, { done: award.completedToday, bonus: before.bonus || award.bonus > 0 });
  }
  for (const [date, d] of perDay) await prisma.dailyActivity.create({ data: { userId: user.id, date, challengesCompleted: d.done, goalBonusAwarded: d.bonus } });
  await prisma.user.update({ where: { id: user.id }, data: { xp } });
  await prisma.event.create({
    data: buildEvent({ userId: user.id, step: "system", tag: "INPUT", payload: { seeded: `demo learner ${p.firstName}`, contentVersion: content.version, practiceAttempts: p.attempts.length } }),
  });
  return user.id;
}

/** The demo learner's id, creating it if it does not exist yet. */
export async function ensureDemoLearner(prisma: PrismaClient, content: Content, key: DemoKey = "daniel"): Promise<string> {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_PROFILES[key].email } });
  return existing ? existing.id : resetDemoLearner(prisma, content, key);
}
