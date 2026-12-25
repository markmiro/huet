import { describe, it, expect } from "vitest";
import { contrast, lightness, rgb, toOklab } from "./color";
import { checkTheme, resolveTheme, type Theme } from "./theme";
import { themes } from "./themes";

const hues = ["red", "yellow", "green", "blue", "purple"] as const;
const presets = Object.entries(themes).flatMap(([name, theme]) =>
  [0, 1].map((background) => ({ name: `${name} ${background ? "light" : "dark"}`, theme: theme as Theme, background })));
const spread = (theme: Theme, hueSpread = 16): Theme => ({ ...theme, hueSpread });

/** Red-green color blindness at full severity: Machado, Oliveira and Fernandes 2009, in linear sRGB. */
const blindness = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const seen = (hex: string, matrix: number[][]) => {
  const c = rgb(hex).map(linear);
  return "#" + matrix.map((row) => Math.round(255 * gamma(Math.min(1, Math.max(0, row.reduce((sum, m, i) => sum + m * c[i], 0)))))
    .toString(16).padStart(2, "0")).join("");
};
/** OKLab distance as seen with whichever red-green color blindness has it worse. */
const apart = (a: string, b: string) => Math.min(...Object.values(blindness).map((matrix) => {
  const x = toOklab(seen(a, matrix)), y = toOklab(seen(b, matrix));
  return Math.hypot(...x.map((v, i) => v - y[i]));
}));

describe("hueSpread", () => {
  it("changes nothing at 0", () => {
    for (const { theme, background, name } of presets) {
      const plain = resolveTheme(theme, { background }), zero = resolveTheme(spread(theme, 0), { background });
      expect(zero.tokens(), name).toEqual(plain.tokens());
      for (const hue of hues) expect(zero.step(zero.root, 100, hue).hex, name).toBe(plain.step(plain.root, 100, hue).hex);
    }
  });

  it("sets red and green apart for red-green color blindness wherever the theme has room", () => {
    // Orange Boost and Faded Future's dark mode have too little lightness to spread into
    const narrow = ["Orange Boost light", "Orange Boost dark", "Faded Future dark"];
    for (const { theme, background, name } of presets) {
      if (narrow.includes(name)) continue;
      const t = resolveTheme(spread(theme), { background });
      const { red, green } = t.tokens();
      expect(apart(red, green), `${name} text ${red} ${green}`).toBeGreaterThan(0.08);
      const fills = [t.step(t.root, 100, "red").hex, t.step(t.root, 100, "green").hex] as const;
      expect(apart(...fills), `${name} fills ${fills}`).toBeGreaterThan(0.075);
    }
    // Without it, Base's are close to one color
    const { red, green } = resolveTheme(themes.Base).tokens();
    expect(apart(red, green)).toBeLessThan(0.05);
  });

  it("never makes text read worse, on the page or on a tint", () => {
    for (const { theme, background, name } of presets) {
      const plain = resolveTheme(theme, { background }), t = resolveTheme(spread(theme), { background });
      for (const hue of hues) {
        for (const parent of [t.root, t.step(t.root, 10, hue)])
          expect(contrast(parent.hex, t.tokens(parent.hex)[hue]), `${name} ${hue}`)
            .toBeGreaterThanOrEqual(contrast(parent.hex, plain.tokens(parent.hex)[hue]) - 0.01);
        expect(contrast(t.root.hex, t.step(t.root, 100, hue, "ink").hex), `${name} ${hue}-100`)
          .toBeGreaterThanOrEqual(contrast(t.root.hex, plain.step(plain.root, 100, hue, "ink").hex) - 0.01);
      }
    }
  });

  it("leaves tints alone, so amounts up to 30 look equally strong in every hue", () => {
    for (const preset of presets) {
      // Contrast above 1 scales amounts up, so 30 is then past the shared range
      const { background, name } = preset, theme = { ...preset.theme, contrast: 1 };
      const plain = resolveTheme(theme, { background }), t = resolveTheme(spread(theme), { background });
      for (const hue of hues) for (const amount of [5, 10, 20, 30]) for (const use of ["fill", "ink"] as const)
        expect(t.step(t.root, amount, hue, use).hex, `${name} ${hue}-${amount}`).toBe(plain.step(plain.root, amount, hue, use).hex);
    }
  });

  it("keeps every higher amount at least as far from the background, at any spread", () => {
    for (const { theme, background, name } of presets) for (const amount of [8, 16, 30]) {
      const t = resolveTheme(spread(theme, amount), { background });
      for (const hue of hues) for (const use of ["fill", "ink"] as const) {
        let last = 0;
        for (let step = 0; step <= 100; step += 5) {
          const distance = Math.abs(lightness(t.step(t.root, step, hue, use).hex) - lightness(t.root.hex));
          // Rounding to 8-bit channels can take back a fraction of a step
          expect(distance, `${name} ${use} ${hue}-${step} at ${amount}`).toBeGreaterThan(last - 0.004);
          last = Math.max(last, distance);
        }
      }
    }
  });

  it("moves only text and borders with hueRamp, whose fills are the theme's own colors", () => {
    const theme: Theme = { ...themes.Base, hueRamp: {} };
    for (const background of [0, 1]) {
      const plain = resolveTheme(theme, { background }), t = resolveTheme(spread(theme), { background });
      for (const hue of hues) {
        expect(t.step(t.root, 100, hue).hex).toBe(plain.step(plain.root, 100, hue).hex);
        expect(contrast(t.root.hex, t.tokens()[hue])).toBeGreaterThanOrEqual(contrast(t.root.hex, plain.tokens()[hue]) - 0.01);
      }
      expect(apart(t.tokens().red, t.tokens().green)).toBeGreaterThan(apart(plain.tokens().red, plain.tokens().green));
    }
  });

  it("is validated", () => {
    for (const value of [0, 16, 30]) expect(() => checkTheme(spread(themes.Base, value))).not.toThrow();
    for (const hueSpread of [-1, 31, "16", null, NaN])
      expect(() => checkTheme({ ...themes.Base, hueSpread }), String(hueSpread)).toThrow(/hueSpread must be/);
  });
});
