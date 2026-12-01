import type { SkillSnapshot } from "@/lib/engine/selection";

export const snap = (over: Partial<SkillSnapshot> & Pick<SkillSnapshot, "skill">): SkillSnapshot => ({
  currentLevel: 0,
  baselineScore: 5,
  confidence: 3,
  proMastered: false,
  scoresAtCurrentLevel: [],
  lastPracticedAt: null,
  ...over,
});
