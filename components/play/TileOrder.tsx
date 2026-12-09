"use client";

/**
 * Put in order as a tile bank (CLAUDE.md §10): tap a tile to move it into the
 * next numbered slot; tap a placed tile to send it back. Every interaction is
 * a button, so it works by tap and keyboard; no drag required (R-A11Y-01).
 * Dragging a tile onto a slot (or back onto the bank) is an optional extra.
 */
import { useRef } from "react";
import { DragGhost, keepFocus, useTileDrag } from "./useTileDrag";

/** Put `id` at slot `i` (0-based), taking it out of wherever it was. Slots past the end append. Pure, for tests. */
export function moveTile(placed: string[], id: string, i: number): string[] {
  const rest = placed.filter((x) => x !== id);
  const at = Math.max(0, Math.min(i, rest.length));
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

export function TileOrder({ items, placed, onChange }: { items: { id: string; text: string }[]; placed: string[]; onChange: (p: string[]) => void }) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const bank = items.filter((i) => !placed.includes(i.id));
  const bankRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const { drag, handle, wasDrop } = useTileDrag((id, key) => {
    if (key?.startsWith("slot:")) onChange(moveTile(placed, id, Number(key.slice(5))));
    else if (key === "bank") onChange(placed.filter((x) => x !== id));
  });
  return (
    <div className="grid gap-5">
      <ol ref={listRef} className="grid gap-2" aria-label="Your order">
        {items.map((_, i) => {
          const id = placed[i];
          const over = drag?.over === `slot:${i}`;
          return (
            <li key={i} className="flex items-stretch gap-2">
              <span aria-hidden="true" className="flex w-8 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-card font-extrabold text-muted">
                {i + 1}
              </span>
              {id ? (
                <button
                  type="button"
                  data-drop={`slot:${i}`}
                  onClick={() => !wasDrop() && onChange(placed.filter((x) => x !== id))}
                  aria-label={`Position ${i + 1}: ${byId.get(id)!.text}. Tap to send it back.`}
                  className={`choice is-selected tile-drag grow px-3 py-2 text-left ${over ? "drop-over" : ""}`}
                  {...handle(id, byId.get(id)!.text)}
                >
                  {byId.get(id)!.text}
                </button>
              ) : (
                <span data-drop={`slot:${i}`} className={`grow rounded-[16px] border-2 border-dashed border-steel px-3 py-3 text-sm text-muted ${over ? "drop-over" : ""}`}>
                  Empty
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div>
        <p className="eyebrow mb-2" id="bank-label">
          {bank.length ? "Tap to place next" : "All placed. Tap a placed tile to change it."}
        </p>
        <div className={`flex flex-wrap gap-2 rounded-[16px] ${drag?.over === "bank" ? "drop-over" : ""}`} role="group" aria-labelledby="bank-label" data-drop="bank" ref={bankRef}>
          {bank.map((i, k) => (
            <button
              key={i.id}
              type="button"
              onClick={() => {
                if (wasDrop()) return;
                const at = placed.length;
                onChange([...placed, i.id]);
                keepFocus(bankRef.current, k, () => listRef.current?.querySelector<HTMLElement>(`[data-drop="slot:${at}"]`));
              }}
              className="choice tile-drag px-3 py-2 text-left"
              {...handle(i.id, i.text)}
            >
              {i.text}
            </button>
          ))}
        </div>
      </div>
      <DragGhost drag={drag} />
    </div>
  );
}
