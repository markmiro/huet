import chroma from "chroma-js";
import { apca, contrast, mix, textEnd } from "./color";

/*
  High contrast: what a theme's `contrast` does above 1. A theme's own ends
  limit how strong its text can get, so from 1 to 2 the neutral ramp grows past
  them, to black and white. The theme's colors stay on the ramp between the new
  ends, so surfaces and mid-tones keep their character.

  Both ends grow, not only the one text uses: a dark button on an orange page
  needs white text as much as the page needs black.

  The page background stays where the theme put it unless even black or white
  text can't reach `pageTarget` on it. Then it moves along the ramp, away from
  its text, only as far as that takes.
*/

/** Lc that black or white text reaches on the page at contrast 2. Text on a `huet-bg-10` card then keeps about Lc 75. */
export const pageTarget = 90;

/**
 * The strength of the preset roles at contrast 2, as Lc: one APCA level above
 * their usual targets. Text isn't here: it goes all the way to the end.
 */
export const strongRoles = { muted: 75, border: 45, disabled: 50, disabledBorder: 22.5 } as const;

/**
 * Lc for hue text at contrast 2. Darker hues keep their color, so on light
 * pages they go as far as muted text. On dark pages Lc 75 would cost red about
 * half its chroma and turn it nearly white, so they stop at 60.
 */
export const strongHues = { onLight: 75, onDark: 60 } as const;

/** `strongHues` on white and on black as `signalLightness`, for explicit amounts such as `huet-text-red-100`. */
const strongInk = { onLight: 0.45, onDark: 0.73 } as const;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far into high contrast a theme's `contrast` is: 0 at 1 and below, 1 at 2. */
export const highContrastOf = (contrast = 1) => Math.max(0, Math.min(1, contrast - 1));

/** `signalLightness` for hue text and lines, moved toward the ends. A theme that's already stronger keeps its own. */
export const inkLightness = ({ onLight, onDark }: { onLight: number; onDark: number }, high: number) => ({
  onLight: lerp(onLight, Math.min(onLight, strongInk.onLight), high),
  onDark: lerp(onDark, Math.max(onDark, strongInk.onDark), high),
});

/**
 * The amount for text and lines. Low amounts grow by `contrast`, and higher
 * ones by less as they near 100, so `huet-text-60` gets stronger and still
 * reads as quieter than `huet-text-100`.
 */
export const inkAmount = (amount: number, high: number) =>
  high ? 100 * (1 - (1 - Math.max(0, Math.min(100, amount)) / 100) ** (1 + high)) : amount;

export interface WideRamp {
  /** The ramp's stops, darkest first, evenly spaced. */
  colors: string[];
  colorModel: string;
  /** The page background. */
  background: string;
}

/** Models that travel around the hue wheel, where black and white have no hue to travel to. */
const aroundTheWheel = ["hcl", "lch", "oklch", "hsl", "hsv", "hsi"];

/**
 * A neutral ramp grown toward black and white by `high` (0–1), and the page
 * background on it. `at` is the background's position on the theme's own ramp.
 */
export function widen(
  own: { stops: readonly string[]; dark: string; light: string; colorModel: string; ramp: (t: number) => string },
  at: number,
  high: number,
): WideRamp {
  const { dark, light, ramp } = own;
  // The new segments are plain OKLab blends. A ramp around the hue wheel is
  // sampled first, so they don't pick up a hue on the way to black or white.
  const wheel = aroundTheWheel.includes(own.colorModel);
  const middle = wheel ? Array.from({ length: 33 }, (_, i) => ramp(i / 32)) : own.stops.map((color) => chroma(color).hex());
  const colorModel = wheel ? "oklab" : own.colorModel;
  const page = ramp(at);
  const lightText = textEnd(page, dark, light) === light;
  const grow = (by: number) => ({ black: mix(dark, "#000000", by), white: mix(light, "#ffffff", by) });
  // An end that's already black or white has nowhere to grow.
  const [growsDark, growsLight] = [middle[0] !== "#000000", middle[middle.length - 1] !== "#ffffff"];
  const stopsOf = ({ black, white }: { black: string; white: string }) =>
    [...(growsDark ? [black] : []), ...middle, ...(growsLight ? [white] : [])];
  // Stops are evenly spaced, so this is where the page sits between the new ends.
  const start = (Number(growsDark) + at * (middle.length - 1)) / (middle.length - 1 + Number(growsDark) + Number(growsLight));

  // How far the page has to move, worked out at full strength so that it moves
  // one way, evenly, as contrast rises.
  const full = chroma.scale(stopsOf(grow(1))).mode(colorModel as chroma.InterpolationMode);
  const text = lightText ? "#ffffff" : "#000000";
  let position = start;
  if (contrast(page, text) < pageTarget) {
    const end = lightText ? 0 : 1;
    let near = start, far: number = end;
    for (let i = 0; i < 20; i++) {
      const middle = (near + far) / 2;
      if (Math.abs(apca(text, full(middle).hex())) >= pageTarget) far = middle;
      else near = middle;
    }
    position = lerp(start, far, high);
  }

  let ends = grow(high);
  let colors = stopsOf(ends);
  const backgroundOn = () =>
    position === start ? page : chroma.scale(colors).mode(colorModel as chroma.InterpolationMode)(position).hex();
  let background = backgroundOn();
  // Text stays on the side the theme has it. On a mid-tone page both ends read
  // about as well, and the one behind the page waits for the other.
  for (let by = high; by > 0 && (textEnd(background, ends.black, ends.white) === ends.white) !== lightText; ) {
    by = Math.max(0, by - 1 / 32);
    const held = grow(by);
    ends = lightText ? { ...ends, black: held.black } : { ...ends, white: held.white };
    colors = stopsOf(ends);
    background = backgroundOn();
  }
  return { colors, colorModel, background };
}
