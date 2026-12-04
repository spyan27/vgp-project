/**
 * Renders hand-drawn pixel art (lib/sprites) as crisp SVG. Server-safe: no
 * hooks, so it works in server and client components alike. Decorative by
 * default (aria-hidden); pass `label` when the picture carries meaning.
 */
import type { CSSProperties } from "react";
import { SPRITE_H, SPRITE_W, toPaths, type Pixels } from "@/lib/sprites/compose";
import { drawLook, type Look, type Pose } from "@/lib/sprites/look";
import { drawDesk, drawScene, drawTable, SCENE_H, SCENE_W, type SceneId } from "@/lib/sprites/scenes";

type Paths = { fill: string; d: string }[];
const cache = new Map<string, Paths>();
function cached(key: string, make: () => Paths): Paths {
  const hit = cache.get(key);
  if (hit) return hit;
  const v = make();
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  cache.set(key, v);
  return v;
}

function Svg({ paths, w, h, label, className, style }: { paths: Paths; w: number; h: number; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      style={style}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {paths.map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  );
}

/** Full-body character. Width is set by the caller (height follows the 24 × 44 grid). */
export function Sprite({ look, pose, label, className, style }: { look: Look; pose?: Pose; label?: string; className?: string; style?: CSSProperties }) {
  const paths = cached(`s|${JSON.stringify(look)}|${JSON.stringify(pose ?? {})}`, () => toPaths(drawLook(look, pose)));
  return <Svg paths={paths} w={SPRITE_W} h={SPRITE_H} label={label} className={className} style={style} />;
}

/** Head-and-shoulders crop for chat bubbles and small avatars. */
export const PORTRAIT_CROP = { x: 3, y: 2, w: 18, h: 18 };

export function Portrait({ look, size = 48, label, bg = "var(--surface)", className }: { look: Look; size?: number; label?: string; bg?: string; className?: string }) {
  const paths = cached(`p|${JSON.stringify(look)}`, () => toPaths(drawLook(look), PORTRAIT_CROP));
  return (
    <span className={`inline-flex shrink-0 items-end justify-center overflow-hidden rounded-[14px] border-2 border-b-4 border-line ${className ?? ""}`} style={{ width: size, height: size, background: bg }}>
      <Svg paths={paths} w={PORTRAIT_CROP.w} h={PORTRAIT_CROP.h} label={label} className="h-full w-full" />
    </span>
  );
}

export function SceneArt({ scene, layer = "back", className, label }: { scene: SceneId; layer?: "back" | "desk" | "table"; className?: string; label?: string }) {
  const paths = cached(`scene|${scene}|${layer}`, () => toPaths(layer === "desk" ? drawDesk() : layer === "table" ? drawTable() : drawScene(scene)));
  return <Svg paths={paths} w={SCENE_W} h={SCENE_H} label={label} className={className} />;
}

/** Pixels → paths, for one-off art. */
export function PixelArt({ pixels, label, className }: { pixels: Pixels; label?: string; className?: string }) {
  return <Svg paths={toPaths(pixels)} w={pixels[0]?.length ?? 0} h={pixels.length} label={label} className={className} />;
}

/**
 * A character standing in a backdrop. The sprite's height is about 61% of the
 * stage, so the sprite's pixels match the scene's pixels.
 */
export function Stage({ look, scene, pose, className, label, children }: { look: Look; scene: SceneId; pose?: Pose; className?: string; label?: string; children?: React.ReactNode }) {
  return (
    <div className={`relative aspect-[16/9] w-full overflow-hidden ${className ?? ""}`} role={label ? "img" : undefined} aria-label={label}>
      <SceneArt scene={scene} className="absolute inset-0 h-full w-full" />
      <Sprite look={look} pose={pose} className="absolute bottom-[3%] left-1/2 h-[61%] -translate-x-1/2" />
      {children}
    </div>
  );
}
