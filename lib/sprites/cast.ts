/**
 * The scenario cast: one hand-drawn character for every person in
 * content/slots.json, so "Priya" always looks like Priya, whichever scenario
 * she turns up in. Keyed by the full name used in slot values. A test checks
 * that every person in slots.json has a sprite.
 */
import { HAIR_COLORS as HC, type Look } from "./look";

export interface CastMember {
  look: Look;
  /** One line of character, shown on cast cards. Written by us, never by the model. */
  bio: string;
}

const NAVY = "#2f3b57";
const CHAR = "#2a2a36";
const CREAM = "#f7f3ea";
const BROWN_SHOE = "#4a2f22";
const BLACK_SHOE = "#1e1a24";

export const CAST: Record<string, CastMember> = {
  "Priya Nair": {
    bio: "Clear about deadlines and generous with feedback.",
    look: { skin: 3, hair: { style: "long", color: HC.black }, top: { style: "blazerOpen", color: CREAM, jacket: "#2d9b94" }, bottom: { style: "skirt", color: NAVY }, shoes: BLACK_SHOE, held: "tablet" },
  },
  "Marcus Bell": {
    bio: "Calm under pressure. Always asks for next steps.",
    look: { skin: 5, hair: { style: "short", color: HC.black }, facialHair: "beard", facialHairColor: "#3b2a26", top: { style: "blazer", color: CREAM, jacket: "#22305c", accent: "#c9354b" }, bottom: { style: "pants", color: "#22305c" }, shoes: BLACK_SHOE },
  },
  "Hannah Cho": {
    bio: "Organized to the minute. Loves a tidy agenda.",
    look: { skin: 1, hair: { style: "bob", color: HC.black }, glasses: "square", top: { style: "cardigan", color: CREAM, jacket: "#d99a1e" }, bottom: { style: "pants", color: NAVY }, shoes: BROWN_SHOE, held: "clipboard" },
  },
  "Leo Grant": {
    bio: "Detail-obsessed, dry sense of humor, always has a coffee.",
    look: { skin: 0, hair: { style: "curly", color: HC.chestnut }, glasses: "round", top: { style: "sweater", color: "#3b6fb6", pattern: CREAM }, bottom: { style: "pants", color: CHAR }, shoes: BROWN_SHOE, held: "mug" },
  },
  "Sofia Ruiz": {
    bio: "Big-picture brand thinker. Wants the why before the what.",
    look: { skin: 2, hair: { style: "bun", color: HC.espresso }, top: { style: "blazerOpen", color: CHAR, jacket: "#c9354b" }, overlays: ["necklace"], extra: { Y: "#f2b705" }, bottom: { style: "pants", color: CHAR }, shoes: BLACK_SHOE },
  },
  "Jordan Kim": {
    bio: "Quick on chat, quicker with a GIF. Happy to help.",
    look: { skin: 1, hair: { style: "undercut", color: HC.black }, top: { style: "hoodie", color: "#3f9b4f" }, bottom: { style: "pants", color: NAVY }, shoes: "#e9edf5", hat: "headphones" },
  },
  "Ava Patel": {
    bio: "Plans ahead and shares her notes with everyone.",
    look: { skin: 3, hair: { style: "ponytail", color: HC.black }, top: { style: "tee", color: "#f26b5b" }, overlays: ["lanyard"], extra: { Z: "#2f6fdc" }, bottom: { style: "pants", color: "#3b6fb6" }, shoes: "#e9edf5", held: "laptop" },
  },
  "Sam Okafor": {
    bio: "Easygoing, reliable, first to volunteer for a demo.",
    look: { skin: 5, hair: { style: "twists", color: HC.black }, top: { style: "polo", color: "#f2b705" }, bottom: { style: "pants", color: CHAR }, shoes: "#e9edf5", held: "phone" },
  },
  "Elena Brooks": {
    bio: "Warm but direct. Reads every email twice.",
    look: { skin: 0, hair: { style: "bob", color: HC.silver }, top: { style: "blazerOpen", color: CREAM, jacket: CHAR }, bottom: { style: "skirt", color: CHAR }, shoes: BLACK_SHOE, held: "briefcase" },
  },
  "Raj Mehta": {
    bio: "Thoughtful and unhurried. Notices who prepares.",
    look: { skin: 3, hair: { style: "turban", color: "#22305c" }, facialHair: "longbeard", facialHairColor: HC.gray, top: { style: "blazer", color: CREAM, jacket: CHAR, accent: "#f2b705" }, bottom: { style: "pants", color: CHAR }, shoes: BLACK_SHOE },
  },
  "Tom Weller": {
    bio: "A loyal client who hates surprises on an invoice.",
    look: { skin: 1, hair: { style: "balding", color: HC.gray }, facialHair: "mustache", facialHairColor: HC.gray, top: { style: "vest", color: "#bcd4f0", jacket: "#5b6678", accent: "#22305c" }, bottom: { style: "pants", color: "#5b4636" }, shoes: BROWN_SHOE, mouth: "flat" },
  },
  "Grace Lin": {
    bio: "Precise and busy. Appreciates answers that come with dates.",
    look: { skin: 1, hair: { style: "long", color: HC.espresso }, top: { style: "blazerOpen", color: "#2a2a36", jacket: "#e9edf5" }, bottom: { style: "pants", color: CHAR }, shoes: BLACK_SHOE, held: "phone" },
  },
};

export const castFor = (fullName: string): CastMember | null => CAST[fullName] ?? null;

/** First name → cast member (scenario text uses first names). */
export function castByFirstName(first: string): CastMember | null {
  const hit = Object.keys(CAST).find((n) => n.split(/\s+/)[0] === first);
  return hit ? CAST[hit] : null;
}
