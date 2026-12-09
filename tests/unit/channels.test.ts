/**
 * Module 20: more channels (CLAUDE.md §14). The channel is part of what makes an
 * answer right, so it stays fixed per template. A template may set it to the
 * "{chat}" slot, which only ever becomes a chat tool (Teams or Slack), never email.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildScenarioRequest, writeScenario } from "@/lib/ai/write-scenario";
import { buildExplainRequest } from "@/lib/ai/explain";
import { CONTENT_DIR, ContentError, getContent, loadContentFrom } from "@/lib/content/load";
import { CHANNEL_SLOT, channelProblems, type Template } from "@/lib/content/schema";
import { keySkeleton, qualityCheck } from "@/lib/engine/qc";
import { allowedValues, fillTemplate, neededSlots, validateSlotValues } from "@/lib/engine/slots";
import type { EventInput } from "@/lib/events";
import { failingModel, noLog, recordingModel, reply, validValuesModel } from "../helpers/mock-model";

const content = getContent();
const T = (id: string) => content.templates.find((t) => t.id === id)!;
const base = { userId: null, slots: content.slots, teamType: "Marketing", previousSignature: null, learnerName: "Sam", log: noLog };
const chatTemplates = content.templates.filter((t) => t.channel === CHANNEL_SLOT);

/** Copy the content folder so a test can break one file without touching the real one. */
function contentCopy(edit: (dir: string) => void): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "content-"));
  fs.cpSync(CONTENT_DIR, dir, { recursive: true });
  edit(dir);
  return dir;
}

describe("Module 20: the {chat} channel slot", () => {
  it("R-GEN-01: a {chat} channel is a slot the model fills from the chat tools only; fixed channels add no slot", () => {
    expect(chatTemplates.length).toBeGreaterThan(0);
    for (const t of chatTemplates) {
      expect(neededSlots(t)).toContain("chat");
      expect(allowedValues(t, content.slots, "Tech").chat).toEqual(content.slots.chatTools);
      const req = buildScenarioRequest(t, allowedValues(t, content.slots, "Tech"), "Tech", null);
      expect(req).toContain(`Channel: ${CHANNEL_SLOT}`);
      expect(req).not.toMatch(/"Email"/);
    }
    for (const t of content.templates.filter((x) => x.channel !== CHANNEL_SLOT)) expect(neededSlots(t)).not.toContain("chat");
  });

  it("TC-GEN-01 R-QC-01: 50 scenarios per {chat} template always land on a chat tool, both tools come up, and the key never changes", async () => {
    for (const t of chatTemplates) {
      const seen = new Set<string>();
      let prev: string | null = null;
      for (let i = 0; i < 50; i++) {
        const model = i % 2 ? validValuesModel().model : failingModel;
        const s = await writeScenario({ ...base, template: t, model, previousSignature: prev });
        expect(s.qc.passed, s.qc.problems.join("; ")).toBe(true);
        expect(s.qc.checks.channelOk).toBe(true);
        expect(content.slots.chatTools).toContain(s.filled.channel);
        // The tool named in the text matches the channel tag.
        expect(JSON.stringify(s.filled)).not.toContain(CHANNEL_SLOT);
        if (JSON.stringify(t).replace(`"channel":"${CHANNEL_SLOT}"`, "").includes(CHANNEL_SLOT)) expect(JSON.stringify(s.filled)).toContain(s.filled.channel);
        expect(keySkeleton(s.filled)).toEqual(keySkeleton(t));
        seen.add(s.filled.channel);
        prev = s.signature;
      }
      expect([...seen].sort()).toEqual([...content.slots.chatTools].sort());
    }
  });

  it("RT-AI-01 R-GEN-01: a model that swaps a chat for Email (or any channel not in the chat tools) is rejected; the fallback keeps a chat tool", async () => {
    const t = chatTemplates[0];
    const allowed = allowedValues(t, content.slots, "Marketing");
    const good = Object.fromEntries(Object.entries(allowed).map(([k, v]) => [k, v[0]]));
    for (const bad of ["Email", "Text message", "Meeting", "WhatsApp"]) expect(validateSlotValues({ ...good, chat: bad }, allowed)).toMatchObject({ ok: false });
    const events: EventInput[] = [];
    const { model } = recordingModel(() => reply(JSON.stringify({ ...good, chat: "Email" })));
    const s = await writeScenario({ ...base, template: t, model, log: async (e) => void events.push(e) });
    expect(s.source).toBe("fallback");
    expect(content.slots.chatTools).toContain(s.filled.channel);
    expect(events.some((e) => e.step === "s4b" && e.payload?.outcome === "rejected" && String(e.payload?.reason).includes("chat"))).toBe(true);
  });

  it("R-QC-01: the quality check refuses a {chat} channel that became email, and any change to a fixed channel", () => {
    const t = chatTemplates[0];
    const values = Object.fromEntries(Object.entries(allowedValues(t, content.slots, "Tech")).map(([k, v]) => [k, v[0]]));
    const { filled } = fillTemplate(t, values, content.slots, "Sam");
    expect(qualityCheck(filled, t, { chatTools: content.slots.chatTools }).passed).toBe(true);
    const email = { ...structuredClone(filled), channel: "Email" } as Template;
    const qc = qualityCheck(email, t, { chatTools: content.slots.chatTools });
    expect(qc.passed).toBe(false);
    expect(qc.checks.channelOk).toBe(false);
    // Without the list of chat tools, nothing counts as a chat tool.
    expect(qualityCheck(filled, t).checks.channelOk).toBe(false);
    // An unfilled {chat} is an unfilled slot.
    expect(qualityCheck({ ...structuredClone(filled), channel: CHANNEL_SLOT } as Template, t, { chatTools: content.slots.chatTools }).checks.slotsFilled).toBe(false);

    const c1 = T("C1");
    const c1Filled = fillTemplate(c1, Object.fromEntries(Object.entries(allowedValues(c1, content.slots, "Tech")).map(([k, v]) => [k, v[0]])), content.slots, "Sam").filled;
    expect(qualityCheck(c1Filled, c1).checks.channelOk).toBe(true);
    expect(qualityCheck({ ...c1Filled, channel: "Slack" } as Template, c1, { chatTools: content.slots.chatTools }).checks.channelOk).toBe(false);
  });

  it("R-QC-01: content refuses any slot in a channel other than exactly {chat}", () => {
    const c1 = T("C1");
    expect(channelProblems(c1, content.slots)).toEqual([]);
    expect(channelProblems({ ...c1, channel: CHANNEL_SLOT }, content.slots)).toEqual([]);
    expect(channelProblems({ ...c1, channel: "{project}" }, content.slots)[0]).toMatch(/exactly "\{chat\}"/);
    expect(channelProblems({ ...c1, channel: "{chat} or Email" }, content.slots)[0]).toMatch(/exactly "\{chat\}"/);
    const dir = contentCopy((d) => {
      const f = path.join(d, "templates", "C1.json");
      fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, "utf8")), channel: "{manager}" }));
    });
    expect(() => loadContentFrom(dir)).toThrow(ContentError);
    const noTools = contentCopy((d) => {
      const f = path.join(d, "slots.json");
      const s = JSON.parse(fs.readFileSync(f, "utf8"));
      delete s.chatTools;
      fs.writeFileSync(f, JSON.stringify(s));
    });
    expect(() => loadContentFrom(noTools)).toThrow(/chatTools/);
  });
});

describe("Module 20: new channels and subjects in content", () => {
  it("the new drafts use Slack or Teams through {chat}, a text message, and an email subject line", () => {
    expect(T("C9")).toMatchObject({ status: "draft", channel: CHANNEL_SLOT });
    expect(T("P7")).toMatchObject({ status: "draft", channel: "Text message" });
    expect(T("C10")).toMatchObject({ status: "draft", channel: "Email", subject: "Re: {project} kickoff" });
  });

  it("R-QC-01: a subject is filled like any text, counted against its length limit, and shown to the model as context only", async () => {
    const t = T("C10");
    const s = await writeScenario({ ...base, template: t, model: failingModel });
    expect(s.filled.subject).toMatch(/^Re: .+ kickoff$/);
    expect(s.filled.subject).not.toContain("{");
    const long = { ...structuredClone(s.filled), subject: "Re: " + "x".repeat(130) } as Template;
    expect(qualityCheck(long, t).checks.lengthsOk).toBe(false);
    expect(buildScenarioRequest(t, allowedValues(t, content.slots, "Tech"), "Tech", null)).toContain("Email subject: Re: {project} kickoff");
  });

  it("R-EXPL-01: the explanation request names the filled channel (Slack or Teams), never the {chat} placeholder", async () => {
    const t = chatTemplates.find((x) => x.format === "mc")!;
    const s = await writeScenario({ ...base, template: t, model: failingModel });
    const req = buildExplainRequest(s.filled, s.sender, t.format === "mc" ? t.best : [], 10);
    expect(req).toContain(`(${s.filled.channel}, stakes`);
    expect(req).not.toContain(CHANNEL_SLOT);
  });
});
