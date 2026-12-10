import { Amount, RampName } from './classes';
import { Theme } from './theme';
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
/**
 * The amount whose solid color looks most like `amount` at `opacity` percent
 * (0–100, as in `huet-bg-20/50`) on the page background. Huet classes don't take
 * opacity, so this is what to write instead: `solidAmount(20, 50)` is 10.
 * Colors are compared in OKLab after compositing, as the browser would.
 * The `white` ramp has one color per background, so its match is a neutral
 * amount: write it without a ramp.
 */
export declare function solidAmount(amount: number, opacity: number, ramp?: RampName, options?: SolidOptions): Amount;
/**
 * The solid Huet class to write instead of a translucent one, keeping its
 * variants: `solidClass("hover:huet-bg-20/50")` is `"hover:huet-bg-10"`.
 * For a codemod, map the Tailwind color to a Huet class first, then pass it
 * with the original opacity: `bg-muted/50` → `huet-bg-20/50` → `huet-bg-10`.
 * Throws unless `name` is a Huet color class with a numeric opacity modifier.
 */
export declare function solidClass(name: string, options?: SolidOptions): string;
/** Check a literal class list; unrelated layout classes are allowed. */
export declare function validateClasses(value: string): string[];
