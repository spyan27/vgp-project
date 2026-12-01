import { describe, expect, it } from "vitest";
import { buildEvent, redact } from "@/lib/events";

describe("event logger (CLAUDE.md §12)", () => {
  it("R-PRIV-01: email, writing goals and free-text notes are redacted from payloads", () => {
    const e = buildEvent({
      userId: "u1",
      step: "signup",
      tag: "INPUT",
      payload: { role: "Intern", email: "sam@example.com", writingGoals: "Email Jane at Acme", nested: { note: "hi", ok: 1 } },
    });
    expect(e.payload).not.toContain("sam@example.com");
    expect(e.payload).not.toContain("Acme");
    expect(JSON.parse(e.payload)).toEqual({ role: "Intern", email: "[redacted]", writingGoals: "[redacted]", nested: { note: "[redacted]", ok: 1 } });
  });

  it("R-PRIV-01: redaction also walks arrays", () => {
    expect(redact([{ email: "x@y.z" }])).toEqual([{ email: "[redacted]" }]);
  });

  it("R-SEL-01: events carry their step, tag and rule ID", () => {
    const e = buildEvent({ userId: "u1", step: "s3", tag: "RULE", ruleId: "R-SEL-01", payload: { skill: "prio" } });
    expect(e).toMatchObject({ userId: "u1", step: "s3", tag: "RULE", ruleId: "R-SEL-01" });
  });

  it("R-SEL-01: unknown steps, tags and malformed rule IDs are refused", () => {
    expect(() => buildEvent({ step: "nope" as any, tag: "RULE" })).toThrow();
    expect(() => buildEvent({ step: "s3", tag: "AI" as any })).toThrow();
    expect(() => buildEvent({ step: "s3", tag: "RULE", ruleId: "SEL-1" })).toThrow();
  });
});
