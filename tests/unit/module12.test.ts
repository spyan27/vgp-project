/**
 * Module 12 (team feedback, 2026-12-04): mastery variety (R-MAST-01),
 * structured feedback and tile reasons (R-EXPL-01, R-SCORE-01), shuffled
 * option display (R-GEN-01, R-BASE-01), and the "Let Claude play" demo flag
 * (R-PRIV-01, R-GEN-01, R-SCORE-01).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { buildPlayRequest, parsePlay, type PlayView } from "@/lib/ai/play";
import { CONTENT_DIR, ContentError, getContent, loadContentFrom, servedTileReasons } from "@/lib/content/load";
import type { Template } from "@/lib/content/schema";
import { buildReview } from "@/lib/engine/review";
import { optionOrder } from "@/lib/engine/shuffle";
import { fillStrings, fillTemplate } from "@/lib/engine/slots";
import { submitAttempt } from "@/lib/services/attempt";
import { claudePick, claudePlayerEnabled, getScenarioView, startChallenge } from "@/lib/services/game";
import { toStandardView } from "@/lib/services/standard";
import { recordingModel, reply } from "../helpers/mock-model";
import { deps, readyLearner, responseFor, templateOf } from "../helpers/game";

const content = getContent();
const tpl = (id: string) => content.templates.find((t) => t.id === id)!;
const values = { manager: "Priya Nair", manager2: "Leo Grant", coworker: "Sam Okafor", director: "Dana Reyes", client: "Morgan Lee", project: "Q3 forecast", deadline: "Friday at 5", newDeadline: "Tuesday at noon" };
const filled = (id: string) => fillTemplate(tpl(id), values, content.slots, "Ana").filled;

/** Put a learner at a level in one skill, with prior practice attempts (oldest first). */
async function atLevel(skill: string, level: number, prior: { templateId: string; score: number }[]) {
  const id = await readyLearner([skill]);
  await prisma.skillState.update({ where: { userId_skill: { userId: id, skill } }, data: { currentLevel: level, unlockedLevel: level } });
  const t0 = Date.now() - 3_600_000;
  for (const [i, p] of prior.entries())
    await prisma.attempt.create({
      data: { userId: id, templateId: p.templateId, contentVersion: content.version, skill, level, format: tpl(p.templateId).format, response: "\"a\"", score: p.score, kind: "practice", createdAt: new Date(t0 + i * 60_000) },
    });
  return id;
}

describe("R-MAST-01 variety: the last 3 must cover 2 different templates", () => {
  it("R-MAST-01 R-SEL-02: a re-served template answered perfectly can't master the unit alone; a different one then does", async () => {
    // Prioritization at Applied serves P2 and P5 (drafts on in tests). P2 scored 4 last, so R-SEL-02 serves P2 again.
    const id = await atLevel("prio", 1, [
      { templateId: "P2", score: 10 },
      { templateId: "P2", score: 10 },
      { templateId: "P2", score: 4 },
    ]);
    const s1 = await startChallenge(id, undefined, deps());
    if (!s1.ok) throw new Error(s1.error);
    expect((await templateOf(s1.scenarioId)).id).toBe("P2");
    const r1 = await submitAttempt(id, s1.scenarioId, responseFor(tpl("P2")), deps());
    if (r1.status !== "scored") throw new Error(r1.status);
    // Last 3: 10, 4, 10 → average 8.0, but all P2.
    expect(r1.mastery).toMatchObject({ status: "not-yet", reason: "variety", distinctTemplates: 1, requiredTemplates: 2 });
    expect((await prisma.skillState.findFirstOrThrow({ where: { userId: id, skill: "prio" } })).unlockedLevel).toBe(1);

    const s2 = await startChallenge(id, undefined, deps());
    if (!s2.ok) throw new Error(s2.error);
    const t2 = await templateOf(s2.scenarioId);
    expect(t2.id).toBe("P5"); // R-SEL-03: least-used template next
    const r2 = await submitAttempt(id, s2.scenarioId, responseFor(t2), deps());
    if (r2.status !== "scored") throw new Error(r2.status);
    expect(r2.mastery).toMatchObject({ status: "unlocked", unlockedLevel: 2 });
    // Evidence shown on the celebration screen: the last 3, by situation.
    expect(r2.mastery.evidence).toEqual([
      { title: tpl("P2").title, score: 4 },
      { title: tpl("P2").title, score: 10 },
      { title: tpl("P5").title, score: 10 },
    ]);
    // R-LVL-01: still not moved up until the learner chooses.
    expect((await prisma.skillState.findFirstOrThrow({ where: { userId: id, skill: "prio" } })).currentLevel).toBe(1);
    const ev = await prisma.event.findMany({ where: { userId: id, step: "mast" } });
    expect(ev.some((e) => e.payload.includes('"reason":"variety"'))).toBe(true);
  });
});

describe("structured feedback (R-EXPL-01, R-SCORE-01)", () => {
  it("R-SCORE-01: pick a reply → direct verdict, your choice and the best one with the key's reasons", () => {
    const t = filled("P2") as Extract<Template, { format: "mc" }>;
    const wrong = t.options.find((o) => o.id !== t.best)!;
    const r = buildReview(t, wrong.id, null);
    expect(r).toMatchObject({ format: "mc", correct: false, yours: { pts: wrong.pts, max: 10, why: wrong.why }, best: { pts: 10, why: t.options.find((o) => o.id === t.best)!.why } });
    expect(buildReview(t, t.best, null)).toMatchObject({ correct: true, best: null });
  });

  it("R-SCORE-01: branching → a verdict per step", () => {
    const t = filled("P3") as Extract<Template, { format: "branch" }>;
    const worst2 = [...t.steps[1].options].sort((a, b) => a.pts - b.pts)[0].id;
    const r = buildReview(t, [t.steps[0].best, worst2], null);
    if (r.format !== "branch") throw new Error();
    expect(r.steps.map((s) => s.correct)).toEqual([true, false]);
    expect(r.steps[1].best?.pts).toBe(5);
  });

  it("R-SCORE-01: put in order → per-tile right/wrong, positions, and filled tile reasons", () => {
    const t = filled("C2") as Extract<Template, { format: "order" }>;
    const reasons = fillStrings(content.tileReasons.C2.items, values, "Ana");
    const swapped = [t.correct[1], t.correct[0], ...t.correct.slice(2)];
    const r = buildReview(t, swapped, reasons);
    if (r.format !== "order") throw new Error();
    expect(r.rightSpots).toBe(3);
    expect(r.tiles[0]).toMatchObject({ correctPos: 1, yourPos: 2, correct: false });
    expect(r.tiles.every((x) => x.why && !/\{\w+\}/.test(x.why))).toBe(true);
    expect(r.tiles[0].why).toContain("Priya");
    expect(buildReview(t, t.correct, null)).toMatchObject({ correct: true, rightSpots: 5 });
  });

  it("R-SCORE-01: put in order → the review also lists the learner's own order for the side-by-side view", () => {
    const t = filled("C2") as Extract<Template, { format: "order" }>;
    const [s, a, r0, d, c] = t.correct; // the best order: subject, ask, reason, done, offer
    const r = buildReview(t, [c, a, r0, d, s], null);
    if (r.format !== "order") throw new Error();
    expect(r.yours.map((x) => x.yourPos)).toEqual([1, 2, 3, 4, 5]);
    expect(r.yours.map((x) => x.correctPos)).toEqual([5, 2, 3, 4, 1]);
    expect(r.yours.map((x) => x.correct)).toEqual([false, true, true, true, false]);
    expect(r.yours[0].text).toBe(r.tiles[4].text);
    expect(r.rightSpots).toBe(3);
  });

  it("R-EXPL-01: a scored order attempt returns the review with tile reasons; the 3-sentence explanation is unchanged", async () => {
    const id = await readyLearner(["comm"]);
    for (let i = 0; i < 4; i++) {
      const s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
      if (!s.ok) throw new Error(s.error);
      const t = await templateOf(s.scenarioId);
      // Best answers on "pick a reply" so R-SEL-02 doesn't re-serve it; a wrong order on the order template.
      const r = await submitAttempt(id, s.scenarioId, responseFor(t, t.format === "order" ? "worst" : "best"), deps());
      if (r.status !== "scored") throw new Error(r.status);
      expect(r.review.format).toBe(t.format);
      if (r.review.format === "order") {
        expect(r.review.correct).toBe(false);
        expect(r.review.tiles.every((x) => typeof x.why === "string")).toBe(true);
        return;
      }
    }
    throw new Error("no order template served");
  });

  it("R-QC-01: tile reasons must match an order template's items exactly, or content refuses to load", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "unwritten-content-"));
    fs.cpSync(CONTENT_DIR, tmp, { recursive: true });
    const file = path.join(tmp, "tile-reasons.json");
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    delete data.templates.C2.items.s;
    data.templates.P2 = { status: "draft", items: { a: "x" } };
    data.templates.M2.items.h = "Ask {ceo} first.";
    fs.writeFileSync(file, JSON.stringify(data));
    try {
      loadContentFrom(tmp);
      throw new Error("should not load");
    } catch (e) {
      expect(e).toBeInstanceOf(ContentError);
      const msg = (e as ContentError).problems.join("\n");
      expect(msg).toMatch(/C2 needs a reason for exactly items/);
      expect(msg).toMatch(/P2 is not a "Put in order" template/);
      expect(msg).toMatch(/M2: unknown slot\(s\) \{ceo\}/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("R-SEL-03 (approved content only): draft tile reasons are hidden in production", () => {
    const c2 = { ...content, tileReasons: { ...content.tileReasons, C2: { ...content.tileReasons.C2, status: "draft" as const } } };
    expect(servedTileReasons(c2, "C2", { NODE_ENV: "production", SERVE_DRAFT_CONTENT: "true" } as never)).toBeNull();
    expect(servedTileReasons(c2, "C2", { NODE_ENV: "development", SERVE_DRAFT_CONTENT: "true" } as never)).not.toBeNull();
  });
});

describe("option display order (R-GEN-01, R-BASE-01)", () => {
  it("R-GEN-01: the keyed answer isn't always shown first; ids, points and the key are unchanged", async () => {
    const t = tpl("C1") as Extract<Template, { format: "mc" }>;
    const firsts = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const o = optionOrder(t.options, `scenario-${i}`);
      expect(o.map((x) => x.id).sort()).toEqual(t.options.map((x) => x.id).sort());
      expect(o.find((x) => x.id === t.best)!.pts).toBe(10);
      firsts.add(o[0].id);
    }
    expect(firsts.size).toBeGreaterThan(1);
    expect(tpl("C1")).toEqual(t); // content untouched
  });

  it("R-RESP-01: the order is stable on reload for the same scenario", async () => {
    const id = await readyLearner(["comm"]);
    const s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
    if (!s.ok) throw new Error(s.error);
    const a = await getScenarioView(id, s.scenarioId);
    const b = await getScenarioView(id, s.scenarioId);
    expect(a!.options ?? a!.items).toEqual(b!.options ?? b!.items);
  });

  it("R-BASE-01: baseline options are in one fixed order, the same for everyone", () => {
    for (const item of content.baseline) expect(toStandardView(item).options).toEqual(toStandardView(structuredClone(item)).options);
    expect(content.baseline.some((item) => toStandardView(item).options[0].id !== item.best)).toBe(true);
  });
});

describe("Let Claude play (demo feature flag)", () => {
  const saved = { flag: process.env.CLAUDE_PLAYER };
  afterEach(() => {
    if (saved.flag === undefined) delete process.env.CLAUDE_PLAYER;
    else process.env.CLAUDE_PLAYER = saved.flag;
  });

  it("flag: off by default; on in development; in production only for the demo learner", () => {
    expect(claudePlayerEnabled({ isDemo: true }, {} as never)).toBe(false);
    expect(claudePlayerEnabled({ isDemo: false }, { CLAUDE_PLAYER: "true", NODE_ENV: "development" } as never)).toBe(true);
    expect(claudePlayerEnabled({ isDemo: false }, { CLAUDE_PLAYER: "true", NODE_ENV: "production" } as never)).toBe(false);
    expect(claudePlayerEnabled({ isDemo: true }, { CLAUDE_PLAYER: "true", NODE_ENV: "production" } as never)).toBe(true);
  });

  it("flag off: refused, and no model call", async () => {
    delete process.env.CLAUDE_PLAYER;
    const id = await readyLearner(["prio"]);
    const s = await startChallenge(id, undefined, deps());
    if (!s.ok) throw new Error(s.error);
    expect((await getScenarioView(id, s.scenarioId))!.claudePlayer).toBe(false);
    const { model, requests } = recordingModel(() => reply('{"pick":"a"}'));
    expect((await claudePick(id, s.scenarioId, null, deps({ model }))).ok).toBe(false);
    expect(requests).toHaveLength(0);
  });

  it("R-PRIV-01 R-GEN-01: Claude sees only the learner's view: no PII, no points, rationale or key; its pick is scored from the key and kept out of metrics", async () => {
    process.env.CLAUDE_PLAYER = "true";
    const secret = "Email Jordan Whitfield at Initech, jordan.w@initech.com";
    const id = await readyLearner(["prio", "mist"], { writingGoals: secret, firstName: "Quinlan", email: "quinlan.m12@example.org" });
    let picked = 0;
    for (let i = 0; i < 6; i++) {
      const s = await startChallenge(id, undefined, deps());
      if (!s.ok) throw new Error(s.error);
      const t = await templateOf(s.scenarioId);
      const view = (await getScenarioView(id, s.scenarioId))!;
      expect(view.claudePlayer).toBe(true);
      // A well-behaved model: picks the first choice shown, keeps the shown tile order, or fills each part with the next tile.
      const { model, requests } = recordingModel((req) => {
        const ids = [...req.user.matchAll(/^([a-z]): /gm)].map((m) => m[1]);
        if (req.user.includes("fill each part")) return reply(JSON.stringify({ fill: ids.slice(0, [...req.user.matchAll(/^\d+\. /gm)].length), reason: "Clear and warm." }));
        return reply(req.user.includes("put in order") ? JSON.stringify({ order: ids, reason: "Lead with the ask." }) : JSON.stringify({ pick: ids[0], reason: "Keeps {name} moving." }));
      });
      const p1 = await claudePick(id, s.scenarioId, null, deps({ model }));
      if (!p1.ok) throw new Error(p1.message);
      let response: unknown = p1.answer;
      if (t.format === "branch") {
        const p2 = await claudePick(id, s.scenarioId, p1.answer as string, deps({ model }));
        if (!p2.ok) throw new Error(p2.message);
        response = [p1.answer, p2.answer];
        expect(requests[1].user).toContain("What happened after step 1");
      }
      if (p1.reason.includes("Quinlan")) picked++;
      const body = JSON.stringify(requests);
      for (const x of ["Jordan Whitfield", "Initech", "quinlan.m12@example.org", "Quinlan"]) expect(body).not.toContain(x);
      expect(body).not.toMatch(/"pts"|pts:|"best"|whyOrder/);
      const whys = t.format === "mc" ? t.options.map((o) => o.why) : t.format === "branch" ? t.steps.flatMap((s) => s.options.map((o) => o.why)) : t.format === "build" ? [t.whyReply, ...t.tiles.map((x) => x.why)] : [t.whyOrder];
      for (const w of whys) expect(body).not.toContain(w.slice(0, 40));
      const r = await submitAttempt(id, s.scenarioId, response, deps());
      if (r.status !== "scored") throw new Error(r.status);
      expect(r.score).toBe((await import("@/lib/engine/scoring")).scoreResponse(t, response as never));
      const a = await prisma.attempt.findFirstOrThrow({ where: { scenarioId: s.scenarioId } });
      expect(a.answeredBy).toBe("claude");
    }
    expect(picked).toBeGreaterThan(0); // the name goes back in only after the model returns
    expect(await prisma.event.count({ where: { userId: id, step: "claude-play" } })).toBeGreaterThanOrEqual(6);
  });

  it("untrusted output: an invented id, a duplicate tile or prose is rejected", () => {
    const pick: PlayView = { templateId: "X", title: "t", channel: "Email", stakes: "Low", sender: { name: "A", role: "" }, body: "b", kind: "pick", question: "q", choices: [{ id: "a", text: "1" }, { id: "b", text: "2" }] };
    const order: PlayView = { ...pick, kind: "order", choices: [...pick.choices, { id: "c", text: "3" }] };
    expect(parsePlay('{"pick":"z"}', pick)).toBeNull();
    expect(parsePlay("I'd go with b", pick)).toBeNull();
    expect(parsePlay('{"order":["a","a","b"]}', order)).toBeNull();
    expect(parsePlay('{"order":["a","b"]}', order)).toBeNull();
    expect(parsePlay('{"pick":"b","reason":"ok","pts":10}', pick)).toEqual({ answer: "b", reason: "ok" });
    expect(buildPlayRequest(pick)).toContain("a: 1");
  });
});
