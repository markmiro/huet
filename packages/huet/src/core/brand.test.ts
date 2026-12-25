import { describe, expect, it } from "vitest";
import { colorGaps, signalGap, withBrand } from "./brand";
import { contrast, toOklab } from "./color";
import { themeCss } from "./css";
import { validateClasses } from "./solid";
import { resolveTheme, type Theme } from "./theme";
import { themes } from "./themes";

const brands = { red: "#e5252a", green: "#1db954", yellow: "#ffd60a", orange: "#ff5a1f" };
const punchy = (theme: Theme): Theme => ({ ...theme, hueRamp: {} });
const fillOf = (theme: Theme, ramp: "brand" | "red" | "yellow" | "green" | "blue", background = 1) => {
  const t = resolveTheme(theme, { background });
  return t.step(t.root, 100, ramp).hex;
};

describe("the brand color", () => {
  it("is exact as a full-strength fill, with or without hueRamp", () => {
    for (const brand of Object.values(brands))
      for (const theme of [themes.Base, themes.Paperback, punchy(themes.Terminal)] as Theme[])
        for (const background of [0, 1])
          expect(fillOf({ ...theme, colors: { ...theme.colors, brand } }, "brand", background)).toBe(brand);
  });

  it("reads at Lc 60 as text", () => {
    for (const brand of Object.values(brands))
      for (const background of [0, 1]) {
        const t = resolveTheme({ ...themes.Base, colors: { brand } }, { background });
        expect(contrast(t.background, t.tokens().brand)).toBeGreaterThanOrEqual(60);
        expect(contrast(t.background, t.step(t.root, 100, "brand", "ink").hex)).toBeGreaterThanOrEqual(59.5);
      }
  });

  it("is blue in a theme that doesn't set one, and leaves every other color alone", () => {
    for (const theme of Object.values(themes) as Theme[]) {
      expect(fillOf(theme, "brand")).toBe(fillOf(theme, "blue"));
      const t = resolveTheme(theme), branded = resolveTheme({ ...theme, colors: { ...theme.colors, brand: brands.red } });
      expect(t.surface(t.background, "brand")).toBe(t.surface(t.background, "blue"));
      expect({ ...branded.tokens(), brand: "" }).toEqual({ ...t.tokens(), brand: "" });
    }
  });

  it("has its own classes and variable", () => {
    expect(validateClasses("huet-bg-brand-100 huet-bg/text-brand-60 hover:huet-bg-brand-90")).toEqual([]);
    expect(validateClasses("huet-surface-brand huet-text-brand")).toEqual([]);
    expect(themeCss({ ...themes.Base, colors: { brand: brands.red } })).toContain("--huet-brand: #e5252a;");
  });
});

describe("withBrand", () => {
  it("keeps every signal it moves clear of the brand, with color blindness too", () => {
    for (const name of ["Base", "Paperback", "Terminal"] as const)
      for (const brand of Object.values(brands)) {
        const before = punchy(themes[name]), after = withBrand(before, brand);
        expect(after.colors!.brand).toBe(brand);
        for (const hue of ["red", "yellow", "green"] as const)
          for (const background of [0, 1]) {
            const gaps = colorGaps(fillOf(after, "brand", background), fillOf(after, hue, background));
            expect(gaps[0]).toBeGreaterThanOrEqual(signalGap - 0.001);
            if (after.colors![hue] !== before.colors![hue]) expect(Math.min(...gaps)).toBeGreaterThanOrEqual(signalGap - 0.004);
          }
      }
  });

  it("darkens a red beside a red brand, rather than turning it pink", () => {
    const { red } = withBrand(punchy(themes.Base), brands.red).colors!;
    const [L, a, b] = toOklab(red!), [ownL, ownA, ownB] = toOklab(themes.Base.colors.red);
    expect(L).toBeLessThan(ownL - 0.05);
    expect(Math.abs(Math.atan2(b, a) - Math.atan2(ownB, ownA))).toBeLessThan(0.05);
  });

  it("only turns the hue without hueRamp, where the solver sets the lightness", () => {
    const { red } = withBrand(themes.Base, brands.red).colors!;
    expect(red).not.toBe(themes.Base.colors.red);
    expect(toOklab(red!)[0]).toBeCloseTo(toOklab(themes.Base.colors.red)[0], 2);
  });

  it("leaves signals that are already clear, and the theme it's given, alone", () => {
    const theme = punchy(themes.Base), json = JSON.stringify(theme);
    for (const brand of [brands.yellow, brands.green, brands.orange, "#2563eb"])
      expect(withBrand(theme, brand)).toEqual({ ...theme, colors: { ...theme.colors, brand } });
    withBrand(theme, brands.red);
    expect(JSON.stringify(theme)).toBe(json);
  });

  it("rejects a brand that isn't a color", () => {
    expect(() => withBrand(themes.Base, "reddish")).toThrow(/colors\.brand is "reddish"/);
  });
});
