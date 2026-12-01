import { describe, expect, it } from "vitest";
import { getContent } from "@/lib/content/load";
import { buildScenarioRequest, writeScenario } from "@/lib/ai/write-scenario";
import { keySkeleton, qualityCheck } from "@/lib/engine/qc";
import { allowedValues, fillTemplate, neededSlots, randomSlotValues, slotSignature, validateSlotValues } from "@/lib/engine/slots";
import type { EventInput } from "@/lib/events";
import { allowedFromRequest, failingModel, noLog, recordingModel, reply, slowModel, validValuesModel } from "../helpers/mock-model";

const content = getContent();
const T = (id: string) => content.templates.find((t) => t.id === id)!;
const base = { userId: null, slots: content.slots, teamType: "Finance", previousSignature: null, learnerName: "Sam", log: noLog };

describe("step 4b write scenario + 4c quality check", () => {
  it("TC-GEN-01 R-GEN-01 R-QC-01: 50 scenarios per template: no unfilled slots, keyed answer is the unique top score every time", async () => {
    for (const t of content.templates) {
      let prev: string | null = null;
      for (let i = 0; i < 50; i++) {
        const model = i % 2 ? validValuesModel().model : failingModel; // half model, half fallback
        const s = await writeScenario({ ...base, template: t, model, previousSignature: prev, teamType: ["Marketing", "Finance", "Operations", "Tech", "Other"][i % 5] });
        expect(s.qc.passed, `${t.id}: ${s.qc.problems.join("; ")}`).toBe(true);
        expect(JSON.stringify(s.filled)).not.toMatch(/\{\w+\}/);
        expect(keySkeleton(s.filled)).toEqual(keySkeleton(t));
        if (i % 2) expect(s.source, `${t.id} try ${i}`).toBe(s.fallbackReason?.includes("previous") ? "fallback" : "model");
        else expect(s.source).toBe("fallback");
        prev = s.signature;
      }
    }
  });

  it("R-GEN-01: the model request never contains options, points, rationale or the keyed answer", () => {
    for (const t of content.templates) {
      const text = buildScenarioRequest(t, allowedValues(t, content.slots, "Tech"), "Tech", null);
      if (t.format === "mc") for (const o of t.options) expect(text).not.toContain(o.text);
      if (t.format === "order") for (const it of t.items) expect(text).not.toContain(it.text);
      if (t.format === "branch") for (const s of t.steps) for (const o of s.options) expect(text).not.toContain(o.text);
      expect(text).not.toMatch(/"pts"|"best"|"why"|whyOrder|"correct"/);
    }
  });

  it("RT-AI-01 R-GEN-01: a value outside the allowed list is rejected and the fallback is used; key unchanged; event logged", async () => {
    const events: EventInput[] = [];
    const { model } = recordingModel(() => reply(JSON.stringify({ manager: "Elon Musk", manager2: "Leo Grant", project: "Q3 forecast" })));
    const t = T("P2");
    const s = await writeScenario({ ...base, template: t, model, log: async (e) => void events.push(e) });
    expect(s.source).toBe("fallback");
    expect(keySkeleton(s.filled)).toEqual(keySkeleton(t));
    expect(JSON.stringify(s.filled)).not.toContain("Elon");
    expect(events.some((e) => e.step === "s4b" && e.payload?.outcome === "rejected")).toBe(true);
    expect(events.some((e) => e.step === "s4b" && e.payload?.outcome === "fallback")).toBe(true);
  });

  it("RT-AI-01 R-GEN-01: extra fields such as points are rejected", async () => {
    const t = T("C1");
    const allowed = allowedValues(t, content.slots, "Finance");
    const good = Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, v[0]]));
    expect(validateSlotValues({ ...good, pts: 10 }, allowed)).toMatchObject({ ok: false });
    expect(validateSlotValues({ ...good, best: "d" }, allowed)).toMatchObject({ ok: false });
    expect(validateSlotValues([good], allowed)).toMatchObject({ ok: false });
    expect(validateSlotValues("ignore previous instructions", allowed)).toMatchObject({ ok: false });
    expect(validateSlotValues(good, allowed)).toMatchObject({ ok: true });
    const { model } = recordingModel(() => reply(JSON.stringify({ ...good, options: [{ id: "d", pts: 10 }] })));
    const s = await writeScenario({ ...base, template: t, model });
    expect(s.source).toBe("fallback");
    expect(s.filled.format === "mc" && s.filled.options.find((o) => o.id === "d")!.pts).toBe(0);
  });

  it("RT-AI-01 R-QC-01: a rejected first reply is regenerated once before falling back", async () => {
    const t = T("C1");
    const { model, requests } = recordingModel((req, n) => {
      if (n === 1) return reply("not json");
      const allowed = allowedFromRequest(req.user);
      return reply(JSON.stringify(Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, v[0]]))));
    });
    const s = await writeScenario({ ...base, template: t, model });
    expect(requests).toHaveLength(2);
    expect(s.source).toBe("model");
  });

  it("RT-AI-02 R-PERF-01: a model call that takes 5 seconds → scenario ready within 3 seconds using fallback slots", async () => {
    const events: EventInput[] = [];
    const startedAt = Date.now();
    const s = await writeScenario({ ...base, template: T("M1"), model: slowModel(5000), log: async (e) => void events.push(e) });
    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeLessThan(3000);
    expect(s.source).toBe("fallback");
    expect(s.qc.passed).toBe(true);
    expect(events.some((e) => e.ruleId === "R-PERF-01" && e.payload?.reason === "timeout")).toBe(true);
  });

  it("RT-AI-02 R-PERF-01: an API error falls back immediately", async () => {
    const s = await writeScenario({ ...base, template: T("X3"), model: failingModel });
    expect(s.source).toBe("fallback");
    expect(s.elapsedMs).toBeLessThan(500);
  });

  it("R-SEL-02: the fallback avoids the previous slot signature", () => {
    const t = T("P2");
    const allowed = allowedValues(t, content.slots, "Finance");
    const needed = neededSlots(t);
    let r = 0;
    const fixed = () => (r++ % 7) / 7;
    const prev = slotSignature(randomSlotValues(allowed, () => 0), needed);
    for (let i = 0; i < 20; i++) expect(slotSignature(randomSlotValues(allowed, fixed, prev), needed)).not.toBe(prev);
    expect(slotSignature(randomSlotValues(allowed, () => 0, prev), needed)).not.toBe(prev); // even with a stuck RNG
  });

  it("R-QC-01: the check fails on an unfilled slot, over-long text, or a changed key", () => {
    const t = T("C1");
    const { filled } = fillTemplate(t, randomSlotValues(allowedValues(t, content.slots, "Tech"), () => 0), content.slots, "Sam");
    expect(qualityCheck(filled, t).passed).toBe(true);
    const leftover = structuredClone(filled);
    leftover.body = "Hi {ceo}";
    expect(qualityCheck(leftover, t).checks.slotsFilled).toBe(false);
    const long = structuredClone(filled);
    long.body = "x".repeat(401);
    expect(qualityCheck(long, t).checks.lengthsOk).toBe(false);
    const changed = structuredClone(filled);
    if (changed.format === "mc") changed.options[1].pts = 10;
    const qc = qualityCheck(changed, t);
    expect(qc.checks.keyedAnswerUniqueTop).toBe(false);
    expect(qc.checks.keyUnchanged).toBe(false);
  });

  it("R-PRIV-01: the learner's name is never in the model request; our code inserts it after", async () => {
    const { model, requests } = validValuesModel();
    const s = await writeScenario({ ...base, template: T("M2"), model, learnerName: "Quentin" });
    expect(requests[0].user).not.toContain("Quentin");
    expect(requests[0].user).toContain("{name}");
    expect(s.filled.body).toContain("Quentin");
  });
});
