"use client";

/**
 * Optional pointer drag for tiles ("Put in order", "Build a reply"). It is an
 * extra, never required: every tile is also a button that works by tap and
 * keyboard (R-A11Y-01). Mouse and pen start a drag after a small move. Touch
 * starts one after a short press, so a swipe that starts on a tile still
 * scrolls the page. Drop targets carry `data-drop="<key>"`; `onDrop` gets the
 * tile id and the key under the pointer (or null). Holding a tile near the
 * top or bottom edge scrolls the page, so a part off-screen can be reached.
 * Escape cancels a drag.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export interface TileDrag {
  id: string;
  text: string;
  x: number;
  y: number;
  /** The drop target under the pointer, if any. */
  over: string | null;
}

const TOUCH_HOLD_MS = 220;
const MOVE_SLOP = 6;
/** Near the top or bottom edge, the page scrolls so a part off-screen can be reached. */
const EDGE = 72;
const MAX_SCROLL = 14;

function edgeSpeed(y: number): number {
  const h = window.innerHeight;
  if (y < EDGE) return -Math.ceil(((EDGE - y) / EDGE) * MAX_SCROLL);
  if (y > h - EDGE) return Math.ceil(((y - (h - EDGE)) / EDGE) * MAX_SCROLL);
  return 0;
}

function dropKeyAt(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
  return el?.dataset.drop ?? null;
}

export function useTileDrag(onDrop: (id: string, target: string | null) => void) {
  const [drag, setDrag] = useState<TileDrag | null>(null);
  const press = useRef<{ id: string; text: string; x: number; y: number; pointerId: number; touch: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const active = useRef<TileDrag | null>(null);
  const justDropped = useRef(false);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const scroll = useRef<{ speed: number; raf: number }>({ speed: 0, raf: 0 });

  const stopScroll = useCallback(() => {
    cancelAnimationFrame(scroll.current.raf);
    scroll.current = { speed: 0, raf: 0 };
  }, []);
  /** While the pointer sits near an edge, keep scrolling and keep the target under it current. */
  const edgeScroll = useCallback((y: number) => {
    scroll.current.speed = edgeSpeed(y);
    if (!scroll.current.speed || scroll.current.raf) return;
    const step = () => {
      const d = active.current;
      if (!d || !scroll.current.speed) return stopScroll();
      window.scrollBy(0, scroll.current.speed);
      const next = { ...d, over: dropKeyAt(d.x, d.y) };
      active.current = next;
      setDrag(next);
      scroll.current.raf = requestAnimationFrame(step);
    };
    scroll.current.raf = requestAnimationFrame(step);
  }, [stopScroll]);

  const begin = useCallback((x: number, y: number) => {
    const p = press.current;
    if (!p) return;
    const d = { id: p.id, text: p.text, x, y, over: dropKeyAt(x, y) };
    active.current = d;
    setDrag(d);
  }, []);

  useEffect(() => {
    const clear = () => {
      if (press.current?.timer) clearTimeout(press.current.timer);
      press.current = null;
    };
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (active.current) {
        if (p && e.pointerId !== p.pointerId) return;
        e.preventDefault();
        const d = { ...active.current, x: e.clientX, y: e.clientY, over: dropKeyAt(e.clientX, e.clientY) };
        active.current = d;
        setDrag(d);
        edgeScroll(e.clientY);
        return;
      }
      if (!p || e.pointerId !== p.pointerId) return;
      const far = Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_SLOP;
      if (p.touch) {
        // Moved before the hold finished: it's a scroll, not a drag.
        if (far) clear();
        else press.current = { ...p, x: e.clientX, y: e.clientY };
      } else if (far) begin(e.clientX, e.clientY);
    };
    const up = (e: PointerEvent) => {
      const d = active.current;
      clear();
      stopScroll();
      if (!d) return;
      active.current = null;
      setDrag(null);
      // The click that follows a drag must not also place the tile.
      justDropped.current = true;
      setTimeout(() => (justDropped.current = false), 0);
      dropRef.current(d.id, dropKeyAt(e.clientX, e.clientY));
    };
    const cancel = () => {
      clear();
      stopScroll();
      active.current = null;
      setDrag(null);
    };
    // While dragging by touch, keep the page from scrolling under the finger.
    const touchMove = (e: TouchEvent) => {
      if (active.current) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active.current) cancel();
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      clear();
      stopScroll();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("keydown", key);
    };
  }, [begin, edgeScroll, stopScroll]);

  /** Props for a draggable tile button. */
  const handle = useCallback(
    (id: string, text: string) => ({
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        const touch = e.pointerType === "touch";
        press.current = { id, text, x: e.clientX, y: e.clientY, pointerId: e.pointerId, touch };
        if (touch) {
          const startX = e.clientX;
          const startY = e.clientY;
          press.current.timer = setTimeout(() => {
            if (press.current?.id === id) begin(press.current.x ?? startX, press.current.y ?? startY);
          }, TOUCH_HOLD_MS);
        }
      },
      "data-dragging": drag?.id === id ? "true" : undefined,
    }),
    [begin, drag?.id],
  );

  /** True right after a drop, so the tile's click handler can ignore the click the drop produced. */
  const wasDrop = useCallback(() => justDropped.current, []);

  return { drag, handle, wasDrop };
}

/** The tile that follows the pointer while dragging. Decorative: the buttons carry the meaning. */
export function DragGhost({ drag }: { drag: TileDrag | null }) {
  if (!drag) return null;
  return (
    <div aria-hidden="true" className="tile-ghost choice is-selected pointer-events-none fixed z-50 max-w-[280px] px-3 py-2 text-left shadow-xl" style={{ left: drag.x, top: drag.y }}>
      {drag.text}
    </div>
  );
}

/**
 * After a tap removes the focused tile from the bank, focus would fall back to
 * the page. Put it on the tile now at the same spot in the bank, or on
 * `fallback` when the bank is empty, so a keyboard user can keep going (R-A11Y-01).
 */
export function keepFocus(bank: HTMLElement | null, index: number, fallback?: () => HTMLElement | null | undefined) {
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const tiles = bank ? [...bank.querySelectorAll<HTMLElement>("button")] : [];
    (tiles[Math.min(index, tiles.length - 1)] ?? fallback?.())?.focus();
  });
}
