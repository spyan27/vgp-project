import { describe, expect, it } from "vitest";
import { getContent } from "@/lib/content/load";
import { blend, compose, SPRITE_H, SPRITE_W, toPaths, type Part } from "@/lib/sprites/compose";
import { CAST } from "@/lib/sprites/cast";
import { drawLook, HAT_COLORS, HELD_COLORS, paletteFor, partsFor, SKIN_TONES, type Look } from "@/lib/sprites/look";
import * as P from "@/lib/sprites/parts";
import { BACKDROPS, drawDesk, drawScene, drawTable, SCENE_H, SCENE_W } from "@/lib/sprites/scenes";
import { CATALOG } from "@/lib/store/catalog";
import { teaser } from "@/components/sprites/Cutscene";

const KNOWN = new Set([..."._KEWOGLVSHCMBTQJAPFRXYZ"].concat([..."shtqjapfrxyzcg"]));

function allParts(): [string, Part][] {
  const out: [string, Part][] = [["HEAD", P.HEAD], ["PANTS", P.PANTS], ["SHORTS", P.SHORTS], ["SKIRT", P.SKIRT], ["SHOES", P.SHOES], ["STEP_LEGS", P.STEP_LEGS], ["HAPPY_EYES", P.HAPPY_EYES]];
  for (const group of [P.MOUTH, P.TOPS, P.OVERLAYS, P.FACIAL_HAIR, P.GLASSES, P.HATS, P.HELD] as Record<string, Part>[]) for (const [k, v] of Object.entries(group)) out.push([k, v]);
  for (const [k, v] of Object.entries(P.HAIR)) (v as readonly Part[]).forEach((p, i) => out.push([`hair.${k}.${i}`, p]));
  return out;
}

const isColor = (c: string) => /^#[0-9a-f]{6}$/i.test(c) || /^rgba\(/.test(c);

describe("hand-drawn sprites", () => {
  it("every part is a rectangle of known pixel characters that fits the canvas", () => {
    for (const [name, p] of allParts()) {
      const w = p.rows[0]?.length ?? 0;
      for (const r of p.rows) expect(r.length, `${name}: ragged row "${r}"`).toBe(w);
      for (const ch of p.rows.join("")) expect(KNOWN.has(ch), `${name}: unknown pixel "${ch}"`).toBe(true);
      expect(p.x, name).toBeGreaterThanOrEqual(0);
      expect(p.x + w, name).toBeLessThanOrEqual(SPRITE_W);
      expect(p.y, name).toBeGreaterThanOrEqual(-4);
      expect(p.y + p.rows.length + 4, name).toBeLessThanOrEqual(SPRITE_H);
    }
  });

  it("every person in slots.json has a hand-drawn cast sprite (scenarios always show the right face)", () => {
    const names = Object.values(getContent().slots.people).flat().map((p) => p.name);
    for (const n of names) expect(CAST[n], `no sprite for ${n}`).toBeDefined();
    // And the baseline/assessment senders too.
    for (const i of [...getContent().baseline, ...getContent().assessment]) if (i.sender.name !== "You") expect(CAST[i.sender.name], i.sender.name).toBeDefined();
  });

  it("cast members are distinct from each other", () => {
    const keys = Object.values(CAST).map((c) => JSON.stringify(drawLook(c.look)));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every catalog avatar, in every skin tone, with every add-on, draws to valid colors", () => {
    const looks: Look[] = [];
    for (const item of CATALOG) if (item.kind === "avatar") for (let s = 0; s < SKIN_TONES.length; s++) looks.push({ ...item.look, skin: s as Look["skin"] });
    const base = looks[0];
    for (const item of CATALOG) {
      if (item.kind === "hat") looks.push({ ...base, hat: item.hat });
      if (item.kind === "glasses") looks.push({ ...base, glasses: item.glasses });
      if (item.kind === "held") looks.push({ ...base, held: item.held });
    }
    for (const l of looks) {
      const px = drawLook(l);
      expect(px.length).toBe(SPRITE_H);
      expect(px[0].length).toBe(SPRITE_W);
      for (const row of px) for (const c of row) if (c) expect(isColor(c), c).toBe(true);
      for (const pose of [{ legs: "step" as const }, { happy: true, mouth: "grin" as const }]) expect(drawLook(l, pose).flat().filter(Boolean).length).toBeGreaterThan(200);
    }
  });

  it("every pixel character resolves to a color for every look", () => {
    for (const c of Object.values(CAST)) {
      const pal = paletteFor(c.look);
      for (const part of partsFor(c.look))
        for (const ch of new Set(part.rows.join("")))
          if (ch !== "." && ch !== "_") expect(compose([{ ...part, rows: [ch], x: 0, y: 0 }], { ...pal, ...(part.palette ?? {}) }).flat().some(Boolean), `"${ch}"`).toBe(true);
    }
    for (const pal of [...Object.values(HAT_COLORS), ...Object.values(HELD_COLORS)]) for (const c of Object.values(pal)) expect(isColor(c), c).toBe(true);
  });

  it("hats never sit on a hijab, turban or space helmet", () => {
    const hijab = { ...CAST["Raj Mehta"].look, hat: "beanie" as const };
    expect(partsFor(hijab).some((p) => p.rows === P.HATS.beanie.rows)).toBe(false);
  });

  it("translucent pixels blend into what's below (helmet visor shows the face)", () => {
    expect(blend("rgba(255,255,255,0.5)", "#000000")).toBe("#808080");
    expect(blend("#123456", "#000000")).toBe("#123456");
  });

  it("scenes are full 128×72 pixel canvases with no holes, and deterministic", () => {
    for (const id of [...BACKDROPS, "meeting" as const]) {
      const g = drawScene(id);
      expect(g.length).toBe(SCENE_H);
      expect(g.every((r) => r.length === SCENE_W && r.every((c) => c && isColor(c)))).toBe(true);
    }
    expect(drawDesk().flat().some(Boolean)).toBe(true);
    expect(drawTable().flat().some(Boolean)).toBe(true);
    expect(JSON.stringify(drawScene("home"))).toBe(JSON.stringify(drawScene("home")));
  });

  it("SVG paths merge pixel runs into one path per color", () => {
    const paths = toPaths(drawLook(CAST["Leo Grant"].look));
    expect(new Set(paths.map((p) => p.fill)).size).toBe(paths.length);
    expect(paths.length).toBeLessThan(40);
  });

  it("the cutscene line is the scenario's own first sentence, never new text", () => {
    expect(teaser("Need a one-page summary of the Q3 forecast for a board prep call at 3. Can you take it?")).toBe("Need a one-page summary of the Q3 forecast for a board prep call at 3.");
    expect(teaser("“The vendor review came in 40% over target last quarter, so let’s plan around that.”")).toBe("The vendor review came in 40% over target last quarter, so let’s plan around that.");
    expect(teaser("x".repeat(200)).length).toBeLessThanOrEqual(94);
  });
});
