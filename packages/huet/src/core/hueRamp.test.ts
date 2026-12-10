import { describe, it, expect } from "vitest";
import { contrast, toOklab } from "./color";
import { hueRamp } from "./hueRamp";
import { checkTheme, resolveTheme, type Theme } from "./theme";
import { themes } from "./themes";

const hues = ["red", "yellow", "green", "blue", "purple"] as const;
const lightnessOf = (hex: string) => toOklab(hex)[0];
const chromaOf = (hex: string) => Math.hypot(toOklab(hex)[1], toOklab(hex)[2]);
const hueOf = (hex: string) => (Math.atan2(toOklab(hex)[2], toOklab(hex)[1]) * 180) / Math.PI;
const hueGap = (a: string, b: string) => Math.abs(((hueOf(a) - hueOf(b) + 540) % 360) - 180);
const punchy = (theme: Theme, hueRamp: Theme["hueRamp"] = {}): Theme => ({ ...theme, hueRamp });

describe("a ramp through a color", () => {
  it("shows the color itself as a fill wherever it needn't stand off", () => {
    for (const color of ["#ffd60a", "#ff5a1f", "#2563eb", "#00c853"])
      for (const background of ["#ffffff", "#000000", "#777777"])
        expect(hueRamp(color).fill(background, 0)).toBe(color);
  });

  it("moves a fill only until it stands off its background, keeping its hue", () => {
    const yellow = "#ffd60a", page = "#ffe173";
    const ramp = hueRamp(yellow);
    expect(contrast(page, yellow)).toBeLessThan(10);
    for (const standOff of [15, 30, 45]) {
      const fill = ramp.fill(page, standOff);
      expect(contrast(page, fill)).toBeGreaterThanOrEqual(standOff);
      // One step back along the ramp falls short, so it moved no further than it had to
      expect(contrast(page, fill)).toBeLessThan(standOff + 3);
      expect(hueGap(fill, yellow)).toBeLessThan(4);
    }
    // A stronger stand-off moves it further from the page
    expect(lightnessOf(ramp.fill(page, 45))).toBeLessThan(lightnessOf(ramp.fill(page, 15)));
  });

  it("keeps the color's share of the gamut as it moves, not a fixed chroma", () => {
    // Yellow fits far less chroma when dark. A fixed chroma would clip there; a share doesn't.
    const ramp = hueRamp("#ffd60a");
    const dark = ramp.ink("#ffffff", 75, "#ffd60a", false);
    expect(lightnessOf(dark)).toBeLessThan(0.65);
    expect(chromaOf(dark)).toBeGreaterThan(0.1);
    expect(chromaOf(dark)).toBeLessThan(chromaOf("#ffd60a"));
    expect(hueGap(dark, "#ffd60a")).toBeLessThan(6);
  });

  it("starts text from the fill, so it's the fill itself where that already reads", () => {
    const yellow = "#ffd60a", ramp = hueRamp(yellow);
    // On black, yellow already passes Lc 60
    expect(ramp.ink("#000000", 60, yellow, true)).toBe(yellow);
    // A higher target moves it on from the fill, toward the light end
    const stronger = ramp.ink("#000000", 90, yellow, true);
    expect(contrast("#000000", stronger)).toBeGreaterThanOrEqual(90);
    expect(lightnessOf(stronger)).toBeGreaterThan(lightnessOf(yellow));
  });

  it("never puts a border or text between the fill and the background", () => {
    // The fill is lighter than the page; text can't be darker than the fill
    const red = "#ff1f1f", page = "#3d3531", ramp = hueRamp(red);
    const fill = ramp.fill(page, 45);
    for (const target of [30, 45, 60, 75])
      expect(lightnessOf(ramp.ink(page, target, fill, true))).toBeGreaterThanOrEqual(lightnessOf(fill) - 1e-6);
    // The fill already reaches a border's contrast, so the border is the fill
    expect(ramp.ink(page, 30, fill, true)).toBe(fill);
  });

  it("stays between the lightness it's given", () => {
    const [lo, hi] = [0.4, 0.8];
    const ramp = hueRamp("#2563eb", lo, hi);
    for (const background of ["#000000", "#ffffff", "#69707f"])
      for (const color of [ramp.fill(background, 45), ramp.ink(background, 90, ramp.fill(background, 45), background === "#000000")]) {
        expect(lightnessOf(color)).toBeGreaterThan(lo - 0.01);
        expect(lightnessOf(color)).toBeLessThan(hi + 0.01);
      }
  });
});

describe("themes with hueRamp", () => {
  it("leave themes without it unchanged", () => {
    const plain = resolveTheme(themes.Sunset, { background: 0 });
    const again = resolveTheme({ ...themes.Sunset }, { background: 0 });
    for (const hue of hues) {
      expect(plain.step(plain.root, 100, hue).hex).toBe(again.step(again.root, 100, hue).hex);
      expect(plain.tokens()[hue]).toBe(again.tokens()[hue]);
    }
  });

  it("show each hue's own color at full strength on every preset", () => {
    for (const [name, theme] of Object.entries(themes))
      for (const background of [0, 1]) {
        const t = resolveTheme(punchy(theme), { background });
        for (const hue of hues) {
          const anchor = theme.colors[hue], fill = t.step(t.root, 100, hue).hex;
          // Steps are stored through CIELAB, which can move a channel by one
          const gap = Math.hypot(...toOklab(fill).map((v, i) => v - toOklab(anchor)[i]));
          expect(gap, `${name} ${background} ${hue}: ${fill} for ${anchor}`).toBeLessThan(0.01);
          expect(t.surface(t.root.hex, hue)).toBe(anchor);
        }
      }
  });

  it("read hue text at the theme's text contrast, starting from the fill", () => {
    for (const textContrast of [45, 60, 75]) {
      const t = resolveTheme(punchy(themes.Base, { textContrast }), { background: 1 });
      for (const hue of hues) {
        const text = t.tokens()[hue];
        expect(contrast("#ffffff", text), `${hue} at ${textContrast}`).toBeGreaterThanOrEqual(
          Math.min(textContrast, contrast("#ffffff", themes.Base.colors[hue])) - 0.5,
        );
        // The class and the role color agree
        expect(t.step(t.root, 100, hue, "ink").hex).toBe(t.step(t.surfaceOf(text), 0).hex);
      }
    }
  });

  it("tell fills from text only in explicit classes' full strength, not their direction", () => {
    const t = resolveTheme(punchy(themes.Base, { textContrast: 75 }), { background: 1 });
    // Amounts still run from the parent to full strength
    const steps = [0, 20, 60, 100].map((amount) => lightnessOf(t.step(t.root, amount, "red", "ink").hex));
    expect(steps[0]).toBeCloseTo(1, 2);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1]);
    // Red text at Lc 75 on white is darker than the red fill
    expect(steps[3]).toBeLessThan(lightnessOf(t.step(t.root, 100, "red").hex));
  });

  it("keep hues inside the neutral ramp only when asked", () => {
    // Radioactive's ramp runs from a mid gray to lime, so its dark end is light
    const theme = { ...themes.Radioactive, colors: { ...themes.Radioactive.colors, blue: "#1e3a8a" } };
    const darkEnd = lightnessOf(theme.neutral[0]);
    expect(lightnessOf("#1e3a8a")).toBeLessThan(darkEnd);
    const free = resolveTheme(punchy(theme), { background: 0 });
    expect(free.surface(free.root.hex, "blue")).toBe("#1e3a8a");
    const kept = resolveTheme(punchy(theme, { withinNeutral: true }), { background: 0 });
    const fill = kept.surface(kept.root.hex, "blue");
    expect(lightnessOf(fill)).toBeGreaterThan(darkEnd - 0.01);
    expect(hueGap(fill, "#1e3a8a")).toBeLessThan(8);
  });

  it("validate the settings", () => {
    expect(() => checkTheme(punchy(themes.Base, {}))).not.toThrow();
    expect(() => checkTheme(punchy(themes.Base, { standOff: 30, textContrast: 75, withinNeutral: true }))).not.toThrow();
    for (const bad of [{ standOff: 46 }, { standOff: -1 }, { textContrast: 20 }, { withinNeutral: 1 }, { vivid: true }, null, 3])
      expect(() => checkTheme({ ...themes.Base, hueRamp: bad }), JSON.stringify(bad)).toThrow(/hueRamp must be/);
  });
});
