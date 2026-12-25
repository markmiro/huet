import { describe, expect, it } from "vitest";
import { contrast, textEnd, toOklab } from "./color";
import { themeCss } from "./css";
import { pageTarget } from "./highContrast";
import { resolveTheme, type Theme } from "./theme";
import { themes } from "./themes";

const at = (theme: Theme, amount: number | undefined, background: number) =>
  resolveTheme({ ...theme, contrast: amount }, { background });
const presets = Object.entries(themes) as [string, Theme][];
const positions = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
/** Every preset on every background. */
const pages = presets.flatMap(([name, theme]) => positions.map((background) => ({ label: `${name} ${background}`, theme, background })));

describe("contrast above 1", () => {
  it("leaves contrast 1 alone, for every use and role", () => {
    for (const { label, theme, background } of pages) {
      const [unset, one] = [at(theme, undefined, background), at(theme, 1, background)];
      expect(one.root, label).toEqual(unset.root);
      expect([one.dark, one.light], label).toEqual([theme.neutral[0], theme.neutral[theme.neutral.length - 1]]);
      for (const amount of [5, 20, 60, 100])
        for (const ramp of ["gray", "red"] as const)
          expect(one.step(one.root, amount, ramp, "ink"), label).toEqual(one.step(one.root, amount, ramp, "fill"));
    }
  });

  it("gives black or white text, at Lc 90 or more, on every page", () => {
    for (const { label, theme, background } of pages) {
      const t = at(theme, 2, background);
      const page = t.root.hex;
      expect([t.dark, t.light], label).toEqual(["#000000", "#ffffff"]);
      const { foreground } = t.tokensOn(t.root);
      expect(["#000000", "#ffffff"], label).toContain(foreground);
      expect(t.step(t.root, 100, "gray", "ink").hex, label).toBe(foreground);
      expect(contrast(page, foreground), label).toBeGreaterThanOrEqual(pageTarget - 0.5);
      // and at Lc 70 or more on a card
      const card = t.step(t.root, 10);
      expect(contrast(card.hex, t.tokensOn(card, t.root).foreground), label).toBeGreaterThanOrEqual(70);
    }
  });

  it("moves the page only when black or white text can't reach Lc 90 on it, and no further", () => {
    for (const { label, theme, background } of pages) {
      const own = at(theme, 1, background);
      const text = textEnd(own.root.hex, own.dark, own.light) === own.light ? "#ffffff" : "#000000";
      const page = at(theme, 2, background).root.hex;
      if (contrast(own.root.hex, text) >= pageTarget) expect(page, label).toBe(own.root.hex);
      else expect(Math.abs(contrast(page, text) - pageTarget), label).toBeLessThan(1);
    }
    const pageOf = (theme: Theme, background: number) => at(theme, 2, background).root.hex;
    expect(pageOf(themes["Orange Boost"], 0)).toBe("#474b56");
    expect(pageOf(themes.Radioactive, 1)).toBe("#c1ff00");
    // A mid-tone orange can't: it turns pale, and stays orange
    const orange = toOklab(pageOf(themes["Orange Boost"], 1)), own = toOklab("#ff7c49");
    expect(orange[0]).toBeGreaterThan(own[0]);
    expect(Math.abs(Math.atan2(orange[2], orange[1]) - Math.atan2(own[2], own[1]))).toBeLessThan(0.2);
    expect(Math.hypot(orange[1], orange[2])).toBeGreaterThan(0.03);
  });

  it("gives white text to dark surfaces on a light page, and black to light ones on a dark page", () => {
    for (const { label, theme, background } of pages.filter((x) => x.background === 0 || x.background === 1)) {
      const t = at(theme, 2, background);
      const inverted = t.step(t.root, 100);
      expect(contrast(inverted.hex, t.step(inverted, 100, "gray", "ink").hex), label).toBeGreaterThan(100);
    }
  });

  it("strengthens quieter text and lines, and keeps their order", () => {
    for (const { label, theme, background } of pages) {
      const [one, two] = [at(theme, 1, background), at(theme, 2, background)];
      const lc = (t: typeof one, amount: number, ramp: "gray" | "red" = "gray") =>
        contrast(t.root.hex, t.step(t.root, amount, ramp, "ink").hex);
      for (const amount of [10, 20, 40, 60, 80]) expect(lc(two, amount), `${label} ${amount}`).toBeGreaterThan(lc(one, amount));
      // Still quieter than text, unlike the old doubling, which ran together from 50 up
      expect(lc(two, 60), label).toBeLessThan(lc(two, 80));
      expect(lc(two, 80), label).toBeLessThan(lc(two, 100));
      expect(lc(two, 60), label).toBeGreaterThan(60);
      // No line is fainter than a border is at contrast 1
      for (const amount of [5, 10, 20]) expect(lc(two, amount), `${label} ${amount}`).toBeGreaterThan(29);
      expect(two.step(two.root, 0, "gray", "ink").hex, label).toBe(two.root.hex);

      const roles = two.tokensOn(two.root);
      const role = (key: "muted" | "disabled" | "border" | "disabledBorder") => contrast(roles.background, roles[key]);
      expect(role("muted"), label).toBeGreaterThan(73);
      expect(role("border"), label).toBeGreaterThan(43);
      expect(role("muted"), label).toBeGreaterThan(role("disabled"));
      expect(role("disabled"), label).toBeGreaterThan(role("border"));
      expect(role("border"), label).toBeGreaterThan(role("disabledBorder"));
    }
  });

  it("keeps fills at their amount, so text on a card doesn't lose contrast", () => {
    // Base already runs from black to white, so its fills don't change at all
    for (const background of [0, 1]) {
      const [one, two] = [at(themes.Base, 1, background), at(themes.Base, 2, background)];
      for (const amount of [5, 10, 30, 60, 100]) {
        expect(two.step(two.root, amount).hex).toBe(one.step(one.root, amount).hex);
        expect(two.step(two.root, amount, "blue").hex).toBe(one.step(one.root, amount, "blue").hex);
      }
    }
  });

  it("makes hue text readable and keeps its hue", () => {
    for (const { label, theme, background } of pages.filter((x) => x.background === 0 || x.background === 1)) {
      const t = at(theme, 2, background);
      const roles = t.tokensOn(t.root);
      for (const hue of ["red", "yellow", "green", "blue", "purple"] as const) {
        expect(contrast(t.root.hex, roles[hue]), `${label} ${hue}`).toBeGreaterThan(58);
        expect(contrast(t.root.hex, t.step(t.root, 100, hue, "ink").hex), `${label} ${hue}`).toBeGreaterThan(55);
        const [, a, b] = toOklab(roles[hue]);
        expect(Math.hypot(a, b), `${label} ${hue}`).toBeGreaterThan(0.04);
      }
    }
  });

  it("gets there evenly from 1 to 2, without text changing sides", () => {
    for (const { label, theme, background } of pages) {
      const own = at(theme, 1, background);
      const lightText = textEnd(own.root.hex, own.dark, own.light) === own.light;
      let last = 0;
      for (let i = 0; i <= 20; i++) {
        const t = at(theme, 1 + i / 20, background);
        expect(textEnd(t.root.hex, t.dark, t.light) === t.light, `${label} ${i}`).toBe(lightText);
        const lc = contrast(t.root.hex, t.tokensOn(t.root).foreground);
        expect(lc, `${label} ${i}`).toBeGreaterThan(last - 1.5);
        if (i) expect(lc - last, `${label} ${i}`).toBeLessThan(10);
        last = lc;
      }
      // Just above 1 looks like 1
      const near = at(theme, 1.001, background);
      const shift = (a: string, b: string) => Math.hypot(...toOklab(a).map((v, i) => v - toOklab(b)[i]));
      expect(shift(near.root.hex, own.root.hex), label).toBeLessThan(0.01);
      expect(shift(near.step(near.root, 60).hex, own.step(own.root, 60).hex), label).toBeLessThan(0.02);
    }
  });

  it("works in a prefers-contrast rule", () => {
    const css = (contrast: number) => themeCss({ ...themes["Orange Boost"], contrast }, { background: 0 });
    expect(css(2)).toContain("--huet-background: #474b56;");
    expect(css(2)).toContain("--huet-foreground: #ffffff;");
    expect(css(1)).toContain("--huet-foreground: #ff7c49;");
  });
});
