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
            // .choice: white with a steel outline; aria-checked turns it pale aqua with a teal outline. No right/wrong hint.
            className="choice min-h-14 px-4 py-3 text-left text-base leading-snug"
          >
            {o.text}
          </button>
        );
      })}
    </div>
  );
}
