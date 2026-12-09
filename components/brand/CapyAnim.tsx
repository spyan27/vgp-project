/**
 * The mascot's loops on "Writing your scenario" (lib/sprites/capy-anim.ts): tightening its
 * tie, typing on a laptop, or sipping a coffee. Server-safe: no hooks.
 *
 * Every slot of the loop is its own <g>; CSS (`.capy-anim` in globals.css)
 * shows one slot at a time with step timing and negative delays, so the loop
 * runs with no JavaScript timer. Under reduced motion the slots are hidden and
 * one still frame is shown instead (R-A11Y-01). Decorative: hidden from screen
 * readers, since the screen's own text says what is loading.
 */
import type { CSSProperties } from "react";
import { toPaths } from "@/lib/sprites/compose";
import { ANIM_H, ANIM_SEQUENCE, ANIM_SLOT_MS, ANIM_SLOTS, ANIM_STILL, ANIM_W, drawAnimFrame, type CapyAnimId } from "@/lib/sprites/capy-anim";

type Paths = { fill: string; d: string }[];
const cache = new Map<string, Paths>();
function framePaths(id: CapyAnimId, frame: number): Paths {
  const key = `${id}|${frame}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = toPaths(drawAnimFrame(id, frame));
    cache.set(key, hit);
  }
  return hit;
}

function Frame({ id, frame }: { id: CapyAnimId; frame: number }) {
  return framePaths(id, frame).map((p) => <path key={p.fill} fill={p.fill} d={p.d} />);
}

/** Delay that puts slot `k` on screen during its share of the loop: the loop starts (ANIM_SLOTS − k) slots in. */
export const slotDelayMs = (k: number) => -(((ANIM_SLOTS - k) % ANIM_SLOTS) * ANIM_SLOT_MS);

/** `size` is the drawing's width in px; the height follows the canvas. */
export function CapyAnim({ anim, size = 160, className = "" }: { anim: CapyAnimId; size?: number; className?: string }) {
  const style = { "--capy-loop": `${ANIM_SLOTS * ANIM_SLOT_MS}ms` } as CSSProperties;
  return (
    <svg
      viewBox={`0 0 ${ANIM_W} ${ANIM_H}`}
      width={size}
      height={(size * ANIM_H) / ANIM_W}
      className={`capy-anim ${className}`}
      style={style}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      data-anim={anim}
    >
      {ANIM_SEQUENCE[anim].map((frame, k) => (
        <g key={k} className="capy-slot" style={{ animationDelay: `${slotDelayMs(k)}ms` }}>
          <Frame id={anim} frame={frame} />
        </g>
      ))}
      <g className="capy-still">
        <Frame id={anim} frame={ANIM_STILL[anim]} />
      </g>
    </svg>
  );
}
