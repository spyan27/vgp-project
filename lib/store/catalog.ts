/**
 * XP store catalog (CLAUDE.md §14, "XP store"). Cosmetic only: nothing here
 * changes selection, scoring, feedback, levels or metrics (R-STORE-01).
 * Prices are in XP; a practice challenge earns 0 to 100 XP plus a 50 XP daily
 * goal bonus (R-XP-01), so a first purchase is a day or two of practice away.
 */
import type { Glasses, Hat, Held } from "../sprites/parts";
import { HAIR_COLORS as HC, type Look } from "../sprites/look";
import type { BackdropId } from "../sprites/scenes";

export const ITEM_KINDS = ["avatar", "hat", "glasses", "held", "backdrop"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const KIND_LABELS: Record<ItemKind, string> = { avatar: "Avatars", hat: "Hats", glasses: "Glasses", held: "Things to carry", backdrop: "Backdrops" };

export type Rarity = "starter" | "common" | "rare" | "epic" | "legendary" | "reward";
export const RARITY_PIPS: Record<Rarity, number> = { starter: 1, common: 2, rare: 3, epic: 4, legendary: 5, reward: 5 };

/** Rewards are earned, never bought. Once earned they stay owned. */
export type Earn = { type: "streak"; days: number } | { type: "mastered"; units: number } | { type: "pro"; skills: number };

interface Base {
  id: string;
  kind: ItemKind;
  name: string;
  tagline: string;
  rarity: Rarity;
  /** XP price. 0 = free and owned by everyone. null = a reward, not for sale. */
  price: number | null;
  earn?: Earn;
}
export type StoreItem =
  | (Base & { kind: "avatar"; look: Omit<Look, "skin"> })
  | (Base & { kind: "hat"; hat: Hat })
  | (Base & { kind: "glasses"; glasses: Glasses })
  | (Base & { kind: "held"; held: Held })
  | (Base & { kind: "backdrop"; backdrop: BackdropId });

const CREAM = "#f7f3ea";
const CHAR = "#2a2a36";
const NAVY = "#2f3b57";
const DENIM = "#3b6fb6";
const SNEAKER = "#e9edf5";
const BOOT = "#4a2f22";

export const CATALOG: StoreItem[] = [
  // Starter avatars: free, owned by everyone. Skin tone is always the learner's own choice.
  { id: "av-rookie", kind: "avatar", name: "Rookie", tagline: "Day one, ready to learn.", rarity: "starter", price: 0, look: { hair: { style: "short", color: HC.espresso }, top: { style: "tee", color: "#2f6fdc" }, bottom: { style: "pants", color: NAVY }, shoes: BOOT } },
  { id: "av-steady", kind: "avatar", name: "Steady", tagline: "Hoodie on, inbox at zero.", rarity: "starter", price: 0, look: { hair: { style: "curly", color: HC.black }, top: { style: "hoodie", color: "#8d8a96" }, bottom: { style: "pants", color: CHAR }, shoes: SNEAKER } },
  { id: "av-fresh", kind: "avatar", name: "Fresh Start", tagline: "Asks good questions early.", rarity: "starter", price: 0, look: { hair: { style: "long", color: HC.chestnut }, top: { style: "cardigan", color: CREAM, jacket: "#6aa57a" }, bottom: { style: "skirt", color: NAVY }, shoes: BOOT } },
  { id: "av-firstday", kind: "avatar", name: "First Day", tagline: "Shows up ten minutes early.", rarity: "starter", price: 0, look: { hair: { style: "hijab", color: "#7a3f8e" }, top: { style: "longsleeve", color: CREAM }, bottom: { style: "pants", color: NAVY }, shoes: BOOT } },
  { id: "av-dayone", kind: "avatar", name: "Day One", tagline: "Takes notes in every meeting.", rarity: "starter", price: 0, look: { hair: { style: "buzz", color: HC.black }, top: { style: "polo", color: "#3f9b4f" }, bottom: { style: "pants", color: "#5b4636" }, shoes: SNEAKER } },
  { id: "av-curls", kind: "avatar", name: "Puff Power", tagline: "Brings snacks to the standup.", rarity: "starter", price: 0, look: { hair: { style: "puffs", color: HC.black }, top: { style: "sweater", color: "#d99a1e", pattern: CREAM }, bottom: { style: "pants", color: DENIM }, shoes: SNEAKER } },

  // Avatars for sale
  { id: "av-coffee", kind: "avatar", name: "Coffee Run", tagline: "Remembers everyone’s order.", rarity: "common", price: 300, look: { hair: { style: "spiky", color: HC.copper }, top: { style: "apron", color: "#e2574c", accent: "#5b4636" }, bottom: { style: "pants", color: CHAR }, shoes: BOOT } },
  { id: "av-dev", kind: "avatar", name: "Hoodie Dev", tagline: "Ships it, then writes the notes.", rarity: "common", price: 400, look: { hair: { style: "undercut", color: HC.teal }, top: { style: "hoodie", color: CHAR }, bottom: { style: "pants", color: DENIM }, shoes: SNEAKER } },
  { id: "av-cardigan", kind: "avatar", name: "Cardigan Era", tagline: "Soft-spoken, never misses a detail.", rarity: "rare", price: 500, look: { hair: { style: "bob", color: HC.auburn }, top: { style: "cardigan", color: CREAM, jacket: "#e07a9a" }, bottom: { style: "skirt", color: CHAR }, shoes: BOOT } },
  { id: "av-nightowl", kind: "avatar", name: "Night Owl", tagline: "Does their best thinking after dark.", rarity: "rare", price: 600, look: { hair: { style: "bun", color: HC.lavender }, top: { style: "turtleneck", color: CHAR }, bottom: { style: "pants", color: "#22305c" }, shoes: "#1e1a24" } },
  { id: "av-weekend", kind: "avatar", name: "Weekend Mode", tagline: "Friday energy, any day of the week.", rarity: "rare", price: 700, look: { hair: { style: "braids", color: HC.blonde }, top: { style: "overalls", color: "#f26b5b" }, bottom: { style: "pants", color: DENIM }, shoes: SNEAKER, extra: { Y: "#f2b705" } } },
  { id: "av-suit", kind: "avatar", name: "Power Suit", tagline: "Dressed for the job two levels up.", rarity: "epic", price: 900, look: { hair: { style: "sidepart", color: HC.espresso }, top: { style: "blazer", color: CREAM, jacket: CHAR, accent: "#c9354b" }, bottom: { style: "pants", color: CHAR }, shoes: "#1e1a24" } },
  { id: "av-retro", kind: "avatar", name: "Retro Boss", tagline: "Big hair, bigger quarterly results.", rarity: "epic", price: 1200, look: { hair: { style: "afro", color: HC.espresso }, top: { style: "blazerOpen", color: "#ef5da8", jacket: "#2d9b94" }, bottom: { style: "pants", color: "#f7f3ea" }, shoes: "#ef5da8" } },
  { id: "av-wizard", kind: "avatar", name: "Spreadsheet Wizard", tagline: "Pivot tables bend to their will.", rarity: "legendary", price: 1600, look: { hair: { style: "long", color: HC.silver }, top: { style: "robe", color: "#5b3fb5", pattern: "#ffd23f" }, shoes: "#3f2a85", hat: "wizard", held: "book" } },
  { id: "av-astro", kind: "avatar", name: "Astro Intern", tagline: "Their onboarding was out of this world.", rarity: "legendary", price: 2000, look: { hair: { style: "short", color: HC.black }, top: { style: "spacesuit", color: "#e9edf5", accent: "#e2574c" }, bottom: { style: "pants", color: "#e9edf5" }, shoes: "#8d95a8", extra: { Y: "#2fb7e8", Z: "#ffd23f" } } },
  { id: "av-golden", kind: "avatar", name: "Golden Hire", tagline: "Earned, not bought.", rarity: "reward", price: null, earn: { type: "mastered", units: 1 }, look: { hair: { style: "sidepart", color: HC.black }, top: { style: "blazer", color: CREAM, jacket: "#d99a1e", accent: CHAR }, bottom: { style: "pants", color: CHAR }, shoes: "#1e1a24" } },

  // Hats
  { id: "hat-beanie", kind: "hat", name: "Cozy Beanie", tagline: "For cold mornings and warm takes.", rarity: "common", price: 150, hat: "beanie" },
  { id: "hat-cap", kind: "hat", name: "Team Cap", tagline: "Go team. Any team.", rarity: "common", price: 150, hat: "cap" },
  { id: "hat-party", kind: "hat", name: "Party Hat", tagline: "Every launch deserves one.", rarity: "common", price: 200, hat: "partyhat" },
  { id: "hat-headphones", kind: "hat", name: "Focus Headphones", tagline: "Do not disturb, politely.", rarity: "rare", price: 250, hat: "headphones" },
  { id: "hat-flowers", kind: "hat", name: "Flower Crown", tagline: "In full bloom.", rarity: "rare", price: 300, hat: "flower" },
  { id: "hat-wizard", kind: "hat", name: "Wizard Hat", tagline: "Pointy. Mysterious. Spreadsheet-ready.", rarity: "epic", price: 800, hat: "wizard" },
  { id: "hat-crown", kind: "hat", name: "Pro Crown", tagline: "Master a skill at Pro to wear it.", rarity: "reward", price: null, earn: { type: "pro", skills: 1 }, hat: "crown" },

  // Glasses
  { id: "gl-round", kind: "glasses", name: "Round Frames", tagline: "Studious, in a good way.", rarity: "common", price: 100, glasses: "round" },
  { id: "gl-square", kind: "glasses", name: "Square Frames", tagline: "Means business.", rarity: "common", price: 100, glasses: "square" },
  { id: "gl-shades", kind: "glasses", name: "Cool Shades", tagline: "For the bright ideas.", rarity: "rare", price: 250, glasses: "shades" },

  // Things to carry
  { id: "held-mug", kind: "held", name: "Team Mug", tagline: "Fuel for the morning standup.", rarity: "common", price: 100, held: "mug" },
  { id: "held-phone", kind: "held", name: "Phone", tagline: "Notifications on, mostly.", rarity: "common", price: 100, held: "phone" },
  { id: "held-coffee", kind: "held", name: "Iced Latte", tagline: "Oat milk, obviously.", rarity: "common", price: 120, held: "coffee" },
  { id: "held-book", kind: "held", name: "Field Notes", tagline: "Every unwritten rule, written down.", rarity: "common", price: 150, held: "book" },
  { id: "held-clipboard", kind: "held", name: "Clipboard", tagline: "Instant authority.", rarity: "common", price: 150, held: "clipboard" },
  { id: "held-boba", kind: "held", name: "Boba Tea", tagline: "Extra pearls for extra effort.", rarity: "rare", price: 200, held: "boba" },
  { id: "held-plant", kind: "held", name: "Desk Plant", tagline: "Grows with you.", rarity: "rare", price: 250, held: "plant" },
  { id: "held-laptop", kind: "held", name: "Laptop", tagline: "Fourteen tabs open.", rarity: "rare", price: 300, held: "laptop" },
  { id: "held-briefcase", kind: "held", name: "Briefcase", tagline: "Contents: one sandwich.", rarity: "epic", price: 350, held: "briefcase" },
  { id: "held-trophy", kind: "held", name: "Streak Trophy", tagline: "Practice 7 days in a row to earn it.", rarity: "reward", price: null, earn: { type: "streak", days: 7 }, held: "trophy" },

  // Backdrops: your profile card and the desk in your cutscenes
  { id: "bd-office", kind: "backdrop", name: "Open Office", tagline: "Where it all begins.", rarity: "starter", price: 0, backdrop: "office" },
  { id: "bd-home", kind: "backdrop", name: "Home Office", tagline: "Remote, but make it cozy.", rarity: "common", price: 400, backdrop: "home" },
  { id: "bd-cafe", kind: "backdrop", name: "Corner Café", tagline: "Laptop in the window seat.", rarity: "rare", price: 450, backdrop: "cafe" },
  { id: "bd-rooftop", kind: "backdrop", name: "Rooftop Sunset", tagline: "End-of-quarter golden hour.", rarity: "epic", price: 650, backdrop: "rooftop" },
  { id: "bd-night", kind: "backdrop", name: "City at Night", tagline: "The city that never logs off.", rarity: "epic", price: 800, backdrop: "night" },
  { id: "bd-space", kind: "backdrop", name: "Orbital Station", tagline: "The ultimate remote job.", rarity: "legendary", price: 1500, backdrop: "space" },
];

export const ITEMS_BY_ID = new Map(CATALOG.map((i) => [i.id, i]));
export const itemById = (id: string | undefined | null) => (id ? ITEMS_BY_ID.get(id) ?? null : null);

export const DEFAULT_AVATAR = "av-rookie";
export const DEFAULT_BACKDROP = "bd-office";

/** Everyone owns the free items. */
export const FREE_ITEM_IDS = CATALOG.filter((i) => i.price === 0).map((i) => i.id);

export function earnLabel(e: Earn): string {
  if (e.type === "streak") return `Practice ${e.days} days in a row`;
  if (e.type === "mastered") return e.units === 1 ? "Master any unit" : `Master ${e.units} units`;
  return e.skills === 1 ? "Master a skill at Pro" : `Master ${e.skills} skills at Pro`;
}
