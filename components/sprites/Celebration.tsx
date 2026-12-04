"use client";

/** The learner's avatar jumping with a trophy, for level-up and mastery moments. */
import { useLearnerLook } from "./LookContext";
import { Sprite } from "./Sprite";

export function CelebrationSprite() {
  const { look } = useLearnerLook();
  return (
    <div className="mx-auto w-28" aria-hidden="true">
      <Sprite look={{ ...look, held: "trophy" }} pose={{ happy: true, mouth: "grin" }} className="sprite-jump w-full" />
    </div>
  );
}
