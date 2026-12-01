"use client";

/**
 * Put in order as a tile bank (CLAUDE.md §10): tap a tile to move it into the
 * next numbered slot; tap a placed tile to send it back. Every interaction is
 * a button, so it works by tap and keyboard; no drag required (R-A11Y-01).
 */
export function TileOrder({ items, placed, onChange }: { items: { id: string; text: string }[]; placed: string[]; onChange: (p: string[]) => void }) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const bank = items.filter((i) => !placed.includes(i.id));
  return (
    <div className="grid gap-5">
      <ol className="grid gap-2" aria-label="Your order">
        {items.map((_, i) => {
          const id = placed[i];
          return (
            <li key={i} className="flex items-stretch gap-2">
              <span aria-hidden="true" className="flex w-8 shrink-0 items-center justify-center rounded-xl bg-surface font-extrabold text-muted">
                {i + 1}
              </span>
              {id ? (
                <button
                  type="button"
                  onClick={() => onChange(placed.filter((x) => x !== id))}
                  aria-label={`Position ${i + 1}: ${byId.get(id)!.text}. Tap to send it back.`}
                  className="grow rounded-[16px] border-2 border-b-4 border-secondary bg-surface px-3 py-2 text-left font-bold focus-visible:outline-3 focus-visible:outline-secondary"
                >
                  {byId.get(id)!.text}
                </button>
              ) : (
                <span className="grow rounded-[16px] border-2 border-dashed border-line px-3 py-3 text-sm text-muted">Empty</span>
              )}
            </li>
          );
        })}
      </ol>
      <div>
        <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase" id="bank-label">
          {bank.length ? "Tap to place next" : "All placed. Tap a placed tile to change it."}
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="bank-label">
          {bank.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => onChange([...placed, i.id])}
              className="rounded-[16px] border-2 border-b-4 border-line bg-bg px-3 py-2 text-left font-bold transition-transform focus-visible:outline-3 focus-visible:outline-secondary active:translate-y-0.5"
            >
              {i.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
