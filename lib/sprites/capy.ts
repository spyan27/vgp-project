/**
 * The re:written mascot: a capybara sitting in its loaf pose, in a navy suit
 * with the brand teal tie. Hand-drawn pixel art on the same engine and conventions as the
 * store avatars (compose.ts): one character per pixel, "." transparent,
 * K outline, lowercase = a darker shade of the same key. Pure functions, so
 * it draws on the server, in the browser and in tests.
 *
 * Color keys: U fur · N inner ear and nose · Z muzzle · B blush · M mouth and
 * brows · A tie · D sweat drop · J jacket (j lapels, seams, shading) · H jacket
 * highlight · P pocket square; K, E, W and O come from BASE_PALETTE.
 *
 * Moods: happy (default), cheer (a big win), think (waiting, working on it),
 * oops (a miss or an error). The mascot never reveals whether an answer is
 * right before Check.
 */
import { compose, type Palette, type Part, type Pixels } from "./compose";

export type CapyMood = "happy" | "cheer" | "think" | "oops";
export const CAPY_MOODS: readonly CapyMood[] = ["happy", "cheer", "think", "oops"];

export const CAPY_W = 28;
export const CAPY_H = 19;

export const CAPY_PALETTE: Palette = {
  U: "#b9814f",
  N: "#5a3826",
  Z: "#d8a878",
  B: "#ee9682",
  M: "#241d2b",
  A: "#007a80",
  D: "#7fc8f0",
  J: "#22305c",
  H: "#34477f",
  P: "#007a80",
};

const at = (x: number, y: number, rows: string[]): Part => ({ x, y, rows });

/** The loaf without its suit: ears, head facing right, body, feet and shadow. */
export const CAPY_BODY: Part = at(0, 0, [
  "................KKK.........",
  "...............KUNUK........",
  "............KKKKUNUKKKKKKK..",
  "...........KUUUUUUUUUUUUUUK.",
  ".....KKKKKKUUUUUUUUUUUUUUUUK",
  "....KUUUUUUUUUUUUUUUUUUUUUNK",
  "...KUUUUUUUUUUUUUUUUUUUUUUUK",
  "..KUUUUUUUUUUUUUUUUUUUUUUUUK",
  ".KUUUUUUUUUUUUUUUUUUUUZZZZZK",
  ".KUUUUUUUUUUUUUUUuuuzzzzzzK.",
  ".KUUUUUUUUUUUUUUUUUUKKKKKK..",
  ".KUUUUUUUUUUUUUUUUUUK.......",
  ".KuUUUUUUUUUUUUUUUUUK.......",
  ".KuuUUUUUUUUUUUUUUUUK.......",
  "..KuuuUUUUUUUUUUUUUUK.......",
  "..KKuuuuuuuuuuuuuuKK........",
  "..KUUK.KKKKKKKKKKUUK........",
  "..KKKK..........KKKK........",
  "...OOOOOOOOOOOOOOOOO........",
]);

/**
 * The navy suit, over the loaf below the head: lapels along the neck, a white
 * collar and the teal tie at the chest, a teal pocket square, a sleeve seam
 * with a white cuff above the front paw, and a highlight along the back so the
 * jacket stays apart from the outline. The paws stay fur.
 */
export const CAPY_SUIT: Part = at(1, 4, [
  "....KKKKKK..........",
  "...KHHHHHHj.........",
  "..KHJJJJJJJj........",
  ".KHJJJJJJJJJj.......",
  "KHJJJJJJJJJJJj......",
  "KJJJJJJJJJJJJJjj....",
  "KJJJJJJJJJJPPJJjWWWK",
  "KJJJJJJJJJJjjjJjWAAK",
  "KjJJJJJJJJJJJjJJjAAK",
  "KjjJJJJJJJJJJjJJjaaK",
  ".KjjjJJJJJJJJjJJJjJK",
  ".KKjjjjjjjjjjjjWWKK.",
]);

const EYE_OPEN = at(19, 5, ["WE", "WE"]);
const BLUSH = at(17, 7, ["BB"]);

export const CAPY_FACES: Record<CapyMood, Part[]> = {
  happy: [EYE_OPEN, BLUSH, at(23, 9, ["MM"])],
  // Eye closed in a happy arc.
  cheer: [at(18, 5, [".M.", "M.M"]), BLUSH, at(22, 9, ["MMM"])],
  // Looking up, one brow raised.
  think: [at(19, 5, ["EW", "WW"]), at(18, 4, ["MMM"])],
  // Worried brow, wobbly mouth, a nervous sweat drop.
  oops: [EYE_OPEN, at(18, 4, ["MM"]), at(22, 9, ["M.M"]), at(11, 0, [".D.", "DDD", "dDd"])],
};

export function capyParts(mood: CapyMood = "happy", suit = true): Part[] {
  return [CAPY_BODY, ...(suit ? [CAPY_SUIT] : []), ...CAPY_FACES[mood]];
}

export function drawCapy(mood: CapyMood = "happy", suit = true): Pixels {
  return compose(capyParts(mood, suit), CAPY_PALETTE, CAPY_W, CAPY_H, 0);
}
