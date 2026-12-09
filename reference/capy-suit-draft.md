# Mascot draft: the loaf capybara in a suit (2026-12-09)

A draft for the team, not live. The app still draws the loaf in a teal tie (`lib/sprites/capy.ts`). The comparison canvas from Session 13 shows these at full size, in all four moods, and in the top-bar wordmark.

The suit is one more layer on the 28 × 19 loaf, on the same engine as the store avatars (`lib/sprites/compose.ts`). It goes over `CAPY_BODY` in place of `CAPY_TIE`, and the mood faces go on top, so all four moods work without changes. Each character is one pixel: `.` is transparent, `K` is the outline, `W` is the shirt, and lower case is a darker shade of the same key.

```ts
/** Jacket over the loaf below the head, lapels at the neck, white collar, tie, pocket square, sleeve and cuff. */
export const CAPY_SUIT: Part = { x: 1, y: 4, rows: [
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
] };
```

Keys: `J` jacket, `j` lapels, seams and shading, `H` highlight along the back (keeps the jacket apart from the dark outline), `P` pocket square, `A` tie.

| Colorway | J (jacket) | H (highlight) | A (tie) | P (pocket square) |
|---|---|---|---|---|
| A. Navy suit | `#22305c` | `#34477f` | `#007a80` (brand teal) | `#007a80` |
| B. Teal suit | `#007a80` | `#2a9a9f` | `#22305c` (navy) | `#f7f3ea` (white) |

To apply one: add the part and its palette to `lib/sprites/capy.ts`, draw it in place of the tie, update the tie test in `tests/unit/capy.test.ts`, and change the mascot line in CLAUDE.md §10.
