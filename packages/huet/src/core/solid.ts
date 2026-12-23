/*
  Opacity modifiers, solved. Huet classes take no opacity (`huet-bg-20/50`): a
  see-through color loses the contrast Huet chose for it. This finds the solid
  amount that looks most alike. It needs the color solver, so it lives apart
  from classes.ts, which only reads class names: `huet/tailwind-merge` and
  anything else that just parses classes stays small.
*/
import { amounts, classErrors, opacityOf, parseClassToken, parseColorClass, rampNames, type Amount, type RampName } from "./classes";
import { oklabFromRgb, rgb, type Triple } from "./color";
import { resolveTheme, type ResolvedTheme, type Theme } from "./theme";
import { base } from "./themes";
export interface SolidOptions {
  /** The theme to match colors in. Defaults to the Base preset (black to white). */
  theme?: Theme;
  /**
   * Page backgrounds to match on, as `background` in `mountTheme`: 0 is the dark
   * end of the ramp and 1 the light end. Defaults to both, `[1, 0]`, giving the
   * amount that matches best in light and dark mode together.
   */
  backgrounds?: readonly number[];
}
const resolved = new WeakMap<Theme, Map<number, ResolvedTheme>>();
function resolvedOn(theme: Theme, background: number) {
  let byBackground = resolved.get(theme);
  if (!byBackground) resolved.set(theme, byBackground = new Map());
  let result = byBackground.get(background);
  if (!result) byBackground.set(background, result = resolveTheme(theme, { background }));
  return result;
}
/** A color at `alpha` over `background`, composited in gamma-encoded sRGB like a browser. */
const over = (color: string, background: string, alpha: number): Triple => {
  const top = rgb(color), bottom = rgb(background);
  return [0, 1, 2].map((i) => top[i] * alpha + bottom[i] * (1 - alpha)) as unknown as Triple;
};
const distance = (a: Triple, b: Triple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** `solidAmount` without the argument checks. */
function closest(amount: number, opacity: number, ramp?: RampName, { theme = base, backgrounds = [1, 0] }: SolidOptions = {}): Amount {
  const pages = backgrounds.map((background) => {
    const t = resolvedOn(theme, background);
    return { t, target: over(t.step(t.root, amount, ramp).hex, t.root.hex, opacity / 100) };
  });
  const candidateRamp = ramp === "white" ? undefined : ramp;
  let best: Amount = amounts[0], bestError = Infinity;
  for (const candidate of amounts) {
    let error = 0;
    for (const { t, target } of pages)
      error += distance(oklabFromRgb(...rgb(t.step(t.root, candidate, candidateRamp).hex)), oklabFromRgb(...target));
    // Ties keep the lower amount.
    if (error < bestError - 1e-9) [best, bestError] = [candidate, error];
  }
  return best;
}
/**
 * The amount whose solid color looks most like `amount` at `opacity` percent
 * (0–100, as in `huet-bg-20/50`) on the page background. Huet classes don't take
 * opacity, so this is what to write instead: `solidAmount(20, 50)` is 10.
 * Colors are compared in OKLab after compositing, as the browser would.
 * The `white` ramp has one color per background, so its match is a neutral
 * amount: write it without a ramp.
 */
export function solidAmount(amount: number, opacity: number, ramp?: RampName, options: SolidOptions = {}): Amount {
  if (!amounts.includes(amount as Amount))
    throw new RangeError(`solidAmount: amount must be one of ${amounts.join(", ")}, got ${amount}`);
  if (!(typeof opacity === "number" && opacity >= 0 && opacity <= 100))
    throw new RangeError(`solidAmount: opacity is a percentage from 0 to 100, as in huet-bg-20/50, got ${opacity}`);
  if (ramp !== undefined && !rampNames.includes(ramp))
    throw new RangeError(`solidAmount: ramp must be one of ${rampNames.join(", ")} or undefined, got ${JSON.stringify(ramp)}`);
  if (options.backgrounds && !options.backgrounds.length)
    throw new RangeError("solidAmount: backgrounds needs at least one background, such as [1, 0]");
  return closest(amount, opacity, ramp, options);
}
/** `solidClass` without the error: undefined unless `name` is a Huet color class with a numeric opacity. */
function solve(name: string, options?: SolidOptions): string | undefined {
  const { variants, base, important } = parseClassToken(name);
  const match = /^(.+)\/([^/]+)$/.exec(base);
  const spec = match && parseColorClass(match[1]);
  const opacity = match ? opacityOf(match[2]) : undefined;
  // On the page itself a lift has nowhere to go, so there's no amount to match it against.
  if (!spec || spec.ramp === "lift" || opacity === undefined) return;
  if (options?.backgrounds && !options.backgrounds.length)
    throw new RangeError("solidClass: backgrounds needs at least one background, such as [1, 0]");
  const amount = closest(spec.amount, opacity, spec.ramp, options);
  const ramp = spec.ramp && spec.ramp !== "white" ? spec.ramp + "-" : "";
  const property = (spec.ownBackground ? "bg/" : "") + spec.property;
  return `${variants}huet-${property}-${ramp}${amount}${important ? "!" : ""}`;
}
/**
 * The solid Huet class to write instead of a translucent one, keeping its
 * variants: `solidClass("hover:huet-bg-20/50")` is `"hover:huet-bg-10"`.
 * For a codemod, map the Tailwind color to a Huet class first, then pass it
 * with the original opacity: `bg-muted/50` → `huet-bg-20/50` → `huet-bg-10`.
 * Throws unless `name` is a Huet color class with a numeric opacity modifier.
 */
export function solidClass(name: string, options?: SolidOptions): string {
  const result = solve(name, options);
  if (result === undefined)
    throw new TypeError(`solidClass: expected a Huet color class with a numeric opacity modifier, such as "hover:huet-bg-20/50" or "huet-ring-red-60/[.4]", got ${JSON.stringify(name)}`);
  return result;
}
/** Check a literal class list; unrelated layout classes are allowed. */
export function validateClasses(value: string): string[] {
  return classErrors(value, solve);
}
