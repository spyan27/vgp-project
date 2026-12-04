/** Deterministic, seeded display shuffles. Pure; no I/O. */

/** Deterministic shuffle seeded by a string (a scenario id or a standard item id). */
export function seededShuffle<T>(xs: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Display order for reply options. In the content files the keyed answer is
 * usually option "a", so showing options in file order would put the best
 * answer first every time. Our code (not the model, R-GEN-01) shuffles the
 * display order per scenario; ids, points and the key are unchanged.
 */
export function optionOrder<T extends { id: string }>(options: T[], seed: string): T[] {
  return seededShuffle(options, seed);
}
