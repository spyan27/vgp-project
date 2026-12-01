"use client";

/** Large tappable option cards stacked vertically (pick a reply, branching steps). */
export function OptionCards({ options, value, onChange, label }: { options: { id: string; text: string }[]; value: string | null; onChange: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-3">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`min-h-14 rounded-[16px] border-2 border-b-4 px-4 py-3 text-left text-base leading-snug font-bold transition-transform focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary active:translate-y-0.5 ${
              on ? "border-secondary bg-surface text-secondary" : "border-line bg-bg"
            }`}
          >
            {o.text}
          </button>
        );
      })}
    </div>
  );
}
