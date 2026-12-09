"use client";

/**
 * A full-screen loading state with one of the mascot's loops, picked at random
 * each time it opens (CLAUDE.md §14). Used by the route loading screens
 * (app/{learn,progress,store,profile}/loading.tsx).
 *
 * The loop is picked after the page reaches the browser: until then the plain
 * thinking mascot shows, so the server's HTML and the browser's first render
 * always match. It never holds the page: it shows only for as long as the
 * page takes to load (R-PERF-01).
 */
import { useEffect, useState } from "react";
import { Capy } from "@/components/brand/Capy";
import { CapyAnim } from "@/components/brand/CapyAnim";
import { ANIM_H, ANIM_W, animSizeFor, pickAnim, type CapyAnimId } from "@/lib/sprites/capy-anim";

export function CapyLoader({ label = "Loading…", capySize = 112 }: { label?: string; capySize?: number }) {
  const [anim, setAnim] = useState<CapyAnimId | null>(null);
  useEffect(() => setAnim(pickAnim()), []);
  const w = animSizeFor(capySize);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center text-center" aria-busy="true">
      {/* Same box either way, so nothing shifts when the loop starts. */}
      <div className="flex items-end justify-center" style={{ width: w, height: (w * ANIM_H) / ANIM_W }}>
        {anim ? <CapyAnim anim={anim} size={w} /> : <Capy mood="think" size={capySize} className="capy-think" />}
      </div>
      <p className="mt-4 font-extrabold text-muted" role="status">
        {label}
      </p>
    </main>
  );
}
