"use client";

/** The learner's equipped look, so scenario bubbles can show "You" as the learner's own avatar. */
import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_EQUIPPED, lookFor } from "@/lib/engine/store";
import type { Look } from "@/lib/sprites/look";
import type { BackdropId } from "@/lib/sprites/scenes";

export interface LearnerLook {
  look: Look;
  backdrop: BackdropId;
}

const fallback: LearnerLook = { look: lookFor(DEFAULT_EQUIPPED), backdrop: "office" };
const Ctx = createContext<LearnerLook>(fallback);

export function LearnerLookProvider({ value, children }: { value: LearnerLook; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLearnerLook = () => useContext(Ctx);
