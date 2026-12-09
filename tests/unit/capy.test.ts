/**
 * The loaf mascot (lib/sprites/capy.ts, components/brand/Capy.tsx): hand-drawn
 * pixel art on the store avatars' engine, four moods, in a navy suit (optional).
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Capy, Logo } from "@/components/brand/Capy";
import { CAPY_BODY, CAPY_FACES, CAPY_H, CAPY_MOODS, CAPY_PALETTE, CAPY_SUIT, CAPY_W, drawCapy } from "@/lib/sprites/capy";
import { BASE_PALETTE, type Part } from "@/lib/sprites/compose";

const KEYS = new Set([".", ...Object.keys(CAPY_PALETTE), ...Object.keys(CAPY_PALETTE).map((k) => k.toLowerCase()), ...Object.keys(BASE_PALETTE)]);
const parts: [string, Part][] = [["body", CAPY_BODY], ["suit", CAPY_SUIT], ...CAPY_MOODS.flatMap((m) => CAPY_FACES[m].map((p, i): [string, Part] => [`${m}.${i}`, p]))];
const isColor = (c: string) => /^#[0-9a-f]{6}$/i.test(c) || /^rgba\(/.test(c);
const flat = (mood: (typeof CAPY_MOODS)[number], suit = true) => drawCapy(mood, suit).flat();

describe("loaf mascot", () => {
  it("every part is a rectangle of known pixel characters inside the 28 × 19 canvas", () => {
    for (const [name, p] of parts) {
      const w = p.rows[0]?.length ?? 0;
      for (const r of p.rows) expect(r.length, `${name}: ragged row "${r}"`).toBe(w);
      for (const ch of p.rows.join("")) expect(KEYS.has(ch), `${name}: unknown pixel "${ch}"`).toBe(true);
      expect(p.x, name).toBeGreaterThanOrEqual(0);
      expect(p.y, name).toBeGreaterThanOrEqual(0);
      expect(p.x + w, name).toBeLessThanOrEqual(CAPY_W);
      expect(p.y + p.rows.length, name).toBeLessThanOrEqual(CAPY_H);
    }
  });

  it("every mood draws to valid colors, the same way every time", () => {
    for (const mood of CAPY_MOODS) {
      const px = drawCapy(mood);
      expect(px.length).toBe(CAPY_H);
      for (const row of px) {
        expect(row.length).toBe(CAPY_W);
        for (const c of row) if (c !== null) expect(isColor(c), `${mood}: ${c}`).toBe(true);
      }
      expect(drawCapy(mood)).toEqual(px);
    }
  });

  it("the four moods are four different faces", () => {
    const faces = new Set(CAPY_MOODS.map((m) => JSON.stringify(drawCapy(m))));
    expect(faces.size).toBe(4);
  });

  it("only the oops mood sweats", () => {
    for (const mood of CAPY_MOODS) expect(flat(mood).includes(CAPY_PALETTE.D), mood).toBe(mood === "oops");
  });

  it("the suit is navy with the brand teal tie, works in every mood, and can be left off", () => {
    for (const mood of CAPY_MOODS) {
      const px = flat(mood);
      for (const c of [CAPY_PALETTE.J, CAPY_PALETTE.H, CAPY_PALETTE.A, BASE_PALETTE.W]) expect(px.includes(c), `${mood}: ${c}`).toBe(true);
    }
    const bare = flat("happy", false);
    for (const c of [CAPY_PALETTE.J, CAPY_PALETTE.H, CAPY_PALETTE.A, CAPY_PALETTE.P]) expect(bare.includes(c), c).toBe(false);
  });

  it("the suit keeps the head, face and paws as fur", () => {
    const grid = drawCapy("happy");
    // Eye, blush and ear stay where the face parts put them.
    expect(grid[5][20]).toBe(BASE_PALETTE.E);
    expect(grid[7][17]).toBe(CAPY_PALETTE.B);
    expect(grid[1][17]).toBe(CAPY_PALETTE.N);
    // Both paws peek out below the jacket hem.
    expect(grid[16][3]).toBe(CAPY_PALETTE.U);
    expect(grid[16][18]).toBe(CAPY_PALETTE.U);
  });

  it("R-A11Y-01: decorative by default, named when given a label; the logo shows the name as text", () => {
    const plain = renderToStaticMarkup(createElement(Capy));
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).not.toContain("role=");
    const named = renderToStaticMarkup(createElement(Capy, { label: "Capybara mascot" }));
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="Capybara mascot"');
    // The re:written wordmark: "re:" in teal, then "written", as visible text.
    const logo = renderToStaticMarkup(createElement(Logo));
    expect(logo).toContain('<span class="text-primary">re:</span>written');
    expect(logo.replace(/<[^>]+>/g, "")).toBe("re:written");
    expect(logo).not.toMatch(/unwritten/i);
  });
});
