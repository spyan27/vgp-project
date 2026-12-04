/**
 * A Look describes one character: skin tone, hair, outfit and add-ons. It is
 * turned into a stack of hand-drawn parts and a palette (compose.ts).
 */
import { compose, shade, type Palette, type Part, type Pixels } from "./compose";
import {
  COVERED_HEAD,
  FACIAL_HAIR,
  FULL_LENGTH,
  GLASSES,
  HAIR,
  HAPPY_EYES,
  HATS,
  HEAD,
  HELD,
  MOUTH,
  OVERLAYS,
  PANTS,
  SHOES,
  SHORTS,
  SKIRT,
  STEP_LEGS,
  TOPS,
  type FacialHair,
  type Glasses,
  type HairStyle,
  type Hat,
  type Held,
  type Mouth,
  type Overlay,
  type TopStyle,
} from "./parts";

/** Six skin tones, light to deep: [skin, mouth]. Free for every learner to choose. */
export const SKIN_TONES = [
  { name: "Porcelain", skin: "#f8dcc8", mouth: "#b5545a" },
  { name: "Peach", skin: "#efc19c", mouth: "#a94b4b" },
  { name: "Honey", skin: "#d9a273", mouth: "#8f3f36" },
  { name: "Caramel", skin: "#b87a4b", mouth: "#6e2e26" },
  { name: "Umber", skin: "#8a5433", mouth: "#4e1f18" },
  { name: "Espresso", skin: "#5c3520", mouth: "#2f120c" },
] as const;
export type SkinTone = 0 | 1 | 2 | 3 | 4 | 5;

export const HAIR_COLORS = {
  black: "#2a2129",
  espresso: "#4a2f22",
  chestnut: "#7b4a2b",
  auburn: "#9e3f24",
  copper: "#c8622e",
  blonde: "#dcb662",
  silver: "#c3c1cc",
  gray: "#8d8a96",
  lavender: "#a990e6",
  teal: "#2d9b94",
  rose: "#e07a9a",
} as const;

export interface Look {
  skin: SkinTone;
  hair: { style: HairStyle; color: string };
  top: { style: TopStyle; color: string; jacket?: string; accent?: string; collar?: string; pattern?: string };
  bottom?: { style: "pants" | "shorts" | "skirt"; color: string };
  shoes: string;
  facialHair?: FacialHair;
  facialHairColor?: string;
  glasses?: Glasses;
  blush?: boolean;
  mouth?: Mouth;
  overlays?: Overlay[];
  /** Colors for X, Y and Z used by patterns, badges and overlays. */
  extra?: { X?: string; Y?: string; Z?: string };
  hat?: Hat;
  held?: Held;
}

/** Each hat and held item carries its own colors. */
export const HAT_COLORS: Record<Hat, Palette> = {
  beanie: { R: "#e2574c", W: "#fbe9d0" },
  cap: { R: "#2f6fdc", W: "#ffffff" },
  headphones: { G: "#d9d4e6", R: "#ef5da8" },
  partyhat: { R: "#7c5cff", Y: "#ffd23f", W: "#ff6b9a" },
  crown: { R: "#f2b705", r: "#c48a00", X: "#e0374f", Y: "#2fb7e8" },
  wizard: { R: "#5b3fb5", r: "#3f2a85", Y: "#ffd23f" },
  flower: { Y: "#ffd0e0", Z: "#ffb000", X: "#bfe3ff", G: "#3f9b4f" },
  helmet: { W: "#e9edf5", V: "rgba(170,215,255,0.28)", L: "rgba(255,255,255,0.85)" },
};

export const HELD_COLORS: Record<Held, Palette> = {
  mug: { X: "#f4f1ea", x: "#cfc8bb", Y: "#e2574c", z: "#b9c2d0" },
  coffee: { X: "#7a4a2b", Y: "#e8d4b8", W: "#ffffff" },
  boba: { X: "#e8c7a8", Z: "#ff6b9a", W: "#f7f3ea", E: "#3a2418" },
  laptop: { G: "#a9b1c1", g: "#7d8597", X: "#ffffff" },
  tablet: { X: "#2b3a55", Y: "#7fd1ff" },
  clipboard: { X: "#a8744a", W: "#ffffff", Z: "#9aa7bc", G: "#8d95a8" },
  phone: { X: "#2a3550", Y: "#7fd1ff" },
  briefcase: { X: "#6b4428", x: "#4e2f1b", Y: "#f2b705" },
  plant: { Z: "#3f9b4f", z: "#2d7a3a", X: "#c96f3e", x: "#9e5229" },
  trophy: { R: "#f2b705", r: "#c48a00", X: "#5b4636", W: "#fff3b0" },
  book: { X: "#2f6fdc", x: "#1f4ea3", Y: "#f7f3ea", y: "#d7d1c4" },
};

export function paletteFor(l: Look): Palette {
  const tone = SKIN_TONES[l.skin] ?? SKIN_TONES[1];
  const hair = l.hair.color;
  const p: Palette = {
    S: tone.skin,
    s: shade(tone.skin, -0.16),
    M: tone.mouth,
    B: l.blush === false ? tone.skin : mix(tone.skin, "#ef6f8a", 0.32),
    H: hair,
    h: shade(hair, hair === HAIR_COLORS.black ? 0.18 : -0.2),
    C: l.facialHairColor ?? hair,
    T: l.top.color,
    Q: l.top.collar ?? shade(l.top.color, 0.35),
    J: l.top.jacket ?? l.top.color,
    A: l.top.accent ?? "#c9354b",
    P: l.bottom?.color ?? "#2f3b57",
    F: l.shoes,
    Y: l.extra?.Y ?? l.top.pattern ?? "#f7f3ea",
    Z: l.extra?.Z ?? "#f2b705",
    X: l.extra?.X ?? "#e2574c",
  };
  return p;
}

function mix(a: string, b: string, t: number): string {
  const n = (h: string) => parseInt(h.slice(1), 16);
  const [x, y] = [n(a), n(b)];
  const c = [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export interface Pose {
  /** "step" lifts the left foot (second walk frame). */
  legs?: "stand" | "step";
  mouth?: Mouth;
  happy?: boolean;
}

/** Can this look wear a hat? Head coverings and helmets don't stack. */
export const canWearHat = (l: Pick<Look, "hair" | "top">) => !COVERED_HEAD.includes(l.hair.style) && l.top.style !== "spacesuit";

export function partsFor(l: Look, pose: Pose = {}): Part[] {
  const out: Part[] = [];
  const fullLength = FULL_LENGTH.includes(l.top.style);
  if (!fullLength) {
    const legs = l.bottom?.style === "skirt" ? SKIRT : l.bottom?.style === "shorts" ? SHORTS : PANTS;
    out.push(legs);
    if (pose.legs === "step" && legs === PANTS) out.push(STEP_LEGS);
    else out.push(SHOES);
  } else {
    out.push({ ...SHOES, rows: SHOES.rows.slice(3) });
  }
  out.push(HEAD);
  out.push(MOUTH[pose.mouth ?? l.mouth ?? "smile"]);
  if (pose.happy) out.push(HAPPY_EYES);
  out.push(TOPS[l.top.style]);
  for (const o of l.overlays ?? []) out.push(OVERLAYS[o]);
  if (l.facialHair) out.push(FACIAL_HAIR[l.facialHair]);
  const hat = l.hat && canWearHat(l) ? l.hat : undefined;
  // A hat replaces the crown of the hair: keep only the sides below the brim.
  const hair = HAIR[l.hair.style] as readonly Part[];
  const keepsHair = hat === "headphones" || hat === "flower";
  for (const h of hair) out.push(hat && !keepsHair ? trimTop(h, 4) : h);
  if (l.glasses) out.push(GLASSES[l.glasses]);
  if (hat) out.push({ ...HATS[hat], palette: HAT_COLORS[hat] });
  if (l.top.style === "spacesuit") out.push({ ...HATS.helmet, palette: HAT_COLORS.helmet });
  if (l.held) out.push({ ...HELD[l.held], palette: HELD_COLORS[l.held] });
  return out;
}

/** Drop hair rows above `belowY` so a hat sits on the head instead of floating over the hair. */
function trimTop(p: Part, belowY: number): Part {
  const cut = Math.max(0, belowY - p.y);
  if (!cut) return p;
  return { ...p, y: p.y + cut, rows: p.rows.slice(cut) };
}

export function drawLook(l: Look, pose: Pose = {}): Pixels {
  return compose(partsFor(l, pose), paletteFor(l));
}
