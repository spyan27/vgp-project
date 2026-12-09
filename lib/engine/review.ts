/**
 * The structured part of the feedback sheet (CLAUDE.md §10, R-EXPL-01).
 * Built only from the answer key: a direct right/wrong verdict for each part
 * of the answer, plus the key's own reasoning for the learner's choice and for
 * the best answer. Pure; no I/O. The AI explanation (at most 3 sentences)
 * sits above this and is validated separately.
 */
import { BUILD_BEST_PTS, type Template, type WritingStyle } from "../content/schema";
import type { LearnerResponse } from "./scoring";

export interface ChoiceReview {
  text: string;
  pts: number;
  max: number;
  why: string;
  /** Short note for this learner's writing style, from the key (CLAUDE.md §14). Absent when the option has none. */
  coach?: string;
}

export type Review =
  | { format: "mc"; correct: boolean; yours: ChoiceReview; best: ChoiceReview | null }
  | { format: "branch"; steps: { prompt: string; correct: boolean; yours: ChoiceReview; best: ChoiceReview | null }[] }
  | {
      format: "order";
      correct: boolean;
      rightSpots: number;
      total: number;
      /** In the correct order. `why` is present when tile reasons may be served. */
      tiles: { text: string; correctPos: number; yourPos: number; correct: boolean; why?: string }[];
      /** The same tiles in the learner's order, for the side-by-side "Your order / Best order" view. */
      yours: { text: string; yourPos: number; correctPos: number; correct: boolean }[];
      whyOrder: string;
    }
  | {
      format: "build";
      correct: boolean;
      rightBlanks: number;
      total: number;
      /** One entry per part, in order. `best` is the keyed tile, present only when yours isn't it. */
      blanks: {
        label: string;
        correct: boolean;
        /** `belongsIn`: the part your tile is the best fit for, when it's a different one. */
        yours: { text: string; pts: number; max: number; why: string; belongsIn?: string };
        best: { text: string; why: string } | null;
      }[];
      whyReply: string;
    };

const strip = (s: string) => s.replace(/^[“"]|[”"]$/g, "");

/** `t` must be the filled template the learner saw; `tileReasons` must be filled too. */
export function buildReview(t: Template, r: LearnerResponse, tileReasons: Record<string, string> | null, style: WritingStyle | null = null): Review {
  if (t.format === "mc") {
    const mine = t.options.find((o) => o.id === r)!;
    const best = t.options.find((o) => o.id === t.best)!;
    const c = (o: typeof mine): ChoiceReview => ({ text: strip(o.text), pts: o.pts, max: 10, why: o.why, ...(style && o.coach?.[style] ? { coach: o.coach[style] } : {}) });
    return { format: "mc", correct: mine.id === best.id, yours: c(mine), best: mine.id === best.id ? null : c(best) };
  }
  if (t.format === "branch") {
    const picks = r as [string, string];
    return {
      format: "branch",
      steps: t.steps.map((s, i) => {
        const mine = s.options.find((o) => o.id === picks[i])!;
        const best = s.options.find((o) => o.id === s.best)!;
        const c = (o: typeof mine): ChoiceReview => ({ text: strip(o.text), pts: o.pts, max: 5, why: o.why });
        return { prompt: s.prompt, correct: mine.id === best.id, yours: c(mine), best: mine.id === best.id ? null : c(best) };
      }),
    };
  }
  if (t.format === "build") {
    const fill = r as string[];
    const tile = (id: string) => t.tiles.find((x) => x.id === id)!;
    const blanks = t.blanks.map((b, i) => {
      const mine = tile(fill[i]);
      const home = t.blanks.find((x) => x.best === mine.id && x.id !== b.id);
      const correct = mine.id === b.best;
      return {
        label: b.label,
        correct,
        yours: { text: strip(mine.text), pts: b.pts[mine.id] ?? 0, max: BUILD_BEST_PTS, why: mine.why, ...(home ? { belongsIn: home.label } : {}) },
        best: correct ? null : { text: strip(tile(b.best).text), why: tile(b.best).why },
      };
    });
    const rightBlanks = blanks.filter((b) => b.correct).length;
    return { format: "build", correct: rightBlanks === blanks.length, rightBlanks, total: blanks.length, blanks, whyReply: t.whyReply };
  }
  const order = r as string[];
  const tiles = t.correct.map((id, i) => {
    const yourPos = order.indexOf(id) + 1;
    return {
      text: strip(t.items.find((x) => x.id === id)!.text),
      correctPos: i + 1,
      yourPos,
      correct: yourPos === i + 1,
      ...(tileReasons?.[id] ? { why: tileReasons[id] } : {}),
    };
  });
  const rightSpots = tiles.filter((x) => x.correct).length;
  const yours = [...tiles].sort((a, b) => a.yourPos - b.yourPos).map(({ text, yourPos, correctPos, correct }) => ({ text, yourPos, correctPos, correct }));
  return { format: "order", correct: rightSpots === tiles.length, rightSpots, total: tiles.length, tiles, yours, whyOrder: t.whyOrder };
}
