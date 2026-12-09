/**
 * Success metrics (CLAUDE.md §12). Pure functions over plain rows so they can
 * be unit tested; scripts/metrics.ts loads the rows and writes CSV files.
 * Learners are identified by id only, never by name or email.
 */
import { PILOT_DAYS } from "./types";

export interface MUser { id: string; pilotStartDate: Date; isDemo: boolean }
export interface MSkill { userId: string; skill: string; baselineScore: number | null; startLevel: number | null; unlockedLevel: number; proMastered: boolean }
export interface MAttempt { userId: string; templateId: string; skill: string; level: number; score: number; kind: string; createdAt: Date; explanationSource: string | null; id: string; /** path | mix (Mix tab); missing means path. */ mode?: string }
export interface MScenario { source: string }
export interface MReport { attemptId: string }
export interface MEvent { step: string; payload: string }

export interface MetricsInput { users: MUser[]; skills: MSkill[]; attempts: MAttempt[]; scenarios: MScenario[]; reports: MReport[]; events: MEvent[] }

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (x: number | null, d = 2) => (x === null ? null : Math.round(x * 10 ** d) / 10 ** d);

export function computeMetrics(input: MetricsInput) {
  const users = input.users;
  const ids = new Set(users.map((u) => u.id));
  const skills = input.skills.filter((s) => ids.has(s.userId));
  const attempts = input.attempts.filter((a) => ids.has(a.userId));
  const practice = attempts.filter((a) => a.kind === "practice").sort((a, b) => +a.createdAt - +b.createdAt);

  // Engagement: ≥ 6 scored practice challenges within 28 days of pilot start. Target ≥ 75%.
  const engagement = users.map((u) => {
    const end = +u.pilotStartDate + PILOT_DAYS * 86_400_000;
    const n = practice.filter((a) => a.userId === u.id && +a.createdAt >= +u.pilotStartDate && +a.createdAt < end).length;
    return { userId: u.id, challengesIn28Days: n, met: n >= 6 };
  });
  const engagementShare = users.length ? engagement.filter((e) => e.met).length / users.length : null;

  // Learning: last-3 average at the starting level − baseline, per skill, learners with ≥ 3 such attempts. Target ≥ +2.0.
  const learning = ["comm", "prio", "meet", "mist"].map((skill) => {
    const gains = skills
      .filter((s) => s.skill === skill && s.baselineScore !== null)
      .flatMap((s) => {
        const at = practice.filter((a) => a.userId === s.userId && a.skill === skill && a.level === (s.startLevel ?? 0)).map((a) => a.score);
        return at.length >= 3 ? [avg(at.slice(-3))! - s.baselineScore!] : [];
      });
    return { skill, learners: gains.length, averageGain: round(avg(gains)), met: gains.length ? avg(gains)! >= 2 : null };
  });

  // Transfer: week-four assessment − baseline, per skill. Reported, no target.
  const transfer = ["comm", "prio", "meet", "mist"].map((skill) => {
    const diffs = skills
      .filter((s) => s.skill === skill && s.baselineScore !== null)
      .flatMap((s) => {
        const a = attempts.filter((x) => x.userId === s.userId && x.skill === skill && x.kind === "assessment").at(-1);
        return a ? [a.score - s.baselineScore!] : [];
      });
    return { skill, learners: diffs.length, averageChange: round(avg(diffs)) };
  });

  // Progression: share of units mastered per learner.
  const progression = users.map((u) => {
    const mine = skills.filter((s) => s.userId === u.id);
    const mastered = mine.reduce((n, s) => n + Math.min(2, s.unlockedLevel) + (s.proMastered ? 1 : 0), 0);
    const total = mine.length * 3;
    return { userId: u.id, unitsMastered: mastered, unitsTotal: total, share: total ? round(mastered / total) : null };
  });

  // Content quality: templates with ≥ 2 reports, or whose attempts average > 3 points below those learners' overall average.
  const reportsByAttempt = new Map<string, number>();
  input.reports.forEach((r) => reportsByAttempt.set(r.attemptId, (reportsByAttempt.get(r.attemptId) ?? 0) + 1));
  const overall = new Map<string, number>();
  for (const id of ids) {
    const a = avg(practice.filter((x) => x.userId === id).map((x) => x.score));
    if (a !== null) overall.set(id, a);
  }
  const templateIds = [...new Set(practice.map((a) => a.templateId))].sort();
  const contentQuality = templateIds.map((templateId) => {
    const rows = practice.filter((a) => a.templateId === templateId);
    const reports = rows.reduce((n, a) => n + (reportsByAttempt.get(a.id) ?? 0), 0);
    const gap = avg(rows.map((a) => a.score - (overall.get(a.userId) ?? a.score)));
    const flagged = reports >= 2 || (gap !== null && gap < -3);
    return { templateId, attempts: rows.length, averageScore: round(avg(rows.map((a) => a.score))), gapVsLearnersOverall: round(gap), reports, flagged };
  });

  // AI reliability: fallback share for scenarios and explanations; median model latency. Target < 10% fallback.
  const scenarioFallback = input.scenarios.length ? input.scenarios.filter((s) => s.source === "fallback").length / input.scenarios.length : null;
  const explained = practice.filter((a) => a.explanationSource);
  const explanationFallback = explained.length ? explained.filter((a) => a.explanationSource === "fallback").length / explained.length : null;
  const latencies = input.events
    .filter((e) => e.step === "s4b" || e.step === "s7")
    .map((e) => {
      try {
        return (JSON.parse(e.payload) as { latencyMs?: number }).latencyMs;
      } catch {
        return undefined;
      }
    })
    .filter((x): x is number => typeof x === "number");
  const ai = {
    scenarios: input.scenarios.length,
    scenarioFallbackShare: round(scenarioFallback),
    explanations: explained.length,
    explanationFallbackShare: round(explanationFallback),
    medianModelLatencyMs: median(latencies),
    modelCalls: latencies.length,
  };

  // Where practice came from: the lesson path or the Mix tab (CLAUDE.md §14). Reported, no target.
  const modes = (["path", "mix"] as const).map((mode) => {
    const rows = practice.filter((a) => (a.mode ?? "path") === mode);
    return { mode, attempts: rows.length, learners: new Set(rows.map((a) => a.userId)).size, averageScore: round(avg(rows.map((a) => a.score))) };
  });
  const mixShare = practice.length ? modes[1].attempts / practice.length : null;

  const summary = [
    { objective: "Engagement", metric: "Share of learners with ≥ 6 scored practice challenges in 28 days", value: round(engagementShare), target: ">= 0.75", met: engagementShare === null ? "" : String(engagementShare >= 0.75) },
    ...learning.map((l) => ({ objective: "Learning", metric: `${l.skill}: avg(last-3 at start level − baseline), n=${l.learners}`, value: l.averageGain, target: ">= 2.0", met: l.met === null ? "" : String(l.met) })),
    ...transfer.map((t) => ({ objective: "Transfer", metric: `${t.skill}: avg(week-four − baseline), n=${t.learners}`, value: t.averageChange, target: "reported", met: "" })),
    { objective: "Progression", metric: "Mean share of units mastered per learner", value: round(avg(progression.map((p) => p.share ?? 0))), target: "reported", met: "" },
    { objective: "Content quality", metric: "Templates flagged (≥ 2 reports or > 3 points below learners' average)", value: contentQuality.filter((c) => c.flagged).length, target: "0 unreviewed", met: "" },
    { objective: "AI reliability", metric: "Scenario fallback share", value: ai.scenarioFallbackShare, target: "< 0.10", met: ai.scenarioFallbackShare === null ? "" : String(ai.scenarioFallbackShare < 0.1) },
    { objective: "AI reliability", metric: "Explanation fallback share", value: ai.explanationFallbackShare, target: "< 0.10", met: ai.explanationFallbackShare === null ? "" : String(ai.explanationFallbackShare < 0.1) },
    { objective: "AI reliability", metric: "Median model latency (ms)", value: ai.medianModelLatencyMs, target: "reported", met: "" },
    { objective: "Engagement", metric: "Share of scored practice challenges from the Mix tab", value: round(mixShare), target: "reported", met: "" },
  ];

  return { summary, engagement, learning, transfer, progression, contentQuality, ai: [ai], modes };
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
