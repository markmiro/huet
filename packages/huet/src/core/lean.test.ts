import { describe, expect, it } from "vitest";
import { contrast, toOklab } from "./color";
import { leanStyles } from "./lean";
import { hues, resolveTheme, type Theme } from "./theme";
import { themes } from "./themes";

const names = ["Paperback", "Sunset", "Terminal", "Royal Purple", "Orange Boost"] as const;
const defaultsOn = (name: keyof typeof themes, lean?: Theme["lean"]): Theme => {
  const { colors, ...rest }: Theme = themes[name];
  return { ...rest, ...(lean && { lean }) };
};
/** Every hue's role color, then its full-strength and soft steps. */
const colorsOf = (theme: Theme, background: number) => {
  const { root, step, tokens } = resolveTheme(theme, { background });
  return hues.map((hue) => ({ role: tokens()[hue], full: step(root, 100, hue).hex, soft: step(root, 10, hue).hex }));
};
const hueOf = (color: string) => {
  const [, a, b] = toOklab(color);
  return (Math.atan2(b, a) * 180) / Math.PI;
};
const turn = (from: string, to: string) => ((hueOf(to) - hueOf(from) + 540) % 360) - 180;
const chromaOf = (color: string) => Math.hypot(toOklab(color)[1], toOklab(color)[2]);

describe("lean", () => {
  it("changes nothing on a gray ramp", () => {
    for (const style of leanStyles)
      for (const background of [0, 1])
        expect(colorsOf(defaultsOn("Base", { style, amount: 1 }), background)).toEqual(colorsOf(defaultsOn("Base"), background));
  });

  it("keeps the Lc of hue text and fills", () => {
    for (const name of names)
      for (const background of [0, 1]) {
        const page = resolveTheme(defaultsOn(name), { background }).background;
        const before = colorsOf(defaultsOn(name), background);
        for (const style of leanStyles)
          colorsOf(defaultsOn(name, { style }), background).forEach(({ role, full }, i) => {
            expect(Math.abs(contrast(page, role) - contrast(page, before[i].role))).toBeLessThan(2.5);
            expect(Math.abs(contrast(page, full) - contrast(page, before[i].full))).toBeLessThan(2.5);
          });
      }
  });

  it("keeps a hue's color at full strength, where it otherwise blends into the ramp's ends", () => {
    const blue = resolveTheme(defaultsOn("Orange Boost")).colors.blue;
    expect(Math.abs(turn(blue, colorsOf(defaultsOn("Orange Boost"), 0)[3].full))).toBeGreaterThan(60);
    expect(Math.abs(turn(blue, colorsOf(defaultsOn("Orange Boost", { style: "keep" }), 0)[3].full))).toBeLessThan(2);
  });

  it("relate leaves red alone, quiets the opposite hue and turns only yellow", () => {
    const from = resolveTheme(defaultsOn("Orange Boost")).colors;
    const to = resolveTheme(defaultsOn("Orange Boost", { style: "relate" })).colors;
    expect(to.red).toBe(from.red);
    expect(chromaOf(to.blue)).toBeLessThan(chromaOf(from.blue) * 0.9);
    for (const hue of ["green", "blue", "purple"] as const) expect(Math.abs(turn(from[hue], to[hue]))).toBeLessThan(1);
    expect(turn(from.yellow, to.yellow)).toBeLessThan(-10);
  });

  it("rejects unknown styles and amounts", () => {
    expect(() => resolveTheme(defaultsOn("Base", { style: "sideways" as never }))).toThrow(/lean must be/);
    expect(() => resolveTheme(defaultsOn("Base", { style: "add", amount: 2 }))).toThrow(/lean must be/);
  });
});
