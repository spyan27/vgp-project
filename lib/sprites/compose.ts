/**
 * Pixel-sprite engine. Every sprite in the app is hand-drawn pixel art: grids
 * of characters in lib/sprites/parts.ts, one character per pixel. A character
 * is a stack of parts (paper-doll style) plus a palette that maps each
 * character to a color. Pure functions only, so it runs on the server, in the
 * browser and in tests.
 */

/** A hand-drawn layer. `rows` are equal-length strings; "." is transparent. */
export interface Part {
  x: number;
  y: number;
  rows: string[];
  /** Colors that apply to this part only (for items with their own colors). */
  palette?: Palette;
}

/** Character → CSS color. Lowercase keys default to a darker shade of their uppercase key. */
export type Palette = Record<string, string>;

export const SPRITE_W = 24;
/** Body rows 0-39 plus 4 rows of headroom for hats, buns and big hair. */
export const SPRITE_H = 44;
export const HEADROOM = 4;

/** Fixed colors shared by every sprite. */
export const BASE_PALETTE: Palette = {
  K: "#241d2b", // outline
  E: "#1b1622", // eyes
  W: "#f7f3ea", // white
  O: "rgba(20,16,30,0.18)", // ground shadow
  G: "#3a3346", // glasses frames, metal
  L: "#bfe3f2", // lenses
};

function clamp(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/** Darken (amt < 0) or lighten (amt > 0) a #rrggbb color. */
export function shade(hex: string, amt: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const out = ch.map((c) => clamp(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt));
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Resolve a character to a color: part palette, then sprite palette, then shared colors; lowercase falls back to a shade. */
export function resolveColor(ch: string, palettes: Palette[]): string | null {
  if (ch === ".") return null;
  for (const p of palettes) if (p[ch]) return p[ch];
  if (ch >= "a" && ch <= "z") {
    const up = resolveColor(ch.toUpperCase(), palettes);
    return up ? shade(up, -0.22) : null;
  }
  return null;
}

/** Paint `top` over `under`. Translucent colors (rgba) are mixed into the pixel below. */
export function blend(top: string, under: string | null): string {
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(top);
  if (!m || !under || !under.startsWith("#")) return top;
  const a = Number(m[4]);
  const u = parseInt(under.slice(1), 16);
  const ch = [(u >> 16) & 255, (u >> 8) & 255, u & 255].map((v, i) => clamp(Number(m[i + 1]) * a + v * (1 - a)));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** A composed sprite: a W×H grid of colors (null = transparent). */
export type Pixels = (string | null)[][];

export function compose(parts: Part[], palette: Palette, w = SPRITE_W, h = SPRITE_H, dy0 = HEADROOM): Pixels {
  const grid: Pixels = Array.from({ length: h }, () => Array<string | null>(w).fill(null));
  for (const part of parts) {
    const palettes = [part.palette ?? {}, palette, BASE_PALETTE];
    part.rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const ch = row[dx];
        if (ch === ".") continue;
        // "_" erases what is below (lets a hat cut the top of a hairstyle).
        const x = part.x + dx;
        const y = part.y + dy + dy0;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (ch === "_") {
          grid[y][x] = null;
          continue;
        }
        const c = resolveColor(ch, palettes);
        if (c) grid[y][x] = blend(c, grid[y][x]);
      }
    });
  }
  return grid;
}

/** Flip a part horizontally inside the sprite canvas (for mirrored poses). */
export function mirror(p: Part, w = SPRITE_W): Part {
  const width = p.rows[0]?.length ?? 0;
  return { ...p, x: w - p.x - width, rows: p.rows.map((r) => [...r].reverse().join("")) };
}

/** One SVG path per color, built from horizontal runs: few DOM nodes, crisp edges. */
export function toPaths(px: Pixels, crop?: { x: number; y: number; w: number; h: number }): { fill: string; d: string }[] {
  const c = crop ?? { x: 0, y: 0, w: px[0]?.length ?? 0, h: px.length };
  const byColor = new Map<string, string[]>();
  for (let y = c.y; y < c.y + c.h; y++) {
    const row = px[y];
    if (!row) continue;
    let x = c.x;
    while (x < c.x + c.w) {
      const col = row[x];
      if (!col) {
        x++;
        continue;
      }
      let end = x + 1;
      while (end < c.x + c.w && row[end] === col) end++;
      const seg = `M${x - c.x} ${y - c.y}h${end - x}v1h${x - end}z`;
      const list = byColor.get(col);
      if (list) list.push(seg);
      else byColor.set(col, [seg]);
      x = end;
    }
  }
  return [...byColor.entries()].map(([fill, segs]) => ({ fill, d: segs.join("") }));
}
