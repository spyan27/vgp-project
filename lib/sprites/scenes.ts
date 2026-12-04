/**
 * Pixel backdrops (128 × 72) for profile cards, the store stage and
 * cutscenes. Composed by hand from rectangles and small hand-drawn props; no
 * images. Deterministic (seeded), so server and client render the same pixels.
 */
import { compose, type Palette, type Part, type Pixels } from "./compose";

export const SCENE_W = 128;
export const SCENE_H = 72;
/** Row where the floor starts; characters stand with their feet near the bottom. */
export const FLOOR_Y = 50;

export const BACKDROPS = ["office", "home", "cafe", "rooftop", "night", "space"] as const;
export type BackdropId = (typeof BACKDROPS)[number];
export type SceneId = BackdropId | "meeting";

type Grid = Pixels;

function blank(): Grid {
  return Array.from({ length: SCENE_H }, () => Array<string | null>(SCENE_W).fill(null));
}
function rect(g: Grid, x: number, y: number, w: number, h: number, c: string) {
  for (let j = Math.max(0, y); j < Math.min(SCENE_H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(SCENE_W, x + w); i++) g[j][i] = c;
}
function px(g: Grid, x: number, y: number, c: string) {
  if (x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H) g[y][x] = c;
}
/** Checkerboard dither between two colors (soft gradients, pixel-style). */
function dither(g: Grid, x: number, y: number, w: number, h: number, a: string, b: string) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(g, i, j, (i + j) % 2 ? a : b);
}
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}
/** Stamp a hand-drawn prop. */
function stamp(g: Grid, part: Part, palette: Palette) {
  const c = compose([part], palette, SCENE_W, SCENE_H, 0);
  for (let y = 0; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) if (c[y][x]) g[y][x] = c[y][x];
}

// ---------------------------------------------------------------------------
// Props (hand-drawn)
// ---------------------------------------------------------------------------

const PLANT = (x: number, y: number): Part => ({
  x,
  y,
  rows: [
    "....Z..Z....",
    "..ZZz.ZzZ...",
    ".ZzZZZZZzZ..",
    "ZZzZ.ZZ.ZzZZ",
    ".ZZZZzZZZZZ.",
    "ZzZ.ZZZZ.ZzZ",
    ".Z.ZZzZZZ.Z.",
    "...ZZZZZz...",
    "....ZZZZ....",
    "..KKKKKKKK..",
    "..KXXXXXXK..",
    "...KXXXXK...",
    "...KXXXXK...",
    "...KxxxxK...",
    "....KKKK....",
  ],
});
const PLANT_COLORS: Palette = { Z: "#4caf5c", z: "#2e7d3e", X: "#c96f3e", x: "#9e5229", K: "#241d2b" };

const CLOCK: Part = {
  x: 0,
  y: 0,
  rows: [".KKKKK.", "KWWWWWK", "KWWKWWK", "KWWKKWK", "KWWWWWK", "KWWWWWK", ".KKKKK."],
};
const LAMP = (x: number, y: number): Part => ({
  x,
  y,
  rows: ["...KK...", "...KK...", "..KYYK..", ".KYYYYK.", "KYYYYYYK", "KKKKKKKK", "..yyyy..", ".yyyyyy."],
});
const MUG = (x: number, y: number): Part => ({ x, y, rows: ["KKKK.", "KXXKK", "KXXKK", "KKKK."] });
const CAT = (x: number, y: number): Part => ({
  x,
  y,
  rows: [
    "K...K.........",
    "KXKKXK........",
    "KXXXXK.....KK.",
    "KXEXEXKKKKKXK.",
    "KXXWXXXXXXXXK.",
    ".KXXXXXXXXXXK.",
    "..KXKKKKKKXK..",
    "..KK......KK..",
  ],
});

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

function woodFloor(g: Grid, base: string, seam: string, light: string) {
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, base);
  for (let y = FLOOR_Y + 3; y < SCENE_H; y += 4) rect(g, 0, y, SCENE_W, 1, seam);
  for (let row = 0, y = FLOOR_Y; y < SCENE_H; y += 4, row++) for (let x = (row % 2) * 9; x < SCENE_W; x += 18) rect(g, x, y, 1, 3, seam);
  rect(g, 0, FLOOR_Y, SCENE_W, 1, light);
}

function skyline(g: Grid, x0: number, y0: number, w: number, h: number, sky: string, far: string, near: string, lit: string | null, seed: number) {
  if (sky !== "transparent") rect(g, x0, y0, w, h, sky);
  const r = seeded(seed);
  for (let x = x0; x < x0 + w; ) {
    const bw = 4 + Math.floor(r() * 6);
    const bh = Math.floor(h * (0.3 + r() * 0.35));
    rect(g, x, y0 + h - bh, Math.min(bw, x0 + w - x), bh, far);
    x += bw;
  }
  for (let x = x0 + 2; x < x0 + w; ) {
    const bw = 5 + Math.floor(r() * 7);
    const bh = Math.floor(h * (0.15 + r() * 0.35));
    const ww = Math.min(bw, x0 + w - x);
    rect(g, x, y0 + h - bh, ww, bh, near);
    if (lit) for (let j = y0 + h - bh + 2; j < y0 + h - 1; j += 3) for (let i = x + 1; i < x + ww - 1; i += 2) if (r() > 0.45) px(g, i, j, lit);
    x += bw + 1;
  }
}

function windowFrame(g: Grid, x: number, y: number, w: number, h: number, frame: string, sill: string) {
  rect(g, x - 2, y - 2, w + 4, 2, frame);
  rect(g, x - 2, y + h, w + 4, 2, frame);
  rect(g, x - 2, y, 2, h, frame);
  rect(g, x + w, y, 2, h, frame);
  rect(g, x + Math.floor(w / 2) - 1, y, 2, h, frame);
  rect(g, x - 4, y + h + 2, w + 8, 2, sill);
}

function office(): Grid {
  const g = blank();
  rect(g, 0, 0, SCENE_W, FLOOR_Y, "#e6edf5");
  rect(g, 0, 0, SCENE_W, 3, "#d3dce8");
  skyline(g, 8, 8, 46, 30, "#bfe0ff", "#9fc2e6", "#7d9fc6", "#fff3b0", 7);
  windowFrame(g, 8, 8, 46, 30, "#5b6678", "#8d95a8");
  // whiteboard with notes
  rect(g, 74, 10, 44, 28, "#5b6678");
  rect(g, 75, 11, 42, 26, "#ffffff");
  rect(g, 78, 15, 16, 1, "#2f6fdc");
  rect(g, 78, 18, 22, 1, "#2f6fdc");
  rect(g, 78, 21, 12, 1, "#c9354b");
  for (const [x, y, c] of [[100, 14, "#ffe066"], [108, 14, "#ff9fc1"], [100, 23, "#9fd8ff"], [108, 23, "#ffe066"]] as const) rect(g, x, y, 6, 6, c);
  rect(g, 78, 26, 18, 8, "#eef3f9");
  for (const [i, hgt] of [3, 5, 4, 7].entries()) rect(g, 80 + i * 4, 33 - hgt, 2, hgt, "#3f9b4f");
  rect(g, 74, 38, 44, 2, "#8d95a8");
  stamp(g, { ...CLOCK, x: 60, y: 8 }, {});
  rect(g, 0, FLOOR_Y - 2, SCENE_W, 2, "#9aa7bc");
  woodFloor(g, "#d4bf9f", "#b9a07e", "#e2d2b8");
  stamp(g, PLANT(1, 35), PLANT_COLORS);
  stamp(g, PLANT(115, 35), PLANT_COLORS);
  return g;
}

function home(): Grid {
  const g = blank();
  rect(g, 0, 0, SCENE_W, FLOOR_Y, "#f4e3cf");
  for (let y = 4; y < FLOOR_Y - 4; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < SCENE_W; x += 6) px(g, x, y, "#e8cfb4");
  // window with curtains
  skyline(g, 46, 8, 36, 26, "#a8dcff", "#c9e8ff", "#9fd08f", null, 3);
  rect(g, 46, 26, 36, 8, "#7cc06b");
  windowFrame(g, 46, 8, 36, 26, "#ffffff", "#e0d4c4");
  for (const x of [40, 82]) {
    rect(g, x, 5, 6, 33, "#e07a9a");
    for (let y = 6; y < 38; y += 2) px(g, x + 2, y, "#c45f80");
  }
  rect(g, 38, 4, 52, 2, "#8a6a4f");
  // bookshelf
  rect(g, 4, 10, 28, 40, "#8a5a3b");
  for (const y of [12, 23, 34]) {
    rect(g, 6, y, 24, 9, "#5e3b25");
    const r = seeded(y);
    for (let x = 7; x < 29; ) {
      const w = 2 + Math.floor(r() * 2);
      const h = 5 + Math.floor(r() * 4);
      rect(g, x, y + 9 - h, w, h, ["#2f6fdc", "#e2574c", "#f2b705", "#3f9b4f", "#8e3fb0", "#f7f3ea"][Math.floor(r() * 6)]);
      x += w + (r() > 0.7 ? 1 : 0);
    }
  }
  rect(g, 6, 45, 24, 5, "#5e3b25");
  stamp(g, PLANT(9, 36), PLANT_COLORS);
  stamp(g, LAMP(104, 8), { Y: "#ffd979", y: "rgba(255,217,121,0.35)" });
  rect(g, 107, 16, 2, 34, "#5b4636");
  rect(g, 103, 48, 10, 2, "#5b4636");
  woodFloor(g, "#b8895f", "#9c7049", "#c99a6f");
  // rug and cat
  rect(g, 30, 58, 70, 10, "#7a9bd6");
  rect(g, 32, 60, 66, 6, "#9cb6e6");
  for (let x = 34; x < 96; x += 4) px(g, x, 62, "#ffffff");
  stamp(g, CAT(98, 46), { X: "#f0a35e", E: "#241d2b", W: "#ffd7b0" });
  return g;
}

function cafe(): Grid {
  const g = blank();
  // brick wall
  rect(g, 0, 0, SCENE_W, FLOOR_Y, "#b86048");
  for (let row = 0, y = 0; y < FLOOR_Y; y += 4, row++) {
    rect(g, 0, y + 3, SCENE_W, 1, "#8f4634");
    for (let x = (row % 2) * 4; x < SCENE_W; x += 8) rect(g, x, y, 1, 3, "#8f4634");
  }
  // chalkboard menu
  rect(g, 8, 8, 40, 26, "#6b4428");
  rect(g, 10, 10, 36, 22, "#243b33");
  for (const [y, w] of [[13, 20], [17, 26], [21, 16], [25, 22]] as const) {
    rect(g, 13, y, w, 1, "#e8efe9");
    rect(g, 40, y, 3, 1, "#ffd979");
  }
  // window
  skyline(g, 64, 8, 52, 28, "#bfe0ff", "#d4e8f7", "#a9c4dc", null, 11);
  windowFrame(g, 64, 8, 52, 28, "#2a2a36", "#6b4428");
  rect(g, 64, 8, 52, 4, "#2f8f6a");
  for (let x = 64; x < 116; x += 4) rect(g, x, 12, 2, 2, "#2f8f6a");
  // pendant lamps
  for (const x of [30, 58, 96]) {
    rect(g, x, 0, 1, 6, "#2a2a36");
    rect(g, x - 3, 6, 7, 3, "#2a2a36");
    rect(g, x - 2, 9, 5, 1, "#ffd979");
  }
  // counter
  rect(g, 0, 40, 54, 10, "#6b4428");
  rect(g, 0, 39, 56, 2, "#d9b38a");
  rect(g, 6, 30, 12, 9, "#c3c1cc");
  rect(g, 8, 32, 8, 3, "#2a2a36");
  rect(g, 10, 36, 2, 3, "#2a2a36");
  stamp(g, MUG(22, 35), { X: "#ffffff" });
  stamp(g, MUG(28, 35), { X: "#e2574c" });
  rect(g, 0, FLOOR_Y - 1, SCENE_W, 1, "#5e3b25");
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, "#2f2a33");
  for (let row = 0, y = FLOOR_Y; y < SCENE_H; y += 4, row++) for (let x = (row % 2) * 4; x < SCENE_W; x += 8) rect(g, x, y, 4, 4, "#e9e2d6");
  return g;
}

function rooftop(): Grid {
  const g = blank();
  const bands = ["#5b3fa0", "#7a46a8", "#a8509e", "#d2608a", "#f07a72", "#ff9a62", "#ffbe6a"];
  const bh = Math.ceil(FLOOR_Y / bands.length);
  bands.forEach((c, i) => {
    rect(g, 0, i * bh, SCENE_W, bh, c);
    if (i) dither(g, 0, i * bh, SCENE_W, 1, c, bands[i - 1]);
  });
  // sun
  for (let y = -10; y <= 0; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y * 1.4 <= 130) px(g, 64 + x, 40 + y, "#ffe08a");
  skyline(g, 0, 26, SCENE_W, 22, "transparent", "#7a3f7a", "#4a2a55", "#ffd979", 5);
  // railing and deck
  rect(g, 0, 44, SCENE_W, 1, "#2a1f33");
  for (let x = 2; x < SCENE_W; x += 6) rect(g, x, 44, 1, 6, "#2a1f33");
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, "#6e5a74");
  for (let y = FLOOR_Y + 4; y < SCENE_H; y += 5) rect(g, 0, y, SCENE_W, 1, "#5a4760");
  // string lights
  const bulbs = ["#ffd979", "#ff8fb1", "#8fe3ff", "#b8ff9f"];
  for (let x = 0; x < SCENE_W; x++) {
    const y = 8 + Math.round(4 * Math.sin((x / SCENE_W) * Math.PI * 3));
    px(g, x, y, "#2a1f33");
    if (x % 8 === 4) {
      px(g, x, y + 1, bulbs[(x / 8) % 4 | 0]);
      px(g, x, y + 2, bulbs[(x / 8) % 4 | 0]);
    }
  }
  return g;
}

function night(): Grid {
  const g = blank();
  rect(g, 0, 0, SCENE_W, FLOOR_Y, "#141a3a");
  dither(g, 0, 30, SCENE_W, 4, "#1d2550", "#141a3a");
  rect(g, 0, 34, SCENE_W, 16, "#1d2550");
  const r = seeded(99);
  for (let i = 0; i < 70; i++) px(g, Math.floor(r() * SCENE_W), Math.floor(r() * 30), r() > 0.8 ? "#ffffff" : "#8f9bd6");
  // moon
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36 && (x - 3) * (x - 3) + (y + 2) * (y + 2) > 22) px(g, 104 + x, 12 + y, "#fff3c4");
  skyline(g, 0, 18, SCENE_W, 32, "transparent", "#232c5e", "#0d1230", "#ffd979", 21);
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, "#2a2f4a");
  rect(g, 0, FLOOR_Y, SCENE_W, 1, "#454b6e");
  for (let x = 0; x < SCENE_W; x += 16) rect(g, x, FLOOR_Y + 1, 1, SCENE_H, "#22263d");
  return g;
}

function space(): Grid {
  const g = blank();
  rect(g, 0, 0, SCENE_W, SCENE_H, "#3a4260");
  // big viewport
  rect(g, 8, 4, 112, 42, "#05060f");
  const r = seeded(42);
  for (let i = 0; i < 90; i++) px(g, 8 + Math.floor(r() * 112), 4 + Math.floor(r() * 42), r() > 0.85 ? "#ffffff" : r() > 0.5 ? "#9fb0ff" : "#5a6390");
  // ringed planet
  for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y <= 81) px(g, 92 + x, 22 + y, y < -3 ? "#ffb36b" : y < 3 ? "#f07a72" : "#c45a7a");
  for (let x = -16; x <= 16; x++) {
    const y = Math.round(x * 0.22);
    if (!(x * x + y * y <= 81 && y < 0)) px(g, 92 + x, 23 + y, "#ffe8b0");
  }
  // earth sliver
  for (let y = 0; y < 8; y++) for (let x = 8; x < 60; x++) if ((x - 30) * (x - 30) * 0.3 + (y + 30) * (y + 30) * 0.05 < 60 + y * 9) px(g, x, 38 + y, y < 3 ? "#4aa3ff" : "#2f6fdc");
  // viewport frame
  rect(g, 6, 2, 116, 2, "#8d95a8");
  rect(g, 6, 46, 116, 2, "#8d95a8");
  rect(g, 6, 2, 2, 46, "#8d95a8");
  rect(g, 120, 2, 2, 46, "#8d95a8");
  for (let x = 12; x < 120; x += 10) px(g, x, 3, "#ffd979");
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, "#5b6378");
  for (let x = 0; x < SCENE_W; x += 12) rect(g, x, FLOOR_Y, 1, SCENE_H - FLOOR_Y, "#454c60");
  rect(g, 0, FLOOR_Y + 9, SCENE_W, 1, "#454c60");
  for (let x = 6; x < SCENE_W; x += 24) rect(g, x, FLOOR_Y + 4, 2, 1, "#7fd1ff");
  return g;
}

function meeting(): Grid {
  const g = blank();
  rect(g, 0, 0, SCENE_W, FLOOR_Y, "#e9e4f2");
  rect(g, 0, 0, SCENE_W, 3, "#d8d0e6");
  // screen with a chart
  rect(g, 30, 6, 68, 34, "#2a2a36");
  rect(g, 32, 8, 64, 30, "#f7f9fc");
  rect(g, 36, 11, 24, 2, "#2a2a36");
  for (const [i, h] of [8, 12, 10, 16, 20].entries()) rect(g, 40 + i * 8, 34 - h, 5, h, i === 4 ? "#3f9b4f" : "#2f6fdc");
  rect(g, 38, 34, 46, 1, "#9aa7bc");
  rect(g, 62, 40, 4, 4, "#2a2a36");
  // side window
  skyline(g, 106, 8, 18, 30, "#bfe0ff", "#9fc2e6", "#7d9fc6", null, 8);
  windowFrame(g, 106, 8, 18, 30, "#5b6678", "#8d95a8");
  stamp(g, PLANT(2, 35), PLANT_COLORS);
  rect(g, 0, FLOOR_Y - 2, SCENE_W, 2, "#a99fbd");
  rect(g, 0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, "#8a86a3");
  for (let y = FLOOR_Y + 2; y < SCENE_H; y += 3) for (let x = (y % 2) * 2; x < SCENE_W; x += 4) px(g, x, y, "#7d7997");
  return g;
}

const SCENES: Record<SceneId, () => Grid> = { office, home, cafe, rooftop, night, space, meeting };
const cache = new Map<SceneId, Grid>();

export function drawScene(id: SceneId): Pixels {
  let g = cache.get(id);
  if (!g) {
    g = (SCENES[id] ?? office)();
    cache.set(id, g);
  }
  return g;
}

/** Foreground desk with a monitor and keyboard, drawn over the learner in desk cutscenes. */
export function drawDesk(): Pixels {
  const g = blank();
  // monitor
  rect(g, 66, 26, 34, 22, "#2a2a36");
  rect(g, 68, 28, 30, 17, "#1d2b45");
  rect(g, 70, 30, 12, 2, "#4f6ea8");
  rect(g, 70, 34, 20, 1, "#33507f");
  rect(g, 70, 37, 16, 1, "#33507f");
  rect(g, 80, 48, 6, 4, "#2a2a36");
  rect(g, 76, 51, 14, 2, "#2a2a36");
  // desk
  rect(g, 18, 53, 100, 3, "#b98b5e");
  rect(g, 18, 56, 100, 2, "#8f6741");
  rect(g, 22, 58, 4, 14, "#8f6741");
  rect(g, 110, 58, 4, 14, "#8f6741");
  rect(g, 40, 51, 22, 2, "#d9dee8");
  for (let x = 41; x < 61; x += 2) px(g, x, 51, "#aab3c5");
  stamp(g, MUG(104, 49), { X: "#e2574c" });
  return g;
}

/** Foreground meeting table. */
export function drawTable(): Pixels {
  const g = blank();
  rect(g, 4, 56, 120, 4, "#6b4428");
  rect(g, 4, 55, 120, 1, "#8a5a3b");
  rect(g, 4, 60, 120, 2, "#4e2f1b");
  rect(g, 14, 62, 4, 10, "#4e2f1b");
  rect(g, 110, 62, 4, 10, "#4e2f1b");
  rect(g, 30, 53, 10, 2, "#ffffff");
  rect(g, 86, 53, 8, 2, "#ffffff");
  stamp(g, MUG(98, 51), { X: "#2f6fdc" });
  return g;
}
