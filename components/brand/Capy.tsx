/**
 * The Unwritten mascot: a capybara drawn in an old rubber-hose cartoon style
 * (thick ink outlines, pie-cut eyes, rosy cheeks), wearing a teal work tie.
 * Drawn in code as SVG: no image files. Decorative unless given a label.
 *
 * Moods: happy (default), cheer (a big win), think (waiting, working on it),
 * oops (a miss or an error). The mascot never reveals whether an answer is
 * right before Check.
 */
export type CapyMood = "happy" | "cheer" | "think" | "oops";

const INK = "var(--ink)";
const FUR = "var(--capy-fur)";
const FUR_DARK = "var(--capy-fur-dark)";
const MUZZLE = "var(--reward)";
const BLUSH = "var(--capy-blush)";

/** A classic pie-cut eye: white eyeball, ink pupil with a wedge cut out of it. */
function Eye({ cx, cy, look = [0, 0] }: { cx: number; cy: number; look?: [number, number] }) {
  const px = cx + look[0];
  const py = cy + 1.2 + look[1];
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx="4.4" ry="5.6" fill="#fff" stroke={INK} strokeWidth="2.2" />
      <ellipse cx={px} cy={py} rx="2.4" ry="3.4" fill={INK} />
      <path d={`M${px} ${py} L${px + 1} ${py - 3.9} L${px + 2.9} ${py - 2.3} Z`} fill="#fff" />
    </g>
  );
}

function Eyes({ mood }: { mood: CapyMood }) {
  if (mood === "cheer")
    return (
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
        <path d="M18.5 22.5 Q23 16.5 27.5 22.5" />
        <path d="M36.5 22.5 Q41 16.5 45.5 22.5" />
      </g>
    );
  const look: [number, number] = mood === "think" ? [1.4, -2] : [0, 0];
  return (
    <g>
      <Eye cx={23} cy={21} look={look} />
      <Eye cx={41} cy={21} look={look} />
      {mood === "oops" && (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M17.5 13.2 L26.5 10.8" />
          <path d="M37.5 10.8 L46.5 13.2" />
        </g>
      )}
      {mood === "think" && (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M18 12.4 Q22.5 9.8 27 11.8" />
          <path d="M37 10.6 L46 11.6" />
        </g>
      )}
    </g>
  );
}

function Mouth({ mood }: { mood: CapyMood }) {
  const philtrum = <path d="M32 42.6 L32 46.6" stroke={INK} strokeWidth="2" strokeLinecap="round" />;
  if (mood === "cheer")
    return (
      <g>
        <path d="M25.5 46 Q32 56 38.5 46 Z" fill={INK} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M28.6 50.2 Q32 54.2 35.4 50.2 Q32 48.6 28.6 50.2 Z" fill="#e46f6f" />
        {philtrum}
      </g>
    );
  if (mood === "think")
    return (
      <g>
        {philtrum}
        <ellipse cx="34" cy="49" rx="2" ry="1.7" fill={INK} />
      </g>
    );
  if (mood === "oops")
    return (
      <g>
        {philtrum}
        <path d="M26 49 Q28 46.8 30 49 Q32 51.2 34 49 Q36 46.8 38 49" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    );
  return (
    <g fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 42.6 L32 47.2" />
      <path d="M26.5 46.4 Q29 49.8 32 47.2 Q35 49.8 37.5 46.4" />
    </g>
  );
}

export function Capy({ mood = "happy", size = 48, tie = true, label, className }: { mood?: CapyMood; size?: number; tie?: boolean; label?: string; className?: string }) {
  const h = tie ? 78 : 64;
  return (
    <svg
      viewBox={`0 0 64 ${h}`}
      width={size}
      height={(size * h) / 64}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {/* Ears: small and set high, like a real capybara */}
      <g stroke={INK} strokeWidth="2.2">
        <ellipse cx="14.5" cy="8.5" rx="4.4" ry="4" fill={FUR} />
        <ellipse cx="49.5" cy="8.5" rx="4.4" ry="4" fill={FUR} />
      </g>
      <ellipse cx="13.9" cy="7.9" rx="2" ry="1.7" fill={FUR_DARK} />
      <ellipse cx="50.1" cy="7.9" rx="2" ry="1.7" fill={FUR_DARK} />

      {/* Collar and tie sit behind the chin */}
      {tie && (
        <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
          <path d="M19 57 L31 60.5 L26.5 66.5 Z" fill="#fff" />
          <path d="M45 57 L33 60.5 L37.5 66.5 Z" fill="#fff" />
          <path d="M29.2 64 L34.8 64 L37 73 L32 77 L27 73 Z" fill="var(--primary)" />
          <path d="M28.4 59.6 L35.6 59.6 L34.6 64.6 L29.4 64.6 Z" fill="var(--primary-strong)" />
        </g>
      )}

      {/* Head: tall and boxy with a flat top */}
      <path
        d="M21 6 H43 C48.5 6 51 9.5 51 15 V47 C51 56 44 61 32 61 C20 61 13 56 13 47 V15 C13 9.5 15.5 6 21 6 Z"
        fill={FUR}
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* A tuft of hair, rubber-hose style */}
      <path d="M28.5 6.8 Q30 2 33 5.8 Q35 2.6 36.4 7" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Cheeks */}
      {mood !== "oops" && (
        <g fill={BLUSH} opacity="0.75">
          <ellipse cx="17" cy="30" rx="2.8" ry="1.9" />
          <ellipse cx="47" cy="30" rx="2.8" ry="1.9" />
        </g>
      )}

      {/* The long, blunt snout and its wide nose */}
      <path d="M23 31 H41 C45.5 31 48 34 48 38.5 V50 C48 56 42 59.6 32 59.6 C22 59.6 16 56 16 50 V38.5 C16 34 18.5 31 23 31 Z" fill={MUZZLE} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M24 37.6 C24 34.6 40 34.6 40 37.6 C40 40.6 36 42.4 32 42.4 C28 42.4 24 40.6 24 37.6 Z" fill={INK} />
      <ellipse cx="28.5" cy="36.4" rx="2.3" ry="0.9" fill="#fff" opacity="0.85" />

      <Eyes mood={mood} />
      <Mouth mood={mood} />

      {/* A nervous sweat drop */}
      {mood === "oops" && <path d="M55 12 Q58.3 17.6 55 19.4 Q51.7 17.6 55 12 Z" fill="var(--selected)" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />}
    </svg>
  );
}

/** The wordmark: the mascot's head beside "Unwritten". */
export function Logo({ size = 32, showName = true, nameClass = "" }: { size?: number; showName?: boolean; nameClass?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Capy size={size} tie={false} />
      {showName && <span className={`font-extrabold tracking-tight text-ink ${nameClass}`}>Unwritten</span>}
    </span>
  );
}

/** The mascot with a short speech bubble beside it. The line is visible text, so screen readers read it once. */
export function CapySays({ mood = "happy", children, size = 44, className = "" }: { mood?: CapyMood; children: React.ReactNode; size?: number; className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Capy mood={mood} size={size} className={mood === "think" ? "capy-think shrink-0" : "capy-bob shrink-0"} />
      <p className="relative rounded-[14px] border-2 border-line bg-card px-3 py-1.5 text-sm font-extrabold text-ink">{children}</p>
    </div>
  );
}
