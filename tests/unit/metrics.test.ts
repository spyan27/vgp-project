import { describe, expect, it } from "vitest";
import { computeMetrics, toCsv, type MAttempt } from "@/lib/metrics";

const day = (n: number) => new Date(Date.UTC(2026, 10, 1 + n, 15));
let k = 0;
const att = (userId: string, templateId: string, score: number, d: number, over: Partial<MAttempt> = {}): MAttempt => ({
  id: `a${k++}`, userId, templateId, skill: "prio", level: 0, score, kind: "practice", createdAt: day(d), explanationSource: "model", ...over,
});

describe("metrics export (CLAUDE.md §12)", () => {
  const users = [
    { id: "u1", pilotStartDate: day(0), isDemo: false },
    { id: "u2", pilotStartDate: day(0), isDemo: false },
  ];
  const skills = [
    { userId: "u1", skill: "prio", baselineScore: 4, startLevel: 0, unlockedLevel: 1, proMastered: false },
    { userId: "u2", skill: "prio", baselineScore: 6, startLevel: 0, unlockedLevel: 0, proMastered: false },
  ];
  const attempts: MAttempt[] = [
    ...[1, 2, 3, 4, 5, 6].map((d) => att("u1", "P1", 8, d)),
    att("u1", "P4", 9, 30), // outside 28 days
    att("u2", "P1", 5, 1),
    att("u2", "P4", 1, 2, { explanationSource: "fallback" }),
    att("u2", "P1", 9, 3),
    att("u1", "A-prio", 9, 23, { kind: "assessment", templateId: "A-prio" }),
  ];

  it("R-ASMT-01 R-MAST-01: engagement, learning, transfer and progression follow the spec definitions", () => {
    const m = computeMetrics({ users, skills, attempts, scenarios: [{ source: "model" }, { source: "fallback" }], reports: [], events: [] });
    expect(m.engagement).toEqual([
      { userId: "u1", challengesIn28Days: 6, met: true },
      { userId: "u2", challengesIn28Days: 3, met: false },
    ]);
    const prio = m.learning.find((l) => l.skill === "prio")!;
    // u1: last 3 at start = 8,9,8? sorted by date: 8×6 then 9 (day 30) → last3 = 8,8,9 → 8.33 − 4 = 4.33; u2: 5,1,9 → 5 − 6 = −1 → avg 1.67
    expect(prio).toMatchObject({ learners: 2, averageGain: 1.67, met: false });
    expect(m.transfer.find((t) => t.skill === "prio")).toMatchObject({ learners: 1, averageChange: 5 });
    expect(m.progression[0]).toMatchObject({ userId: "u1", unitsMastered: 1, unitsTotal: 3 });
    expect(m.ai[0]).toMatchObject({ scenarioFallbackShare: 0.5 });
  });

  it("R-QC-01: templates with ≥ 2 reports or > 3 points below learners' average are flagged", () => {
    const reports = [{ attemptId: attempts[0].id }, { attemptId: attempts[1].id }];
    const extra = [att("u1", "P9", 2, 7), att("u2", "P9", 1, 8)];
    const m = computeMetrics({ users, skills, attempts: [...attempts, ...extra], scenarios: [], reports, events: [] });
    const by = (id: string) => m.contentQuality.find((c) => c.templateId === id)!;
    expect(by("P1")).toMatchObject({ reports: 2, flagged: true });
    expect(by("P4").flagged).toBe(false); // u1 +1.0, u2 −3.8 → mean −1.4: not flagged
    expect(by("P9").flagged).toBe(true); // both learners far below their own averages
  });

  it("R-PRIV-01: CSV output never needs names or emails and escapes commas", () => {
    expect(toCsv([{ a: "x,y", b: 1 }])).toBe('a,b\n"x,y",1\n');
  });
});
