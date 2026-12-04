/** A store item as a trading card: rarity, art on grid paper, name, tagline, price or status. */
import { Portrait, SceneArt, Sprite } from "@/components/sprites/Sprite";
import { RARITY_PIPS, earnLabel, type Rarity, type StoreItem } from "@/lib/store/catalog";
import type { Look } from "@/lib/sprites/look";

/*
 * Rarity is a game category, so rare and epic keep their own blue and purple.
 * Common uses brand teal (not the "correct" green); legendary and earned
 * rewards use the reward apricot and burnt orange.
 */
export const RARITY: Record<Rarity, { label: string; pill: string; pip: string }> = {
  starter: { label: "Starter", pill: "bg-page text-muted", pip: "#798797" },
  common: { label: "Common", pill: "bg-selected text-primary-strong", pip: "#006d73" },
  rare: { label: "Rare", pill: "bg-[#dbe8ff] text-[#15449a]", pip: "#1d5fd1" },
  epic: { label: "Epic", pill: "bg-[#f0e2fb] text-[#5b1f7a]", pip: "#8e3fb0" },
  legendary: { label: "Legendary", pill: "bg-reward text-reward-ink", pip: "#c48a00" },
  reward: { label: "Reward", pill: "bg-reward-ink text-card", pip: "#874218" },
};

/** How an item looks on the learner: avatars with the learner's skin tone, add-ons on the learner's current look. */
export function itemPreviewLook(item: StoreItem, base: Look): Look | null {
  if (item.kind === "avatar") return { ...item.look, skin: base.skin };
  if (item.kind === "hat") return { ...base, hat: item.hat };
  if (item.kind === "glasses") return { ...base, glasses: item.glasses };
  if (item.kind === "held") return { ...base, held: item.held };
  return null;
}

export function ItemArt({ item, base }: { item: StoreItem; base: Look }) {
  if (item.kind === "backdrop")
    return (
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md">
        <SceneArt scene={item.backdrop} className="absolute inset-0 h-full w-full" />
        <Sprite look={base} className="absolute bottom-[3%] left-1/2 h-[61%] -translate-x-1/2" />
      </div>
    );
  const look = itemPreviewLook(item, base)!;
  if (item.kind === "hat" || item.kind === "glasses")
    return (
      <div className="flex aspect-[16/9] items-center justify-center">
        <Portrait look={look} size={76} bg="transparent" className="!border-0" />
      </div>
    );
  return (
    <div className="flex aspect-[16/9] items-end justify-center overflow-hidden">
      <Sprite look={look} className="h-[112%] translate-y-[6%]" />
    </div>
  );
}

export function Pips({ rarity }: { rarity: Rarity }) {
  const n = RARITY_PIPS[rarity];
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className="h-2 w-2 rounded-[2px]" style={{ background: i < n ? RARITY[rarity].pip : "var(--line)" }} />
      ))}
    </span>
  );
}

export function PriceTag({ item, owned, equipped, progress }: { item: StoreItem; owned: boolean; equipped: boolean; progress?: { have: number; need: number } }) {
  if (equipped) return <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-extrabold text-on-primary">Wearing</span>;
  if (owned) return <span className="rounded-full bg-selected px-2 py-0.5 text-xs font-extrabold text-primary-strong">Owned</span>;
  if (item.price === null && item.earn)
    return (
      <span className="text-xs font-bold text-muted">
        {earnLabel(item.earn)}
        {progress && ` · ${progress.have}/${progress.need}`}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-sm font-extrabold text-reward-ink">
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
      </svg>
      {item.price} XP
    </span>
  );
}

export function ItemCard(p: { item: StoreItem; base: Look; owned: boolean; equipped: boolean; affordable: boolean; selected: boolean; progress?: { have: number; need: number }; onSelect: () => void }) {
  const r = RARITY[p.item.rarity];
  // No aria-label: the accessible name is the card's visible text, name first (WCAG 2.5.3 label in name).
  return (
    <button
      type="button"
      onClick={p.onSelect}
      aria-pressed={p.selected}
      className={`flex flex-col overflow-hidden rounded-[16px] border-2 border-b-4 bg-card text-left transition-transform active:translate-y-0.5 ${
        p.selected ? "border-primary" : "border-line hover:border-steel"
      }`}
    >
      <div className="order-first flex items-center justify-between gap-2 px-2.5 pt-2" aria-hidden="true">
        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-wider uppercase ${r.pill}`}>{r.label}</span>
        <Pips rarity={p.item.rarity} />
      </div>
      <div className={`grid-paper mx-2.5 mt-2 overflow-hidden rounded-md border-2 border-[#241d2b]/80 ${!p.owned && !p.affordable && p.item.price !== 0 ? "opacity-80" : ""}`}>
        <ItemArt item={p.item} base={p.base} />
      </div>
      <div className="flex grow flex-col px-2.5 pt-2 pb-2.5">
        <span className="font-extrabold leading-tight">
          {p.item.name}
          <span className="sr-only">, {r.label.toLowerCase()}.</span>
        </span>
        <span className="mt-0.5 text-xs leading-snug text-muted">{p.item.tagline}</span>
        <span className="mt-auto pt-2">
          <PriceTag item={p.item} owned={p.owned} equipped={p.equipped} progress={p.progress} />
        </span>
      </div>
    </button>
  );
}
