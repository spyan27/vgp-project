/** One line icon per skill, used on the lesson path's section banners. Decorative. */
const PATHS: Record<string, string> = {
  // Speech bubble
  comm: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm4 5h8m-8 3h5",
  // Ranked list
  prio: "M9 6h11M9 12h11M9 18h11M4 5l1.2-1V8M3.8 11.2c.4-.6 1.8-.7 1.8.3 0 .9-1.8 1.5-1.8 2.5h2M4 16.5h1.6l-1 1.3c.8 0 1.2.4 1.2 1s-.6 1.2-1.8.7",
  // Calendar
  meet: "M4 7h16v13H4zM4 11h16M8 4v5m8-5v5m-7 6h2m3 0h2",
  // Undo arrow
  mist: "M9 6 5 10l4 4M5 10h9a4.5 4.5 0 0 1 0 9h-3",
};

export function SkillIcon({ skill, size = 24 }: { skill: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[skill] ?? PATHS.comm} />
    </svg>
  );
}
