import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ContentError, CONTENT_DIR, loadContentFrom, servedTemplates, servedBaseline } from "@/lib/content/load";
import { answerKeyProblems, standardItemProblems, unknownSlots, type Template } from "@/lib/content/schema";
import { loadPrototype } from "../helpers/prototype";
import { mcFixture, tempContentDir } from "../helpers/fixtures";

const content = loadContentFrom(CONTENT_DIR);

describe("content validation on startup", () => {
  it("R-QC-01 R-SCORE-01: shipped content passes every schema and answer-key check", () => {
    expect(content.templates.length).toBeGreaterThanOrEqual(24);
    expect(content.baseline).toHaveLength(4);
    expect(content.assessment).toHaveLength(4);
    expect(content.version).toMatch(/\S/);
  });

  it("R-SEL-03: every unit (skill × level) has at least 2 templates", () => {
    for (const s of ["comm", "prio", "meet", "mist"] as const)
      for (const lv of [0, 1, 2] as const)
        expect(content.templates.filter((t) => t.skill === s && t.level === lv).length, `${s} L${lv}`).toBeGreaterThanOrEqual(2);
  });

  it("R-QC-01: the loader refuses invalid content (app will not start)", () => {
    const dir = tempContentDir();
    const f = path.join(dir, "templates", "C1.json");
    const t = JSON.parse(fs.readFileSync(f, "utf8"));
    t.options[1].pts = 10; // two 10-point options
    fs.writeFileSync(f, JSON.stringify(t));
    expect(() => loadContentFrom(dir)).toThrow(ContentError);
  });

  it("R-QC-01: a template file whose name does not match its id is rejected", () => {
    const dir = tempContentDir();
    fs.renameSync(path.join(dir, "templates", "C1.json"), path.join(dir, "templates", "Z9.json"));
    expect(() => loadContentFrom(dir)).toThrow(/does not match the file name/);
  });
});

describe("answer-key checks (CLAUDE.md §7)", () => {
  it("R-SCORE-01: mc needs exactly one 10-point option", () => {
    const t = mcFixture({ options: [...(mcFixture() as any).options.slice(0, 2), { id: "c", text: "x", pts: 10, why: "y" }] });
    expect(answerKeyProblems(t).join()).toMatch(/exactly one 10-point/);
  });

  it("R-SCORE-01: mc 10-point option must match best", () => {
    expect(answerKeyProblems(mcFixture({ best: "b" })).join()).toMatch(/best is "b"/);
  });

  it("R-SCORE-01: branching step needs one 5-point option matching best, and step-1 options need 'after'", () => {
    const branch = structuredClone(content.templates.find((t) => t.id === "C4")!) as Extract<Template, { format: "branch" }>;
    branch.steps[1].best = "b";
    delete (branch.steps[0].options[0] as any).after;
    const p = answerKeyProblems(branch).join("\n");
    expect(p).toMatch(/step 2: the 5-point option is "a" but best is "b"/);
    expect(p).toMatch(/missing "after"/);
  });

  it("R-SCORE-01: order 'correct' must contain each item id exactly once", () => {
    const order = structuredClone(content.templates.find((t) => t.id === "C2")!) as Extract<Template, { format: "order" }>;
    order.correct = ["s", "a", "a", "d", "c"];
    expect(answerKeyProblems(order).join()).toMatch(/exactly once/);
  });

  it("R-QC-01: slots not defined in slots.json are rejected", () => {
    expect(unknownSlots(mcFixture({ body: "Hi {ceo}, about the {project}" }), content.slots)).toEqual(["ceo"]);
  });

  it("R-BASE-01: standard items must not use slots", () => {
    const item = { ...content.baseline[0], body: "Hi {manager}" };
    expect(standardItemProblems(item).join()).toMatch(/must not use slots/);
  });
});

describe("baseline and assessment sets", () => {
  it("R-BASE-01: baseline is one standard item per skill, no slots, same for everyone", () => {
    expect(content.baseline.map((b) => b.skill).sort()).toEqual(["comm", "meet", "mist", "prio"]);
    const a = servedBaseline(content, ["comm", "prio"], { NODE_ENV: "test" } as NodeJS.ProcessEnv);
    const b = servedBaseline(content, ["comm", "prio"], { NODE_ENV: "test" } as NodeJS.ProcessEnv);
    expect(a).toEqual(b);
  });

  it("R-ASMT-01: assessment items never reuse a baseline item", () => {
    const baseIds = new Set(content.baseline.map((b) => b.id));
    const baseBodies = new Set(content.baseline.map((b) => b.body));
    for (const a of content.assessment) {
      expect(baseIds.has(a.id)).toBe(false);
      expect(baseBodies.has(a.body)).toBe(false);
    }
    expect(content.assessment.map((a) => a.skill).sort()).toEqual(["comm", "meet", "mist", "prio"]);
  });

  it("R-ASMT-01: the loader rejects an assessment that reuses a baseline item", () => {
    const dir = tempContentDir();
    const base = JSON.parse(fs.readFileSync(path.join(dir, "baseline.json"), "utf8"));
    fs.writeFileSync(path.join(dir, "assessment.json"), JSON.stringify({ kind: "assessment", items: [base.items[0]] }));
    expect(() => loadContentFrom(dir)).toThrow(/R-ASMT-01/);
  });
});

describe("only approved content is served", () => {
  const prodEnv = { NODE_ENV: "production", SERVE_DRAFT_CONTENT: "true" } as NodeJS.ProcessEnv;
  const devDraftEnv = { NODE_ENV: "development", SERVE_DRAFT_CONTENT: "true" } as NodeJS.ProcessEnv;
  const devEnv = { NODE_ENV: "development" } as NodeJS.ProcessEnv;

  it("R-SEL-03: drafts are never served in production, even with the dev flag", () => {
    for (const s of ["comm", "prio", "meet", "mist"] as const)
      for (const lv of [0, 1, 2] as const) servedTemplates(content, s, lv, prodEnv).forEach((t) => expect(t.status).toBe("approved"));
  });

  it("R-SEL-03: drafts are served only in development with SERVE_DRAFT_CONTENT=true", () => {
    // All shipped content is approved now, so mark one template draft in a copy.
    const d = { ...content.templates[0], status: "draft" as const };
    const content2 = { ...content, templates: [d, ...content.templates.slice(1)] };
    expect(servedTemplates(content2, d.skill, d.level, devEnv).some((t) => t.id === d.id)).toBe(false);
    expect(servedTemplates(content2, d.skill, d.level, devDraftEnv).some((t) => t.id === d.id)).toBe(true);
  });
});

describe("prototype parity (CLAUDE.md §7: keep wording and points exactly)", () => {
  const proto = loadPrototype();

  it("R-SCORE-01: all 13 prototype templates are ported verbatim and approved", () => {
    expect(proto.TEMPLATES).toHaveLength(13);
    for (const pt of proto.TEMPLATES) {
      const t = content.templates.find((x) => x.id === pt.id);
      expect(t, pt.id).toBeDefined();
      const { status, ...rest } = t!;
      expect(status).toBe("approved");
      expect(rest).toEqual(pt);
    }
  });

  it("R-BASE-01: the 4 baseline items match the prototype verbatim", () => {
    for (const skill of Object.keys(proto.BASELINE)) {
      const pb = proto.BASELINE[skill];
      const b = content.baseline.find((x) => x.skill === skill)!;
      expect(b.id).toBe(pb.id);
      expect({ title: b.title, channel: b.channel, stakes: b.stakes, body: b.body, prompt: b.prompt, best: b.best, options: b.options }).toEqual({
        title: pb.title, channel: pb.channel, stakes: pb.stakes, body: pb.body, prompt: pb.prompt, best: pb.best, options: pb.options,
      });
      expect(b.sender).toEqual({ name: pb.sender.n, role: pb.sender.r });
    }
  });

  it("R-GEN-01: slot banks (people, projects, deadlines) match the prototype", () => {
    for (const role of Object.keys(proto.PEOPLE))
      expect(content.slots.people[role as keyof typeof content.slots.people]).toEqual(proto.PEOPLE[role].map((p: any) => ({ name: p.n, role: p.r })));
    expect(content.slots.projects).toEqual(proto.PROJECTS);
    expect(content.slots.deadlines).toEqual(proto.DEADLINES);
    expect(content.slots.newDeadlines).toEqual(proto.NEWDEADLINES);
  });
});
