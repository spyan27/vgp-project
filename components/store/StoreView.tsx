"use client";

/**
 * The XP store (CLAUDE.md §14). Tap a card to try it on the stage, then buy or
 * wear it. Spending uses the store balance only; earned XP, levels and
 * streaks never change (R-STORE-01).
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { buyAction, equipAction, skinToneAction } from "@/app/actions/store";
import { Sprite, Stage } from "@/components/sprites/Sprite";
import { ErrorText } from "@/components/ui";
import { ITEM_KINDS, KIND_LABELS, earnLabel, type ItemKind, type StoreItem } from "@/lib/store/catalog";
import { SKIN_TONES, type Look } from "@/lib/sprites/look";
import type { BackdropId } from "@/lib/sprites/scenes";
import type { StoreView as Data } from "@/lib/services/store";
import { ItemCard, PriceTag, RARITY, itemPreviewLook } from "./ItemCard";

export function StoreView({ data }: { data: Data }) {
  const router = useRouter();
  const [tab, setTab] = useState<ItemKind>("avatar");
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [bought, setBought] = useState<StoreItem | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const sel = data.items.find((v) => v.item.id === selected) ?? null;

  // The stage shows what you're wearing, plus whatever you're trying on.
  const preview = useMemo<{ look: Look; scene: BackdropId }>(() => {
    if (!sel) return { look: data.look, scene: data.backdrop };
    if (sel.item.kind === "backdrop") return { look: data.look, scene: sel.item.backdrop };
    return { look: itemPreviewLook(sel.item, data.look) ?? data.look, scene: data.backdrop };
  }, [sel, data.look, data.backdrop]);

  const items = data.items.filter((v) => v.item.kind === tab);
  const rewards = data.newRewards.map((id) => data.items.find((v) => v.item.id === id)?.item).filter(Boolean) as StoreItem[];

  const act = (fn: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.message ?? "That didn’t work. Try again.");
      else {
        setError(undefined);
        after?.();
      }
      router.refresh();
    });

  const buy = () => {
    if (!sel) return;
    const item = sel.item;
    act(
      () => buyAction(item.id),
      () => {
        setConfirming(false);
        setBought(item);
      },
    );
  };
  const wear = (item: StoreItem) =>
    act(
      () => equipAction(item.kind, item.id),
      () => {
        setBought(null);
        setSelected(null);
      },
    );
  const takeOff = (item: StoreItem) => act(() => equipAction(item.kind, null), () => setSelected(null));

  return (
    <main className="pt-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Store</h1>
          <p className="text-sm text-muted">Spend XP on looks. Your progress never goes down.</p>
        </div>
        <div className="text-right" aria-live="polite">
          <p className="inline-flex items-center gap-1 text-2xl font-extrabold text-secondary">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
            </svg>
            {data.balance.toLocaleString("en-US")}
          </p>
          <p className="text-xs text-muted">XP to spend · {data.earned.toLocaleString("en-US")} earned</p>
        </div>
      </div>

      {rewards.length > 0 && (
        <div className="pop-in mt-4 rounded-[16px] border-2 border-b-4 border-mastery bg-mastery/20 p-3" role="status">
          <p className="font-extrabold">You earned a reward!</p>
          <p className="text-sm">{rewards.map((r) => r.name).join(" and ")} {rewards.length === 1 ? "is" : "are"} now yours. Find {rewards.length === 1 ? "it" : "them"} below.</p>
        </div>
      )}

      {/* Stage: your avatar on your backdrop, with any try-on. */}
      <section className="mt-4 overflow-hidden rounded-[20px] border-2 border-b-4 border-line" aria-label="Preview">
        <Stage look={preview.look} scene={preview.scene} label={sel ? `Preview of you with ${sel.item.name}` : "Your avatar"}>
          {sel && !sel.owned && (
            <span className="absolute top-2 left-2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-extrabold text-white">Trying on</span>
          )}
        </Stage>
      </section>

      <div role="tablist" aria-label="Store sections" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {ITEM_KINDS.map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => {
              setTab(k);
              setSelected(null);
              setError(undefined);
            }}
            className={`shrink-0 rounded-full border-2 border-b-4 px-3.5 py-1.5 text-sm font-extrabold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary ${
              tab === k ? "border-secondary-edge bg-secondary text-on-color" : "border-line bg-bg text-ink"
            }`}
          >
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={KIND_LABELS[tab]} className="mt-4">
        {tab === "avatar" && <SkinPicker current={data.equipped.skin} pending={pending} onPick={(i) => act(() => skinToneAction(i))} />}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((v) => (
            <li key={v.item.id} className="flex">
              <div className="flex w-full [&>button]:w-full">
                <ItemCard
                  item={v.item}
                  base={data.look}
                  owned={v.owned}
                  equipped={v.equipped}
                  affordable={v.affordable}
                  progress={v.progress}
                  selected={selected === v.item.id}
                  onSelect={() => {
                    setSelected(selected === v.item.id ? null : v.item.id);
                    setConfirming(false);
                    setError(undefined);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Action bar for the selected card, above the tab bar. */}
      {sel && (
        <div className="sheet-in fixed inset-x-0 bottom-[62px] z-20 flex justify-center px-3">
          <div className="w-full max-w-[600px] rounded-[20px] border-2 border-b-4 border-line bg-bg p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-extrabold">{sel.item.name}</p>
                <PriceTag item={sel.item} owned={sel.owned} equipped={sel.equipped} progress={sel.progress} />
              </div>
              <div className="w-44 shrink-0">
                {sel.equipped ? (
                  sel.item.kind === "avatar" || sel.item.kind === "backdrop" ? (
                    <button type="button" className="btn btn-secondary" disabled>Wearing</button>
                  ) : (
                    <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => takeOff(sel.item)}>Take off</button>
                  )
                ) : sel.owned ? (
                  <button type="button" className="btn btn-primary" disabled={pending} onClick={() => wear(sel.item)}>{sel.item.kind === "backdrop" ? "Use it" : "Wear it"}</button>
                ) : sel.item.price === null ? (
                  <button type="button" className="btn btn-secondary" disabled>Locked</button>
                ) : (
                  <button type="button" className="btn btn-primary" disabled={pending || !sel.affordable} onClick={() => setConfirming(true)}>
                    {sel.affordable ? "Buy" : `Need ${sel.item.price - data.balance} XP`}
                  </button>
                )}
              </div>
            </div>
            {sel.item.price === null && sel.item.earn && !sel.owned && <p className="mt-2 text-sm text-muted">{earnLabel(sel.item.earn)} to earn this one. It stays yours after that.</p>}
            {!sel.owned && sel.item.price !== null && !sel.affordable && <p className="mt-2 text-sm text-muted">Each challenge earns up to 100 XP, plus 50 for hitting your daily goal.</p>}
            <ErrorText>{error}</ErrorText>
          </div>
        </div>
      )}

      {confirming && sel && sel.item.price !== null && (
        <Dialog labelledBy="buy-h" onClose={() => setConfirming(false)}>
          <h2 id="buy-h" className="text-2xl font-extrabold">Get {sel.item.name}?</h2>
          <p className="mt-2 text-muted">
            This spends {sel.item.price} XP from your store balance. You’ll have {data.balance - sel.item.price} left. Your earned XP, levels and streak stay the same.
          </p>
          <div className="mt-5 grid gap-3">
            <button type="button" className="btn btn-primary" disabled={pending} onClick={buy} autoFocus>
              {pending ? "Buying…" : `Spend ${sel.item.price} XP`}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>Not now</button>
          </div>
          <ErrorText>{error}</ErrorText>
        </Dialog>
      )}

      {bought && (
        <Dialog labelledBy="got-h" onClose={() => setBought(null)}>
          <div className="relative mx-auto w-28">
            {bought.kind !== "backdrop" ? (
              <Sprite look={itemPreviewLook(bought, data.look) ?? data.look} pose={{ happy: true, mouth: "grin" }} className="sprite-jump w-full" />
            ) : (
              <Sprite look={data.look} pose={{ happy: true, mouth: "grin" }} className="sprite-jump w-full" />
            )}
            {["-left-4 top-2", "-right-3 top-6", "left-2 -top-2", "right-0 bottom-8"].map((pos, i) => (
              <span key={pos} aria-hidden="true" className={`sparkle absolute ${pos} text-2xl text-mastery`} style={{ animationDelay: `${i * 0.12}s` }}>
                ✦
              </span>
            ))}
          </div>
          <h2 id="got-h" className="mt-3 text-center text-2xl font-extrabold">It’s yours!</h2>
          <p className="mt-1 text-center text-muted">
            {bought.name} · <span className={`rounded-md px-1.5 py-0.5 text-xs font-black uppercase ${RARITY[bought.rarity].pill}`}>{RARITY[bought.rarity].label}</span>
          </p>
          <div className="mt-5 grid gap-3">
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => wear(bought)} autoFocus>
              {bought.kind === "backdrop" ? "Use it now" : "Wear it now"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setBought(null)}>Keep shopping</button>
          </div>
        </Dialog>
      )}
    </main>
  );
}

function SkinPicker({ current, pending, onPick }: { current: number; pending: boolean; onPick: (i: number) => void }) {
  return (
    <fieldset className="mb-4 rounded-[16px] border-2 border-line p-3">
      <legend className="px-1 text-sm font-extrabold">Skin tone · always free</legend>
      <div className="flex flex-wrap gap-2">
        {SKIN_TONES.map((t, i) => (
          <button
            key={t.name}
            type="button"
            disabled={pending}
            aria-pressed={current === i}
            aria-label={t.name}
            title={t.name}
            onClick={() => onPick(i)}
            className={`h-11 w-11 rounded-full border-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary ${current === i ? "border-secondary" : "border-line"}`}
            style={{ background: t.skin }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Dialog({ labelledBy, onClose, children }: { labelledBy: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 sm:items-center" role="dialog" aria-modal="true" aria-labelledby={labelledBy} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="sheet-in w-full max-w-[600px] rounded-t-[24px] bg-bg p-6 sm:rounded-[24px]">
        {children}
      </div>
    </div>
  );
}
