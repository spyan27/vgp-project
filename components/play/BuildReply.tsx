"use client";

/**
 * "Build a reply" (CLAUDE.md §14, Module 21): fill each labeled part of a
 * message (greeting, main point, ask, sign-off…) from a bank of tiles that
 * also holds extra wrong ones. Tap a tile to put it in the highlighted part;
 * tap a part to choose which one fills next; tap a placed tile to take it
 * out. Every action is a button, so it works by tap and keyboard; dragging a
 * tile onto a part is an optional extra (R-A11Y-01). Placed tiles are pale aqua,
 * never a right or wrong color, until Check.
 */
import { useRef, useState } from "react";
import { DragGhost, keepFocus, useTileDrag } from "./useTileDrag";

export interface BuildBlank {
  id: string;
  label: string;
}

/** Put `id` in part `i`. A tile moved from another part swaps with whatever was in `i`. Pure, for tests. */
export function placeTile(filled: (string | null)[], id: string, i: number): (string | null)[] {
  const next = [...filled];
  const from = next.indexOf(id);
  if (from === i) return next;
  if (from >= 0) next[from] = next[i];
  next[i] = id;
  return next;
}

export function BuildReply({ blanks, tiles, filled, onChange }: { blanks: BuildBlank[]; tiles: { id: string; text: string }[]; filled: (string | null)[]; onChange: (f: (string | null)[]) => void }) {
  const [target, setTarget] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const bankRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const firstEmpty = filled.findIndex((x) => !x);
  const active = target !== null && !filled[target] ? target : firstEmpty >= 0 ? firstEmpty : null;
  const bank = tiles.filter((t) => !filled.includes(t.id));

  const put = (id: string, i: number) => {
    onChange(placeTile(filled, id, i));
    setTarget(null);
    setSaid(`“${byId.get(id)?.text}” is in ${blanks[i].label}.`);
  };
  const takeOut = (i: number) => {
    const id = filled[i];
    if (!id) return;
    onChange(filled.map((x, j) => (j === i ? null : x)));
    setTarget(i);
    setSaid(`Took “${byId.get(id)?.text}” out of ${blanks[i].label}.`);
  };
  const { drag, handle, wasDrop } = useTileDrag((id, key) => {
    if (key?.startsWith("blank:")) put(id, Number(key.slice(6)));
    else if (key === "bank") {
      const i = filled.indexOf(id);
      if (i >= 0) takeOut(i);
    }
  });

  return (
    <div className="grid gap-5">
      <div className="card grid gap-3 p-4">
        <p className="eyebrow">Your reply</p>
        <ol ref={listRef} className="grid gap-3" aria-label="Your reply">
          {blanks.map((b, i) => {
            const id = filled[i];
            const over = drag?.over === `blank:${i}`;
            return (
              <li key={b.id} className="grid gap-1">
                <span className="text-xs font-extrabold tracking-wide text-muted uppercase" aria-hidden="true">
                  {b.label}
                </span>
                {id ? (
                  <button
                    type="button"
                    data-drop={`blank:${i}`}
                    onClick={() => !wasDrop() && takeOut(i)}
                    aria-label={`${b.label}: ${byId.get(id)?.text}. Tap to take it out.`}
                    className={`choice is-selected tile-drag px-3 py-2 text-left ${over ? "drop-over" : ""}`}
                    {...handle(id, byId.get(id)?.text ?? "")}
                  >
                    {byId.get(id)?.text}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-drop={`blank:${i}`}
                    onClick={() => setTarget(i)}
                    aria-pressed={active === i}
                    aria-label={`${b.label}: empty${active === i ? ". The next tile goes here." : ". Tap to fill this part next."}`}
                    className={`blank-slot w-full rounded-[16px] border-2 border-dashed px-3 py-3 text-left text-sm ${active === i ? "is-target" : ""} ${over ? "drop-over" : ""}`}
                  >
                    {active === i ? "Next tile goes here" : "Empty"}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <div>
        <p className="eyebrow mb-2" id="build-bank-label">
          {active !== null ? `Tap a tile to fill: ${blanks[active].label}` : "All parts filled. Tap a part to change it."}
        </p>
        <div className={`flex flex-wrap gap-2 rounded-[16px] ${drag?.over === "bank" ? "drop-over" : ""}`} role="group" aria-labelledby="build-bank-label" data-drop="bank" ref={bankRef}>
          {bank.map((t, k) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (wasDrop()) return;
                if (active === null) return setSaid("Every part is filled. Tap a part to take its tile out first.");
                const i = active;
                put(t.id, i);
                keepFocus(bankRef.current, k, () => listRef.current?.querySelector<HTMLElement>(`[data-drop="blank:${i}"]`));
              }}
              className="choice tile-drag px-3 py-2 text-left"
              {...handle(t.id, t.text)}
            >
              {t.text}
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      <DragGhost drag={drag} />
    </div>
  );
}
