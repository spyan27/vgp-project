/**
 * The mascot's loading loops (lib/sprites/capy-anim.ts, components/brand/CapyAnim.tsx,
 * components/brand/CapyLoader.tsx): tightening its tie, typing on a laptop,
 * sipping a coffee, one picked at random per loading screen (CLAUDE.md §14).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CapyAnim, slotDelayMs } from "@/components/brand/CapyAnim";
import { CapyLoader } from "@/components/brand/CapyLoader";
import { CAPY_PALETTE, CAPY_W } from "@/lib/sprites/capy";
import {
  ANIM_DY,
  ANIM_FRAMES,
  ANIM_H,
  ANIM_PALETTE,
  ANIM_SEQUENCE,
  ANIM_SLOT_MS,
  ANIM_SLOTS,
  ANIM_STILL,
  ANIM_W,
  animParts,
  animSizeFor,
  CAPY_ANIMS,
  drawAnimFrame,
  isCapyAnim,
  pickAnim,
} from "@/lib/sprites/capy-anim";
import { BASE_PALETTE } from "@/lib/sprites/compose";

const KEYS = new Set([".", ...Object.keys(ANIM_PALETTE), ...Object.keys(ANIM_PALETTE).map((k) => k.toLowerCase()), ...Object.keys(BASE_PALETTE), ...Object.keys(BASE_PALETTE).map((k) => k.toLowerCase())]);
const isColor = (c: string) => /^#[0-9a-f]{6}$/i.test(c) || /^rgba\(/.test(c);
const frames = CAPY_ANIMS.flatMap((id) => ANIM_FRAMES[id].map((_, i) => [id, i] as const));
const colors = (id: (typeof CAPY_ANIMS)[number], i: number) => new Set(drawAnimFrame(id, i).flat());

describe("mascot loading loops", () => {
  it("there are three loops: tie, typing and coffee", () => {
    expect([...CAPY_ANIMS]).toEqual(["tie", "type", "coffee"]);
  });

  it("every part of every frame is a rectangle of known pixel characters inside the canvas", () => {
    for (const [id, i] of frames) {
      for (const p of animParts(id, i)) {
        const w = p.rows[0]?.length ?? 0;
        for (const r of p.rows) expect(r.length, `${id}.${i}: ragged row "${r}"`).toBe(w);
        for (const ch of p.rows.join("")) expect(KEYS.has(ch), `${id}.${i}: unknown pixel "${ch}"`).toBe(true);
        expect(p.x, `${id}.${i}`).toBeGreaterThanOrEqual(0);
        expect(p.y + ANIM_DY, `${id}.${i}`).toBeGreaterThanOrEqual(0);
        expect(p.x + w, `${id}.${i}`).toBeLessThanOrEqual(ANIM_W);
        expect(p.y + ANIM_DY + p.rows.length, `${id}.${i}`).toBeLessThanOrEqual(ANIM_H);
      }
    }
  });

  it("every frame draws to valid colors on the full canvas, the same way every time", () => {
    for (const [id, i] of frames) {
      const px = drawAnimFrame(id, i);
      expect(px.length).toBe(ANIM_H);
      for (const row of px) {
        expect(row.length).toBe(ANIM_W);
        for (const c of row) if (c !== null) expect(isColor(c), `${id}.${i}: ${c}`).toBe(true);
      }
      expect(drawAnimFrame(id, i)).toEqual(px);
    }
  });

  it("each loop has at least three different frames, and no two frames of a loop are the same picture", () => {
    for (const id of CAPY_ANIMS) {
      const pics = ANIM_FRAMES[id].map((_, i) => JSON.stringify(drawAnimFrame(id, i)));
      expect(pics.length, id).toBeGreaterThanOrEqual(3);
      expect(new Set(pics).size, id).toBe(pics.length);
    }
  });

  it("each sequence fills every slot with a real frame, uses every frame, and actually moves", () => {
    for (const id of CAPY_ANIMS) {
      const seq = ANIM_SEQUENCE[id];
      expect(seq.length, id).toBe(ANIM_SLOTS);
      for (const f of seq) expect(f >= 0 && f < ANIM_FRAMES[id].length, `${id}: frame ${f}`).toBe(true);
      expect(new Set(seq).size, id).toBe(ANIM_FRAMES[id].length);
      expect(ANIM_STILL[id] >= 0 && ANIM_STILL[id] < ANIM_FRAMES[id].length, id).toBe(true);
    }
  });

  it("the mascot keeps its suit and teal tie in every frame", () => {
    for (const [id, i] of frames) {
      const c = colors(id, i);
      for (const k of [CAPY_PALETTE.J, CAPY_PALETTE.A, CAPY_PALETTE.U]) expect(c.has(k), `${id}.${i}: ${k}`).toBe(true);
    }
  });

  it("each loop shows its own prop: the laptop only when typing, the steaming mug only with coffee", () => {
    const has = (id: (typeof CAPY_ANIMS)[number], color: string) => ANIM_FRAMES[id].some((_, i) => colors(id, i).has(color));
    // Laptop keys and screen glow.
    expect(has("type", ANIM_PALETTE.Q)).toBe(true);
    expect(has("type", BASE_PALETTE.L)).toBe(true);
    // Steam.
    expect(has("coffee", ANIM_PALETTE.V)).toBe(true);
    for (const id of ["tie", "coffee"] as const) expect(has(id, ANIM_PALETTE.Q), id).toBe(false);
    for (const id of ["tie", "type"] as const) expect(has(id, ANIM_PALETTE.V), id).toBe(false);
  });

  it("the tie loop starts loose and ends straight: its last frame's tie matches the still mascot's", () => {
    const first = drawAnimFrame("tie", 0);
    const last = drawAnimFrame("tie", ANIM_FRAMES.tie.length - 1);
    // The tie rows sit at columns 17 to 19 (mascot grid), shifted down by the headroom.
    const tieRows = (px: (string | null)[][]) => px.slice(10 + ANIM_DY, 15 + ANIM_DY).map((r) => r.slice(17, 20));
    expect(tieRows(first)).not.toEqual(tieRows(last));
  });

  it("pickAnim picks each loop and never anything else", () => {
    expect(pickAnim(() => 0)).toBe("tie");
    expect(pickAnim(() => 0.5)).toBe("type");
    expect(pickAnim(() => 0.999)).toBe("coffee");
    // Out-of-range randoms are clamped, never undefined.
    expect(pickAnim(() => 1)).toBe("coffee");
    expect(pickAnim(() => -0.1)).toBe("tie");
    const seen = new Set(Array.from({ length: 300 }, () => pickAnim()));
    expect(seen).toEqual(new Set(CAPY_ANIMS));
    expect(isCapyAnim("coffee")).toBe(true);
    expect(isCapyAnim("dance")).toBe(false);
  });

  it("slot delays put each slot on screen in turn: slot 0 at the start, slot k k slots in", () => {
    expect(slotDelayMs(0)).toBe(-0);
    for (let k = 1; k < ANIM_SLOTS; k++) expect(slotDelayMs(k)).toBe(-(ANIM_SLOTS - k) * ANIM_SLOT_MS);
  });

  it("the loaf is drawn at the same scale as the still mascot", () => {
    expect(animSizeFor(CAPY_W)).toBe(ANIM_W);
    expect(animSizeFor(132)).toBe(Math.round((132 * ANIM_W) / CAPY_W));
  });
});

describe("CapyAnim and CapyLoader render", () => {
  it("R-A11Y-01: the loop is decorative, has one group per slot and one still frame", () => {
    for (const id of CAPY_ANIMS) {
      const html = renderToStaticMarkup(createElement(CapyAnim, { anim: id, size: 160 }));
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain(`data-anim="${id}"`);
      expect(html.match(/class="capy-slot"/g)?.length).toBe(ANIM_SLOTS);
      expect(html.match(/class="capy-still"/g)?.length).toBe(1);
      expect(html).toContain('shape-rendering="crispEdges"');
      expect(html).not.toMatch(/<title|aria-label/);
    }
  });

  it("R-A11Y-01: under reduced motion the CSS hides the slots and shows only the still frame", () => {
    const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
    const block = css.slice(css.indexOf("@keyframes capy-slot"));
    const reduced = block.slice(block.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.capy-anim \.capy-slot \{ display: none; animation: none; \}/);
    expect(reduced).toMatch(/\.capy-anim \.capy-still \{ display: inline; \}/);
    // With motion allowed, the still frame stays hidden so only one picture shows at a time.
    expect(block).toMatch(/\.capy-anim \.capy-still \{ display: none; \}/);
  });

  it("the loader's first render is the plain thinking mascot, so server and browser HTML match", () => {
    const html = renderToStaticMarkup(createElement(CapyLoader));
    expect(html).not.toContain("capy-anim");
    expect(html).toContain("capy-think");
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading…");
  });
});
