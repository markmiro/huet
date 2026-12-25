import { fromOklab, luminance, toOklab } from "./color";

/*
  Experimental: ways to make red, yellow, green, blue and purple look like they
  belong to a theme with a tinted neutral ramp. Each one moves a hue's OKLab a
  and b and keeps its lightness. The solver then places the hue by lightness as
  usual, so text keeps its Lc. A theme with a gray ramp has nothing to lean
  toward, so its hues stay exactly as they are.
*/

export const leanStyles = ["keep", "add", "rotate", "chroma", "position", "relate"] as const;
export type LeanStyle = (typeof leanStyles)[number];

export interface LeanSettings {
  /**
   * - `keep`: no lean. A hue keeps its own color at every amount.
   * - `add`: adds the neutral ramp's tint, as image recoloring does.
   * - `rotate`: turns the hue toward the theme's, up to 30°, and keeps its chroma.
   * - `chroma`: quiet themes get quieter hues and vivid themes get more vivid ones.
   * - `position`: `add`, fading from full at amount 0 to none at amount 100.
   * - `relate`: hues opposite the theme's get quieter and hues near it more
   *   vivid, and only yellow turns toward it. Red stays as it is, so that errors keep
   *   their force. The presets' hand-picked hues do this on average, at about 0.5.
   */
  style: LeanStyle;
  /** How far to lean, from 0 to 1. Defaults to 0.5. */
  amount?: number;
}

type Vector = readonly [a: number, b: number];
const chromaOf = ([a, b]: Vector) => Math.hypot(a, b);
const angleOf = ([a, b]: Vector) => Math.atan2(b, a);
const rad = Math.PI / 180;

/** The most a hue turns, in degrees, at amount 1. */
const maxTurn = 30;
/** OKLab chroma at which a theme counts as fully tinted. Below it, the turn shrinks to 0 at gray. */
const fullTint = 0.08;
/** OKLab chroma where the `chroma` style goes from quieter to more vivid. */
const vividFrom = 0.06;
/** How much `relate` changes a hue's chroma at amount 1, as a power of e, on a fully tinted theme. */
const relateChroma = 0.42;
/** How far `relate` turns yellow at amount 1, in degrees, and the most it may: toward orange, toward olive. */
const relateYellow = 50, yellowLimits = [20, 15] as const;

export interface Lean {
  style: LeanStyle;
  /** The hue's color when it's used at `strength`, from 0 to 1. Role colors are at 1. */
  colorOf(hue: string, strength?: number): string;
}

/**
 * `neutralLab` samples the neutral ramp in OKLab, evenly from dark to light.
 * There's nothing to lean toward on a gray ramp, so it gets no lean at all.
 */
export function leaner(
  colors: Readonly<Record<string, string>>,
  neutralLab: readonly (readonly [number, number, number])[],
  { style, amount = 0.5 }: LeanSettings,
): Lean | undefined {
  // Below 0.002, it's rounding
  if (neutralLab.every(([, a, b]) => Math.hypot(a, b) < 0.002)) return;
  /** The ramp's tint at an OKLab lightness. */
  const tintAt = (L: number): Vector => {
    let nearest = neutralLab[0];
    for (const x of neutralLab) if (Math.abs(x[0] - L) < Math.abs(nearest[0] - L)) nearest = x;
    return [nearest[1], nearest[2]];
  };
  // The theme's own color: whichever end of the ramp is more colorful. A ramp
  // that travels around the hue wheel has middle colors nobody would name it by.
  const ends = [neutralLab[0], neutralLab[neutralLab.length - 1]].map(([, a, b]): Vector => [a, b]);
  const theme = chromaOf(ends[0]) > chromaOf(ends[1]) ? ends[0] : ends[1];

  const moved = (hue: string, L: number, own: Vector, strength: number): Vector => {
    const [a, b] = own;
    if (style === "add" || style === "position") {
      const [x, y] = tintAt(L), k = style === "add" ? amount : amount * (1 - strength);
      return [a + x * k, b + y * k];
    }
    if (style === "chroma") {
      const c = chromaOf(theme);
      const by = c < vividFrom ? -0.35 * Math.sin((Math.PI * c) / vividFrom) : 0.35 * Math.min(1, (c - vividFrom) / vividFrom);
      const k = 1 + by * amount * 2;
      return [a * k, b * k];
    }
    const presence = Math.min(1, chromaOf(theme) / fullTint);
    const away = angleOf(theme) - angleOf(own);
    // The sine turns a hue most when the theme is a quarter of the wheel away,
    // and not at all when it's already there or straight across, where either
    // way around would be a guess.
    const toward = amount * presence * Math.sin(away);
    if (style === "relate") {
      if (hue === "red") return own;
      const turn = hue === "yellow" ? Math.max(-yellowLimits[0], Math.min(yellowLimits[1], relateYellow * toward)) : 0;
      const angle = angleOf(own) + turn * rad;
      const c = chromaOf(own) * Math.exp(relateChroma * amount * presence * Math.cos(away));
      return [c * Math.cos(angle), c * Math.sin(angle)];
    }
    const turn = maxTurn * toward;
    const angle = angleOf(own) + turn * rad, c = chromaOf(own);
    return [c * Math.cos(angle), c * Math.sin(angle)];
  };

  const cache = new Map<string, string>();
  return {
    style,
    colorOf(hue, strength = 1) {
      const color = colors[hue];
      if (style === "keep" || amount === 0) return color;
      // Only `position` depends on the strength
      const key = style === "position" ? `${hue}:${strength}` : hue;
      let result = cache.get(key);
      if (!result) {
        const [L, a, b] = toOklab(color);
        cache.set(key, (result = fromOklab([L, ...moved(hue, L, [a, b], strength)])));
      }
      return result;
    },
  };
}

/** `color`'s OKLab a and b at the relative luminance of `like`, as far as sRGB allows. */
export function atLuminanceOf(like: string, color: string): string {
  const [, a, b] = toOklab(color), target = luminance(like);
  let low = 0, high = 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (luminance(fromOklab([middle, a, b])) < target) low = middle;
    else high = middle;
  }
  return fromOklab([(low + high) / 2, a, b]);
}
