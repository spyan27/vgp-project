/**
 * The mascot's animations for the "Writing your scenario" screen (CLAUDE.md
 * §10, §14): the loaf in its suit tightens its tie, types on a laptop, or sips
 * a coffee. Each is a short loop of hand-drawn frames on the same engine and grid as the still
 * mascot (capy.ts): the loaf and suit are reused as they are, and only the
 * paw, the tie, the face and the props change from frame to frame.
 *
 * Coordinates are in the mascot's own 28 × 19 grid. The canvas is wider and
 * taller (ANIM_W × ANIM_H, with ANIM_DY rows of headroom) so the mug, steam
 * and laptop fit beside the loaf. Pure functions, so they draw on the server,
 * in the browser and in tests.
 *
 * Every loop is ANIM_SLOTS equal slots long; a sequence lists which frame
 * shows in each slot, so a frame can hold for more than one slot. Under
 * reduced motion only ANIM_STILL's frame is shown (R-A11Y-01). The mascot
 * only plays these while a scenario is being written, before it is shown,
 * so it can never hint at an answer.
 */
import { compose, type Palette, type Part, type Pixels } from "./compose";
import { CAPY_BODY, CAPY_FACES, CAPY_PALETTE, CAPY_SUIT, CAPY_W } from "./capy";

export type CapyAnimId = "tie" | "type" | "coffee";
export const CAPY_ANIMS: readonly CapyAnimId[] = ["tie", "type", "coffee"];

/** What each loop shows, for tests and the debug attribute. */
export const CAPY_ANIM_NAMES: Record<CapyAnimId, string> = {
  tie: "Tightening its tie",
  type: "Typing on a laptop",
  coffee: "Sipping a coffee",
};

export const ANIM_W = 34;
export const ANIM_H = 21;
/** Rows of headroom above the loaf, for the steam. */
export const ANIM_DY = 2;
/** Slots per loop and the length of one slot: 8 × 180 ms = a 1.44 s loop. */
export const ANIM_SLOTS = 8;
export const ANIM_SLOT_MS = 180;

/**
 * Colors added for the props. Q laptop keys · V steam (gray, so it shows on
 * the white and pale-gray backgrounds) · G laptop body and L screen glow come
 * from BASE_PALETTE (metal and lenses).
 */
export const ANIM_PALETTE: Palette = {
  ...CAPY_PALETTE,
  Q: "#c9d1db",
  V: "#9aa6b4",
};

const at = (x: number, y: number, rows: string[]): Part => ({ x, y, rows });

// Faces. The still mascot's faces are reused; these add a focused squint and a contented closed eye.
const FACE_HAPPY = CAPY_FACES.happy;
const FACE_CHEER = CAPY_FACES.cheer;
const FACE_FOCUS = [at(19, 5, ["MM", "WE"]), at(17, 7, ["BB"]), at(23, 9, ["MM"])];
const FACE_CONTENT = [at(19, 5, ["UU", "MM"]), at(17, 7, ["BB"]), at(23, 9, ["MM"])];

// ---------- Tightening tie ----------

/** The tie hangs a row low with the collar open; tightening pulls it back to the suit's own tie. */
const TIE_LOOSE = at(17, 10, ["WWW", "WWW", "jAA", "JAA", "Jaa"]);
/** A paw in front of the chest, gripping the knot. */
const tiePaw = (y: number) => at(20, y, [".KKK.", "KUUUK", "KuUUK", ".KKK."]);
/** A small teal glint beside the knot once it's straight. */
const TIE_GLINT = at(22, 10, [".A.", "AWA", ".A."]);

const TIE_FRAMES: Part[][] = [
  [TIE_LOOSE, ...FACE_HAPPY],
  [TIE_LOOSE, ...FACE_FOCUS, tiePaw(12)],
  [...FACE_FOCUS, tiePaw(10)],
  [...FACE_CHEER, TIE_GLINT],
];

// ---------- Typing on a laptop ----------

/**
 * A laptop seen from the side, on the floor in front of the loaf: the base with
 * its keys, and the lid opened back from the far hinge, its screen (L) facing the loaf.
 */
const LAPTOP = at(20, 7, [
  "..........KKK",
  ".........KLGK",
  ".........KLGK",
  ".........KLGK",
  "........KLGK.",
  "........KLGK.",
  "........KLGK.",
  ".......KLGK..",
  "KKKKKKKKKKK..",
  "KQgQgQgQgGK..",
  "KKKKKKKKKKK..",
]);
/** New text lighting up on the screen. */
const LAPTOP_FLICKER = [at(30, 9, ["W"]), at(29, 12, ["W"])];
/** The near paw resting on the keys, or lifted between taps. */
const NEAR_DOWN = at(20, 13, ["KKKK", "UUUK"]);
const NEAR_UP = at(20, 11, ["KKKK", "UUUK", "KKKK"]);
/** The far paw, a shade darker, a little further along the keyboard. */
const FAR_DOWN = at(24, 13, ["KKK", "uuK"]);
const FAR_UP = at(24, 11, ["KKK", "uuK", "KKK"]);
/** A key press: a tiny teal tick above the key just hit (white would vanish on the light page). */
const tap = (x: number) => at(x, 12, ["A"]);

const TYPE_FRAMES: Part[][] = [
  [LAPTOP, ...FACE_FOCUS, NEAR_DOWN, FAR_UP, tap(22)],
  [LAPTOP, ...LAPTOP_FLICKER, ...FACE_FOCUS, NEAR_UP, FAR_DOWN, tap(25)],
  [LAPTOP, ...FACE_CHEER, NEAR_DOWN, FAR_DOWN],
];

// ---------- Sipping a coffee ----------

/** A teal mug, handle on the left, with a white highlight. */
const mug = (x: number, y: number) => at(x, y, ["..KKKK", "KKKAWK", "K.KAAK", "KKKAAK", "..KKKK"]);
/** Two curls of steam that sway. They rise from the mug on the floor, clear of the chin. */
const steam = (sway: boolean) => at(25, 11, sway ? [".V.V", "V.V."] : ["V.V.", ".V.V"]);
/** The mug on the floor in front of the loaf. */
const MUG_DOWN = mug(22, 13);
/** Lifted to the muzzle for a sip, with the paw under the handle. */
const MUG_UP = [mug(24, 6), at(22, 10, ["KKKK", "UUUK", "KKKK"])];

const COFFEE_FRAMES: Part[][] = [
  // On the floor, steam rising.
  [...FACE_HAPPY, MUG_DOWN, steam(false)],
  [...FACE_HAPPY, MUG_DOWN, steam(true)],
  // A sip, eye closed.
  [...FACE_CONTENT, ...MUG_UP],
  // Back down: a happy sigh.
  [...FACE_CHEER, MUG_DOWN, steam(true)],
];

export const ANIM_FRAMES: Record<CapyAnimId, Part[][]> = {
  tie: TIE_FRAMES,
  type: TYPE_FRAMES,
  coffee: COFFEE_FRAMES,
};

/** Which frame shows in each of the ANIM_SLOTS slots of a loop. */
export const ANIM_SEQUENCE: Record<CapyAnimId, number[]> = {
  tie: [0, 0, 1, 1, 2, 2, 3, 3],
  type: [0, 1, 0, 1, 0, 1, 0, 2],
  coffee: [0, 1, 0, 2, 2, 2, 3, 3],
};

/** The one frame shown under reduced motion: the moment that says what the loop is. */
export const ANIM_STILL: Record<CapyAnimId, number> = { tie: 2, type: 0, coffee: 2 };

export function animParts(id: CapyAnimId, frame: number): Part[] {
  return [CAPY_BODY, CAPY_SUIT, ...ANIM_FRAMES[id][frame]];
}

export function drawAnimFrame(id: CapyAnimId, frame: number): Pixels {
  return compose(animParts(id, frame), ANIM_PALETTE, ANIM_W, ANIM_H, ANIM_DY);
}

/** One of the three loops, picked at random. `random` is injectable for tests. */
export function pickAnim(random: () => number = Math.random): CapyAnimId {
  const i = Math.floor(random() * CAPY_ANIMS.length);
  return CAPY_ANIMS[Math.min(Math.max(i, 0), CAPY_ANIMS.length - 1)];
}

export const isCapyAnim = (v: unknown): v is CapyAnimId => typeof v === "string" && (CAPY_ANIMS as readonly string[]).includes(v);

/** Width of a loop at which the loaf is drawn at the same scale as a still mascot `capySize` px wide. */
export const animSizeFor = (capySize: number) => Math.round((capySize * ANIM_W) / CAPY_W);
