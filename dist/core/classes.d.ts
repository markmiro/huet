import { Hue } from './theme';
export declare const steps: readonly [0, 5, 10, 25, 50, 75, 100];
export type Surface = (typeof steps)[number] | Hue;
type LegacyClass = `huet-surface-${Surface}` | "huet-text" | "huet-muted" | "huet-border" | "huet-focus" | `huet-text-${Hue}`;
/** The amounts classes take: Tailwind's 11 shades on Huet's 0–100 scale, plus both ends. */
export declare const amounts: readonly [0, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 100];
export type Amount = (typeof amounts)[number];
export declare const rampNames: readonly ["gray", "red", "yellow", "green", "blue", "purple", "white"];
export type RampName = (typeof rampNames)[number];
/**
 * What a class colors. `ring` sets Tailwind's `--tw-ring-color` and leaves the
 * width to `ring-N`. `fill` and `stroke` are for SVG.
 */
export declare const colorProperties: readonly ["bg", "text", "border", "outline", "ring", "fill", "stroke"];
export type ColorProperty = (typeof colorProperties)[number];
type ReferenceProperty = ColorProperty | `bg/${Exclude<ColorProperty, "bg">}`;
export type RelativeClass = `huet-${ReferenceProperty}-${Amount | `${RampName}-${Amount}`}`;
/** Opacities `huet-scrim/N` takes. `huet-scrim` alone is 50. */
export declare const scrimOpacities: readonly [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
/** An overlay such as a dialog's backdrop: the theme's darkest color, see-through, not tracked as a background. */
export type ScrimClass = "huet-scrim" | `huet-scrim/${(typeof scrimOpacities)[number]}`;
/** Explicit-amount classes also take Tailwind variants: `hover:huet-bg-20`, `md:focus:huet-text-80`. */
export type HuetClass = LegacyClass | ScrimClass | RelativeClass | `${string}:${RelativeClass}`;
export interface ColorClass {
    property: ColorProperty;
    ownBackground: boolean;
    amount: number;
    ramp?: RampName;
}
export declare function parseColorClass(value: string): ColorClass | undefined;
/**
 * The number a background class's Tailwind utility writes to `--huet-state`.
 * scripts/tailwind-utilities.mjs uses the same formula.
 */
export declare function stateKey({ ramp, amount }: ColorClass): number;
/** The custom property mountTheme writes for a class other than a background. */
export declare function classVariable(base: string): string;
export declare const classes: readonly HuetClass[];
export interface ClassToken {
    /** Tailwind variants including the final colon, e.g. `md:hover:`. Empty without variants. */
    variants: string;
    base: string;
    important: boolean;
}
/** Split Tailwind variants (`hover:`, `[&>svg]:`, `data-[x=y]:`) and `!` from a class. */
export declare function parseClassToken(name: string): ClassToken;
export declare function isHuetClass(value: string): value is HuetClass;
/**
 * The property a class without variants colors, or undefined if it isn't a Huet class.
 * A scrim paints a background, so it conflicts with background classes.
 */
export declare const propertyOf: (name: string) => ColorProperty | undefined;
/** A Tailwind opacity modifier as a percentage: `50`, `[.5]`, `[50%]`. Undefined for variables such as `(--alpha)`. */
export declare function opacityOf(modifier: string): number | undefined;
/**
 * Finds the solid class to write instead of a translucent one, or undefined if
 * it can't. It needs the color solver, which this module doesn't load: see
 * `solidClass` in solid.ts.
 */
export type Solid = (name: string) => string | undefined;
/**
 * `validateClasses` without the color solver: `solid` works out what to write
 * instead of an opacity modifier. Use `validateClasses` from solid.ts.
 */
export declare function classErrors(value: string, solid: Solid): string[];
export {};
