/**
 * The re:written mascot: a capybara sitting in its loaf pose in a navy suit
 * and teal tie, hand-drawn as pixel art in lib/sprites/capy.ts (the same engine and
 * style as the store avatars) and rendered as crisp SVG. No image files.
 * Decorative unless given a label.
 *
 * Moods: happy (default), cheer (a big win), think (waiting, working on it),
 * oops (a miss or an error). The mascot never reveals whether an answer is
 * right before Check.
 */
import { toPaths } from "@/lib/sprites/compose";
import { CAPY_H, CAPY_W, drawCapy, type CapyMood } from "@/lib/sprites/capy";

export type { CapyMood };

const cache = new Map<string, { fill: string; d: string }[]>();
function paths(mood: CapyMood, suit: boolean) {
  const key = `${mood}|${suit}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = toPaths(drawCapy(mood, suit));
    cache.set(key, hit);
  }
  return hit;
}

/** `size` is the drawing's width in px; the height follows the 28 × 19 grid. */
export function Capy({ mood = "happy", size = 48, suit = true, label, className }: { mood?: CapyMood; size?: number; suit?: boolean; label?: string; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${CAPY_W} ${CAPY_H}`}
      width={size}
      height={(size * CAPY_H) / CAPY_W}
      className={className}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {paths(mood, suit).map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  );
}

/**
 * The wordmark: the mascot beside "re:written". `size` is the mascot's height, so the loaf lines up with the name.
 * "re:" is teal, like the subject line of a reply; the name is one text run, so screen readers read it once.
 */
export function Logo({ size = 32, showName = true, nameClass = "" }: { size?: number; showName?: boolean; nameClass?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Capy size={Math.round((size * CAPY_W) / CAPY_H)} />
      {showName && (
        <span className={`font-extrabold tracking-tight text-ink ${nameClass}`}>
          <span className="text-primary">re:</span>written
        </span>
      )}
    </span>
  );
}

/** The mascot with a short speech bubble beside it. The line is visible text, so screen readers read it once. */
export function CapySays({ mood = "happy", children, size = 60, className = "" }: { mood?: CapyMood; children: React.ReactNode; size?: number; className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Capy mood={mood} size={size} className={mood === "think" ? "capy-think shrink-0" : "capy-bob shrink-0"} />
      <p className="relative rounded-[14px] border-2 border-line bg-card px-3 py-1.5 text-sm font-extrabold text-ink">{children}</p>
    </div>
  );
}
