import { colorNames, type ColorName } from "./theme";
export const steps = [0, 5, 10, 25, 50, 75, 100] as const;
export type Surface = (typeof steps)[number] | ColorName;
type LegacyClass =
  | `huet-surface-${Surface}`
  | "huet-text"
  | "huet-muted"
  | "huet-border"
  | "huet-focus"
  | `huet-text-${ColorName}`;
const legacyClasses: readonly LegacyClass[] = Object.freeze([
  ...steps.map((x) => `huet-surface-${x}` as const),
  ...colorNames.map((x) => `huet-surface-${x}` as const),
  "huet-text",
  "huet-muted",
  "huet-border",
  "huet-focus",
  ...colorNames.map((x) => `huet-text-${x}` as const),
]);
/** The amounts classes take: Tailwind's 11 shades on Huet's 0–100 scale, plus both ends. */
export const amounts = [0, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100] as const;
export type Amount = (typeof amounts)[number];
export const rampNames = ["gray", "red", "yellow", "green", "blue", "purple", "brand", "white"] as const;
export type RampName = (typeof rampNames)[number];
/**
 * What a class colors. `ring` sets Tailwind's `--tw-ring-color` and leaves the
 * width to `ring-N`. `fill` and `stroke` are for SVG.
 */
export const colorProperties = ["bg", "text", "border", "outline", "ring", "fill", "stroke"] as const;
export type ColorProperty = (typeof colorProperties)[number];
type ReferenceProperty = ColorProperty | `bg/${Exclude<ColorProperty, "bg">}`;
const referenceProperties: readonly ReferenceProperty[] = [
  ...colorProperties, ...colorProperties.filter((x) => x !== "bg").map((x) => `bg/${x}` as const)];
export type RelativeClass = `huet-${ReferenceProperty}-${Amount | `${RampName}-${Amount}`}` | `huet-bg-lift-${Amount}`;
/** Opacities `huet-scrim/N` takes. `huet-scrim` alone is 50. */
export const scrimOpacities = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100] as const;
/** An overlay such as a dialog's backdrop: the theme's darkest color, see-through, not tracked as a background. */
export type ScrimClass = "huet-scrim" | `huet-scrim/${(typeof scrimOpacities)[number]}`;
/** Explicit-amount classes also take Tailwind variants: `hover:huet-bg-20`, `md:focus:huet-text-80`. */
export type HuetClass = LegacyClass | ScrimClass | RelativeClass | `${string}:${RelativeClass}`;
export interface ColorClass {
  property: ColorProperty;
  ownBackground: boolean;
  amount: number;
  /** `lift` is for backgrounds only: a card the other way from `huet-bg-N`. */
  ramp?: RampName | "lift";
}
export function parseColorClass(value: string): ColorClass | undefined {
  // Literals, not RegExp built from colorProperties: bundlers can't drop a constructed one from code that never parses classes.
  const match = /^huet-(bg\/)?(bg|text|border|outline|ring|fill|stroke)-(?:(gray|red|yellow|green|blue|purple|brand|white|lift)-)?(0|[1-9]\d?|100)$/.exec(value);
  if (!match || (match[1] && match[2] === "bg") || (match[3] === "lift" && match[2] !== "bg") || !amounts.includes(Number(match[4]) as Amount)) return;
  return { property: match[2] as ColorProperty, ownBackground: !!match[1],
    ramp: match[3] as ColorClass["ramp"], amount: Number(match[4]) };
}
/**
 * The number a background class's Tailwind utility writes to `--huet-state`.
 * scripts/tailwind-utilities.mjs uses the same formula.
 */
export function stateKey({ ramp, amount }: ColorClass): number {
  const index = ramp === "lift" ? rampNames.length + 1 : ramp ? rampNames.indexOf(ramp) + 1 : 0;
  return index * 101 + amount;
}
/** The custom property mountTheme writes for a class other than a background. */
export function classVariable(base: string): string {
  return "--" + base.replace("/", "-");
}
const relativeClasses: RelativeClass[] = [];
for (const property of referenceProperties)
  for (const ramp of [undefined, ...rampNames])
    for (const amount of amounts)
      relativeClasses.push(`huet-${property}-${ramp ? ramp + "-" : ""}${amount}` as RelativeClass);
for (const amount of amounts) relativeClasses.push(`huet-bg-lift-${amount}`);
const scrimClasses: ScrimClass[] = ["huet-scrim", ...scrimOpacities.map((x) => `huet-scrim/${x}` as const)];
export const classes: readonly HuetClass[] = Object.freeze([...legacyClasses, ...scrimClasses, ...relativeClasses]);
const known = new Set<string>(classes);
const legacy = new Set<string>(legacyClasses);
export interface ClassToken {
  /** Tailwind variants including the final colon, e.g. `md:hover:`. Empty without variants. */
  variants: string;
  base: string;
  important: boolean;
}
/** Split Tailwind variants (`hover:`, `[&>svg]:`, `data-[x=y]:`) and `!` from a class. */
export function parseClassToken(name: string): ClassToken {
  let depth = 0, end = 0;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === "[" || name[i] === "(") depth++;
    else if (name[i] === "]" || name[i] === ")") depth--;
    else if (name[i] === ":" && !depth) end = i + 1;
  }
  let base = name.slice(end);
  // Tailwind v4 writes important as a suffix; v3's prefix form still parses.
  const important = /^!|!$/.test(base);
  if (important) base = base.replace(/^!|!$/, "");
  return { variants: name.slice(0, end), base, important };
}
export function isHuetClass(value: string): value is HuetClass {
  if (known.has(value)) return true;
  const { variants, base, important } = parseClassToken(value);
  return !important && !!variants && !legacy.has(base) && known.has(base) && classError(value) === undefined;
}
/**
 * The property a class without variants colors, or undefined if it isn't a Huet class.
 * A scrim paints a background, so it conflicts with background classes.
 */
export const propertyOf = (name: string): ColorProperty | undefined => parseColorClass(name)?.property ??
  (!known.has(name) ? undefined :
    name.startsWith("huet-surface-") || name.startsWith("huet-scrim") ? "bg" :
    name === "huet-border" ? "border" :
    name === "huet-focus" ? "outline" : "text");
/** Variant segments of `md:hover:`; brackets and parentheses may contain colons. */
function segments(variants: string): string[] {
  const result: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < variants.length; i++) {
    if (variants[i] === "[" || variants[i] === "(") depth++;
    else if (variants[i] === "]" || variants[i] === ")") depth--;
    else if (variants[i] === ":" && !depth) {
      result.push(variants.slice(start, i));
      start = i + 1;
    }
  }
  return result;
}
/** Variants that style a child or pseudo-element instead of the element with the class. */
const elsewhere = /^(?:\*|\*\*|before|after|placeholder|file|marker|selection|first-line|first-letter|backdrop|details-content)$|^\[.*&(?:\s|_|>|\+|~|::)/;
const replacements: Record<string, string> = {
  "huet-text": "text-huet-fg",
  "huet-muted": "text-huet-muted",
  "huet-border": "border-huet-border",
  ...Object.fromEntries(colorNames.map((hue) => [`huet-text-${hue}`, `text-huet-${hue}`])),
};
/** The closest class amount, rounding ties down. */
const nearest = (amount: number) =>
  amounts.reduce((a, b) => (Math.abs(b - amount) < Math.abs(a - amount) ? b : a));
/** Tailwind background utilities that paint a Huet color: bg-huet-blue, bg-(--huet-blue), bg-[var(--huet-blue)]. */
const tailwindBackground = /^bg-(?:huet-([\w-]+?)|\((?:color:)?--huet-([\w-]+)\)|\[(?:color:)?var\(--huet-([\w-]+)\)\])(?:\/.*)?$/;
/** A Tailwind opacity modifier as a percentage: `50`, `[.5]`, `[50%]`. Undefined for variables such as `(--alpha)`. */
export function opacityOf(modifier: string): number | undefined {
  const match = /^(?:(\d+(?:\.\d+)?)|\[(\d*\.?\d+)(%?)\])$/.exec(modifier);
  if (!match) return;
  const value = match[1] !== undefined ? Number(match[1]) : Number(match[2]) * (match[3] ? 1 : 100);
  return value >= 0 && value <= 100 ? value : undefined;
}
/** The scrim class for an opacity, rounded to a multiple of 5. */
const scrimFor = (opacity = 50) => `huet-scrim/${Math.round(opacity / 5) * 5}`;
/**
 * Finds the solid class to write instead of a translucent one, or undefined if
 * it can't. It needs the color solver, which this module doesn't load: see
 * `solidClass` in solid.ts.
 */
export type Solid = (name: string) => string | undefined;
/** An explicit amount for each property, for first-pass classes that can't take opacity either. */
const explicitFor: Record<ColorProperty, string> = {
  bg: "huet-bg-10", text: "huet-text-60", border: "huet-border-30", outline: "huet-outline-100",
  ring: "huet-ring-30", fill: "huet-fill-60", stroke: "huet-stroke-60",
};
/** Why a single class token isn't a Huet class, with what to write instead. */
function classError(name: string, solid?: Solid): string | undefined {
  if (known.has(name)) return;
  const { variants, base } = parseClassToken(name);
  const background = tailwindBackground.exec(base);
  if (background) {
    const token = background[1] ?? background[2] ?? background[3];
    const suggestion = (colorNames as readonly string[]).includes(token) ? `huet-bg-${token}-20` :
      token === "fg" || token === "foreground" ? "huet-bg-100" : token === "background" ? "huet-bg-0" : "huet-bg-20";
    return `Tailwind background utilities paint colors Huet can't track, so colors inside would be solved against the wrong background: ${name}. Use a Huet background class, e.g. "${variants}${suggestion}".`;
  }
  const black = /^bg-black\/(.+)$/.exec(base);
  if (black)
    return `Translucent black backgrounds are overlays, and huet/tailwind.css removes Tailwind's palette, so ${name} paints nothing. Use "${scrimFor(opacityOf(black[1]))}" instead: the theme's darkest color at that opacity, without variants. Huet doesn't track a scrim as a background, so put the dialog or sheet beside it, not inside it.`;
  if (!/(?:^|:|!)huet-/.test(name)) return;
  if (/^huet-scrim(?:[/-]|$)/.test(base)) {
    const suffix = /^huet-scrim[/-](.+)$/.exec(base)?.[1];
    const fix = scrimFor(suffix === undefined ? 50 : opacityOf(suffix));
    if (!known.has(base))
      return `Scrims are "huet-scrim" (50% opacity) or "huet-scrim/OPACITY", with OPACITY a multiple of 5 from 0 to 100: ${name}. Use "${fix}".`;
    if (variants)
      return `Scrims take no Tailwind variants: ${name}. huet-scrim is plain CSS in styles.css, not a Tailwind utility, and it follows the theme in dark mode on its own. Use "${base}" without "${variants}".`;
    return;
  }
  const opacity = /^(.+)\/(\d+(?:\.\d+)?|\[[^\]]*\]|\([^)]*\))$/.exec(base);
  if (opacity && known.has(opacity[1])) {
    const why = `Huet classes don't take opacity modifiers: ${name}. A see-through color no longer has the contrast Huet chose for it.`;
    const spec = parseColorClass(opacity[1]);
    if (!spec)
      return `${why} Use an explicit amount instead, which takes no opacity either, e.g. "${variants}${explicitFor[propertyOf(opacity[1])!]}".`;
    const exact = solid?.(name);
    if (exact)
      return `${why} Use "${exact}", the solid amount that looks most like it on light and dark page backgrounds.`;
    return `${why} Huet can't read the opacity "${opacity[2]}", so it can't work out the matching solid amount. Write the opacity as a number to get one in this message, e.g. "${variants}${opacity[1]}/50", or use a lower amount, e.g. "${variants}${opacity[1].replace(/\d+$/, String(nearest(spec.amount / 2)))}".`;
  }
  const amount = /^(huet-(?:bg\/)?(?:bg|text|border|outline|ring|fill|stroke)-(?:[a-z]+-)?)(\d+)$/.exec(base);
  if (amount && !known.has(base) && Number(amount[2]) <= 100 && known.has(amount[1] + nearest(Number(amount[2])))) {
    const value = Number(amount[2]);
    const below = [...amounts].reverse().find((x) => x < value), above = amounts.find((x) => x > value);
    return `Huet amounts are ${amounts.join(", ")}: ${name}. Use "${variants}${amount[1]}${below}" or "${variants}${amount[1]}${above}".`;
  }
  if (!known.has(base)) return `Unknown Huet class: ${name}`;
  if (!variants) return;
  if (segments(variants).some((x) => !x)) return `Empty Tailwind variant in ${name}`;
  if (base === "huet-focus")
    return `Use "huet-focus" alone: it already applies only on :focus-visible. For another outline with a variant, use "${variants}huet-outline-100".`;
  if (base.startsWith("huet-surface-"))
    return `Tailwind variants work on huet-bg-AMOUNT classes, not huet-surface-*: ${name}. Use an amount, e.g. "${variants}huet-bg-${/\d+$/.test(base) ? nearest(Number(base.slice(13))) : `${base.slice(13)}-20`}".`;
  if (legacy.has(base))
    return `Tailwind variants work on explicit-amount classes, not ${base}: ${name}. Use "${variants}huet-text-60" or the token utility "${variants}${replacements[base]}".`;
  const outside = segments(variants).find((x) => elsewhere.test(x));
  if (propertyOf(base) === "bg" && outside)
    return `Background variants must style the element with the class: ${name}. "${outside}:" styles a child or pseudo-element, whose background Huet can't track. Put "${base}" on that element instead.`;
}
/**
 * `validateClasses` without the color solver: `solid` works out what to write
 * instead of an opacity modifier. Use `validateClasses` from solid.ts.
 */
export function classErrors(value: string, solid: Solid): string[] {
  const names = value.trim().split(/\s+/);
  const errors = names.map((x) => classError(x, solid)).filter((x) => x !== undefined);
  const seen = new Map<string, string>();
  for (const name of names) {
    const { variants, base } = parseClassToken(name);
    const property = propertyOf(base);
    if (!property) continue;
    const key = variants + property, other = seen.get(key);
    const what = property === "bg" ? "background" : property;
    if (other) errors.push(variants
      ? `Use one Huet ${what} class per variant: ${other} and ${name} both apply on "${variants}"`
      : `Use one Huet ${what} class per element: ${other} and ${name} conflict`);
    else seen.set(key, name);
  }
  return errors;
}
