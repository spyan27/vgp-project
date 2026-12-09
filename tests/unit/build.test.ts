/**
 * Module 21: "Build a reply" (CLAUDE.md §14). Fill 3 or 4 labeled parts of a
 * message from a tile bank that also holds extra wrong tiles. Scored from the
 * key only (R-SCORE-01): round(10 × points earned ÷ maximum), and anything but
 * the keyed reply stops at 7.
 */
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { buildExplainRequest, describeBest, describeResponse, explanationProblems, keyRationale } from "@/lib/ai/explain";
import { buildPlayRequest, parsePlay, type PlayView } from "@/lib/ai/play";
import { buildScenarioRequest, writeScenario } from "@/lib/ai/write-scenario";
import { getContent } from "@/lib/content/load";
import { answerKeyProblems, FORMATS, type BuildTemplate, type Template } from "@/lib/content/schema";
import { keySkeleton, qualityCheck } from "@/lib/engine/qc";
import { buildReview } from "@/lib/engine/review";
import { isKeyed, parseResponse, rawScore, scoreBuild, scoreResponse, WRONG_MAX } from "@/lib/engine/scoring";
import { planScenario } from "@/lib/engine/selection";
import { allowedValues, fillTemplate } from "@/lib/engine/slots";
import { submitAttempt } from "@/lib/services/attempt";
import { claudePick, getScenarioView } from "@/lib/services/game";
import { placeTile } from "@/components/play/BuildReply";
import { moveTile } from "@/components/play/TileOrder";
import { PREFERRED_FORMATS } from "@/lib/types";
import { failingModel, noLog, recordingModel, reply, validValuesModel } from "../helpers/mock-model";
import { deps, readyLearner } from "../helpers/game";
import { eventsFor } from "../helpers/db";

const content = getContent();
const builds = content.templates.filter((t): t is BuildTemplate => t.format === "build");
const B = (id: string) => builds.find((t) => t.id === id)!;
const values = { manager: "Priya Nair", coworker: "Sam Okafor", director: "Elena Brooks", client: "Tom Weller", project: "Q3 forecast", deadline: "Friday at 5", newDeadline: "Tuesday morning", chat: "Slack" };
const filled = (id: string) => fillTemplate(B(id), values, content.slots, "Ana").filled as BuildTemplate;
const keyed = (t: BuildTemplate) => t.blanks.map((b) => b.best);

describe("Module 21: the format and its content", () => {
  it("'Build a reply' is a fourth format and a preferred-format choice", () => {
    expect(FORMATS).toContain("build");
    expect(PREFERRED_FORMATS).toContain("build");
  });

  it("R-QC-01: 4 or more drafts, mostly Communication, each with 3 or 4 parts and at least 2 extra wrong tiles", () => {
    expect(builds.length).toBeGreaterThanOrEqual(4);
    expect(builds.filter((t) => t.skill === "comm").length).toBeGreaterThanOrEqual(2);
    for (const t of builds) {
      expect(t.status).toBe("draft");
      expect(t.blanks.length).toBeGreaterThanOrEqual(3);
      expect(t.blanks.length).toBeLessThanOrEqual(4);
      const bests = new Set(t.blanks.map((b) => b.best));
      expect(t.tiles.filter((x) => !bests.has(x.id)).length).toBeGreaterThanOrEqual(2);
      expect(answerKeyProblems(t)).toEqual([]);
    }
  });

  it("R-SCORE-01: content validation refuses a key without one 5-point best tile per part, a shared best, unknown tiles, or too few wrong tiles", () => {
    const t = structuredClone(B("C11"));
    expect(answerKeyProblems({ ...t, blanks: t.blanks.map((b, i) => (i === 0 ? { ...b, pts: { ...b.pts, [b.best]: 4 } } : b)) }).join(" ")).toMatch(/best tile "a" must be worth 5/);
    expect(answerKeyProblems({ ...t, blanks: t.blanks.map((b, i) => (i === 0 ? { ...b, pts: { ...b.pts, c: 5 } } : b)) }).join(" ")).toMatch(/only its best tile may be worth 5/);
    expect(answerKeyProblems({ ...t, blanks: t.blanks.map((b, i) => (i === 1 ? { ...b, best: t.blanks[0].best, pts: { [t.blanks[0].best]: 5 } } : b)) }).join(" ")).toMatch(/best tile "a" is the best for more than one part/);
    expect(answerKeyProblems({ ...t, blanks: t.blanks.map((b, i) => (i === 0 ? { ...b, pts: { ...b.pts, z: 1 } } : b)) }).join(" ")).toMatch(/"z" is not a tile/);
    expect(answerKeyProblems({ ...t, blanks: t.blanks.map((b, i) => (i === 0 ? { ...b, best: "z" } : b)) }).join(" ")).toMatch(/best "z" is not a tile/);
    expect(answerKeyProblems({ ...t, tiles: t.tiles.filter((x) => t.blanks.some((b) => b.best === x.id) || x.id === "b") }).join(" ")).toMatch(/at least 2 extra tiles/);
  });
});

describe("Module 21: response check and scoring (R-RESP-01, R-SCORE-01)", () => {
  it("RT-RESP-01 R-RESP-01: an unfilled part, a repeated tile, an unknown tile or the wrong shape is blank: not scorable", () => {
    const t = B("C11");
    expect(parseResponse(t, keyed(t))).toEqual(keyed(t));
    expect(parseResponse(t, [...keyed(t).slice(0, 3), null])).toBeNull();
    expect(parseResponse(t, keyed(t).slice(0, 3))).toBeNull();
    expect(parseResponse(t, ["a", "a", "f", "h"])).toBeNull();
    expect(parseResponse(t, ["a", "d", "f", "z"])).toBeNull();
    expect(parseResponse(t, "a")).toBeNull();
    expect(parseResponse(t, [])).toBeNull();
  });

  it("TC-SCORE-03 R-SCORE-01: keyed reply → 10; one weaker tile (17 of 20 points) → held at 7; a tile in the wrong part earns 0 there; all wrong tiles → low", () => {
    const t = B("C11");
    expect(scoreResponse(t, keyed(t))).toBe(10);
    // Greeting "To whom it may concern," (2 of 5) with the rest best: round(10 × 17 / 20) = 9 → held at 7.
    expect(scoreBuild(["c", "d", "f", "h"], t)).toBe(9);
    expect(rawScore(t, ["c", "d", "f", "h"])).toBe(9);
    expect(scoreResponse(t, ["c", "d", "f", "h"])).toBe(WRONG_MAX);
    // The sign-off tile in the greeting part, and the greeting in the sign-off: 0 + 5 + 5 + 0 → 5.
    expect(scoreResponse(t, ["h", "d", "f", "a"])).toBe(5);
    // Every part filled with a wrong tile.
    expect(scoreResponse(t, ["b", "e", "g", "i"])).toBe(Math.round((10 * (1 + 1 + 2 + 0)) / 20));
    expect(isKeyed(t, keyed(t))).toBe(true);
    expect(isKeyed(t, ["c", "d", "f", "h"])).toBe(false);
  });

  it("R-SCORE-01: every possible reply to every Build a reply template: keyed → 10; anything else → at most 7", () => {
    const kperms = (xs: string[], k: number): string[][] => (k === 0 ? [[]] : xs.flatMap((x, i) => kperms([...xs.slice(0, i), ...xs.slice(i + 1)], k - 1).map((p) => [x, ...p])));
    let n = 0;
    for (const t of builds)
      for (const r of kperms(t.tiles.map((x) => x.id), t.blanks.length)) {
        n++;
        const s = scoreResponse(t, r);
        if (isKeyed(t, r)) expect(s).toBe(10);
        else expect(s, `${t.id} ${r}`).toBe(Math.min(rawScore(t, r), WRONG_MAX));
        expect(s).toBeGreaterThanOrEqual(0);
      }
    expect(n).toBeGreaterThan(1000);
  });
});

describe("Module 21: scenario writer, quality check and the learner's view (R-GEN-01, R-QC-01)", () => {
  it("TC-GEN-01 R-GEN-01 R-QC-01: 50 scenarios per template: no unfilled slots, the key never changes", async () => {
    for (const t of builds) {
      let prev: string | null = null;
      for (let i = 0; i < 50; i++) {
        const s = await writeScenario({ userId: null, template: t, slots: content.slots, teamType: "Tech", previousSignature: prev, learnerName: "Ana", model: i % 2 ? validValuesModel().model : failingModel, log: noLog });
        expect(s.qc.passed, s.qc.problems.join("; ")).toBe(true);
        expect(JSON.stringify(s.filled)).not.toMatch(/\{\w+\}/);
        expect(keySkeleton(s.filled)).toEqual(keySkeleton(t));
        prev = s.signature;
      }
    }
  });

  it("R-QC-01: changing any part's points or best tile, or a tile's id, fails the check", () => {
    const t = B("C11");
    const f = filled("C11");
    expect(qualityCheck(f, t).passed).toBe(true);
    const pts = structuredClone(f);
    pts.blanks[1].pts.e = 4;
    expect(qualityCheck(pts, t).checks.keyUnchanged).toBe(false);
    const best = structuredClone(f);
    best.blanks[0].best = "c";
    expect(qualityCheck(best, t).passed).toBe(false);
    const long = structuredClone(f);
    long.tiles[0].text = "x".repeat(301);
    expect(qualityCheck(long, t).checks.lengthsOk).toBe(false);
  });

  it("R-GEN-01: the model request has the message and prompt only: no tiles, labels, points or reasons", () => {
    for (const t of builds) {
      const req = buildScenarioRequest(t, allowedValues(t, content.slots, "Tech"), "Tech", null);
      for (const x of t.tiles) {
        expect(req).not.toContain(x.text);
        expect(req).not.toContain(x.why);
      }
      expect(req).not.toContain(t.whyReply);
      expect(req).not.toMatch(/"pts"|"best"|blanks|tiles/);
    }
  });

  it("R-GEN-01: the browser gets part labels and tiles only, tiles shuffled by scenario; no points, best tiles or reasons", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.user.update({ where: { id }, data: { preferredFormat: "build" } });
    const { startChallenge } = await import("@/lib/services/game");
    const s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
    if (!s.ok) throw new Error(s.error);
    const v = (await getScenarioView(id, s.scenarioId))!;
    expect(v.format).toBe("build");
    expect(v.blanks!.map((b) => b.label)).toEqual(B(v.templateId).blanks.map((b) => b.label));
    expect(v.tiles!.map((x) => x.id).sort()).toEqual(B(v.templateId).tiles.map((x) => x.id).sort());
    const json = JSON.stringify(v);
    expect(json).not.toMatch(/"pts"|"best"|"why"|whyReply/);
    // Stable on reload.
    expect((await getScenarioView(id, s.scenarioId))!.tiles).toEqual(v.tiles);
  });
});

describe("Module 21: feedback and explanation (R-EXPL-01)", () => {
  it("R-SCORE-01: the review marks each part right or wrong, shows the best tile only where it differs, and says where a misplaced tile belongs", () => {
    const t = filled("C11");
    const r = buildReview(t, ["h", "d", "g", "a"], null);
    if (r.format !== "build") throw new Error("not build");
    expect(r.correct).toBe(false);
    expect(r.rightBlanks).toBe(1);
    expect(r.total).toBe(4);
    expect(r.blanks[0]).toMatchObject({ label: "Greeting", correct: false, yours: { text: "Best, Ana", pts: 0, max: 5, belongsIn: "Sign-off" }, best: { text: "Hi Tom," } });
    expect(r.blanks[1]).toMatchObject({ label: "Main point", correct: true, best: null });
    expect(r.blanks[2].yours.belongsIn).toBeUndefined();
    expect(r.blanks[3].yours).toMatchObject({ text: "Hi Tom,", belongsIn: "Greeting" });
    expect(r.whyReply).toBe(t.whyReply);
    const all = buildReview(t, keyed(t), null);
    expect(all.format === "build" && all.correct && all.blanks.every((b) => b.correct && b.best === null)).toBe(true);
  });

  it("R-EXPL-01: the model sees the learner's reply, the keyed reply and the key's reasons; the fallback is the key's own reasoning", () => {
    const t = filled("C11");
    expect(describeResponse(t, ["c", "d", "f", "h"])).toBe("Greeting: To whom it may concern, | Main point: The latest Q3 forecast timeline is attached. | Next step: I’ll let you know right away if any dates change. | Sign-off: Best, {name}".replace("{name}", "Ana"));
    expect(describeBest(t)).toContain("Greeting: Hi Tom,");
    const why = keyRationale(t, ["c", "d", "f", "h"]);
    expect(why).toContain("3 of 4 parts were the best fit.");
    expect(why).toContain(t.tiles.find((x) => x.id === "a")!.why);
    expect(why).toContain(t.whyReply);
    expect(keyRationale(t, keyed(t))).toContain("Every part is the best fit.");
    const req = buildExplainRequest(t, { name: "Tom Weller", role: "Client" }, ["c", "d", "f", "h"], 7);
    expect(req).toContain("Learner's answer: Greeting: To whom it may concern,");
    expect(req).toContain("Best answer (approved key): Greeting: Hi Tom,");
  });

  it("RT-EXPL-01 R-EXPL-01: an explanation that praises a wrong tile as best is rejected", () => {
    const t = filled("C11");
    const bad = "Tom will like it. The best opener here is “To whom it may concern,” since it sounds formal.";
    expect(explanationProblems(bad, t, 7, ["Tom"]).join(" ")).toMatch(/names non-keyed option "c" as best/);
    const good = "Tom wrote to you by name, so “Hi Tom,” is the best opener. The rest of your reply already works.";
    expect(explanationProblems(good, t, 7, ["Tom"])).toEqual([]);
  });
});

describe("Module 21: submitting, Let Claude play and selection", () => {
  it("R-RESP-01 R-SCORE-01 R-XP-01: a reply with an empty part is not scored and saves nothing; a full reply is scored from the key and logged", async () => {
    const id = await readyLearner(["comm"]);
    await prisma.user.update({ where: { id }, data: { preferredFormat: "build" } });
    const { startChallenge } = await import("@/lib/services/game");
    const s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
    if (!s.ok) throw new Error(s.error);
    const v = (await getScenarioView(id, s.scenarioId))!;
    const t = B(v.templateId);
    const blank = await submitAttempt(id, s.scenarioId, [...keyed(t).slice(0, -1), null], deps());
    expect(blank).toMatchObject({ status: "retry", reason: "blank", message: "Fill every part of the reply to check your answer." });
    expect(await prisma.attempt.count({ where: { userId: id, kind: "practice" } })).toBe(0);
    const r = await submitAttempt(id, s.scenarioId, keyed(t), deps());
    if (r.status !== "scored") throw new Error(r.status);
    expect(r.score).toBe(10);
    expect(r.review.format).toBe("build");
    expect(r.xp.earned).toBe(100);
    const a = await prisma.attempt.findFirstOrThrow({ where: { userId: id, kind: "practice" } });
    expect(a.format).toBe("build");
    expect((await eventsFor(id)).some((e) => e.step === "s6" && e.ruleId === "R-SCORE-01")).toBe(true);
  });

  it("R-SEL-03: a learner whose preferred format is Build a reply gets one when the unit has it", () => {
    const unit = content.templates.filter((t) => t.skill === "comm" && t.level === 0);
    const p = planScenario({ templates: unit, unitAttempts: [], preferredFormat: "build", random: () => 0.5 });
    expect(p.template.format).toBe("build");
  });

  it("R-PRIV-01 R-GEN-01: Let Claude play sees the parts and tiles only, its fill is validated, and the key scores it", async () => {
    const view: PlayView = {
      templateId: "C11",
      title: "Build a reply to a client request",
      channel: "Email",
      stakes: "Medium",
      sender: { name: "Tom Weller", role: "Client" },
      body: "Hi, could you send over the latest Q3 forecast timeline before Friday at 5? Thanks!",
      kind: "build",
      question: "Build your reply to Tom.",
      blanks: B("C11").blanks.map((b) => ({ id: b.id, label: b.label })),
      choices: B("C11").tiles.map((x) => ({ id: x.id, text: x.text })),
    };
    const req = buildPlayRequest(view);
    expect(req).toContain("1. Greeting");
    expect(req).toContain("Question (fill each part with one tile)");
    // No points, key fields or rationale. ("Best, {name}" is a sign-off tile the learner sees, so the bare word is fine.)
    expect(req).not.toMatch(/pts|"why"|"best"|best answer|approved key|whyReply/i);
    for (const x of B("C11").tiles) expect(req).not.toContain(x.why.slice(0, 30));
    expect(parsePlay('{"fill": ["a","d","f","h"], "reason": "Friendly and clear."}', view)).toEqual({ answer: ["a", "d", "f", "h"], reason: "Friendly and clear." });
    for (const bad of ['{"fill": ["a","a","f","h"]}', '{"fill": ["a","d","f"]}', '{"fill": ["a","d","f","z"]}', '{"order": ["a","d","f","h"]}', "a, d, f, h"]) expect(parsePlay(bad, view)).toBeNull();

    process.env.CLAUDE_PLAYER = "true";
    try {
      const id = await readyLearner(["comm"], { firstName: "Quentin" });
      await prisma.user.update({ where: { id }, data: { preferredFormat: "build" } });
      const { startChallenge } = await import("@/lib/services/game");
      const s = await startChallenge(id, { skill: "comm", level: 0 }, deps());
      if (!s.ok) throw new Error(s.error);
      const t = B((await getScenarioView(id, s.scenarioId))!.templateId);
      const { model, requests } = recordingModel(() => reply(JSON.stringify({ fill: keyed(t), reason: "Each part fits." })));
      const pick = await claudePick(id, s.scenarioId, null, deps({ model }));
      expect(pick).toMatchObject({ ok: true, answer: keyed(t) });
      expect(requests[0].user).not.toContain("Quentin");
      expect(requests[0].user).not.toMatch(/"pts"|whyReply/);
      const r = await submitAttempt(id, s.scenarioId, keyed(t), deps());
      expect(r.status === "scored" && r.score).toBe(10);
      expect((await prisma.attempt.findFirstOrThrow({ where: { userId: id, kind: "practice" } })).answeredBy).toBe("claude");
    } finally {
      delete process.env.CLAUDE_PLAYER;
    }
  });
});

describe("Module 21: tap and drag placement", () => {
  it("R-A11Y-01: placing a tile fills that part; moving a placed tile swaps it with the part it lands on", () => {
    expect(placeTile([null, null, null], "a", 0)).toEqual(["a", null, null]);
    expect(placeTile(["a", null, null], "b", 0)).toEqual(["b", null, null]);
    expect(placeTile(["a", "b", null], "a", 1)).toEqual(["b", "a", null]);
    expect(placeTile(["a", null, null], "a", 2)).toEqual([null, null, "a"]);
    expect(placeTile(["a", null, null], "a", 0)).toEqual(["a", null, null]);
  });

  it("R-A11Y-01: dragging a \"Put in order\" tile onto a slot inserts it there; tapping still appends", () => {
    expect(moveTile([], "a", 3)).toEqual(["a"]);
    expect(moveTile(["a", "b"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveTile(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveTile(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
    expect(moveTile(["a", "b", "c"], "b", 1)).toEqual(["a", "b", "c"]);
  });
});

// Keep the type import used for readers of this file.
export type { Template };
