import { fromLightness, fromOklab, lightness, lightnessOf, maxChroma, toOklab } from "./color";

/**
 * Experimental: how a theme's `hueSpread` sets hues apart in lightness, so red
 * and green differ by more than hue. The spread is the L* (0 to 100) that red
 * moves away from green. Red and blue are the deep hues; green, purple and
 * yellow the light ones. The order is the same on light and dark backgrounds.
 */
export const maxHueSpread = 30;
/** Largest amount (0–1) that ignores the spread, so tints look equally strong in every hue. */
export const sharedUpTo = 0.3;

/**
 * Shares of the spread each hue's fill moves toward white. Yellow goes further:
 * at green's lightness it's a mustard, and people with protanopia see the two alike.
 */
const fillShift: Readonly<Record<string, number>> = { red: -0.5, blue: -0.5, green: 0.5, purple: 0.5, yellow: 1.6 };
const isDeep = (hue: string) => fillShift[hue] < 0;
/**
 * The most of the way to the ramp's end a hue may move, and the most of the way
 * back to its background. A yellow fill on a yellow page stays visible, and a
 * higher amount never comes out weaker than a lower one.
 */
const room = 0.8, roomBack = 0.4;

const peaks = new Map<string, number>();
/** L* (0–1) where sRGB fits the most chroma of `color`'s hue. */
function peakOf(color: string) {
  let peak = peaks.get(color);
  if (peak === undefined) {
    const [, a, b] = toOklab(color), h = Math.atan2(b, a);
    let bestL = 0, best = -1;
    for (let L = 0.3; L < 1; L += 0.01) {
      const c = maxChroma(L, h);
      if (c > best) [bestL, best] = [L, c];
    }
    if (peaks.size >= 256) peaks.clear();
    peaks.set(color, (peak = lightnessOf(bestL)));
  }
  return peak;
}

/** `color`'s hue at another lightness, with a fixed chroma, or with its share of the chroma sRGB allows. */
function relit(color: string, L: number, vivid: boolean) {
  const [ownL, a, b] = toOklab(color), okL = fromLightness(L);
  if (!vivid) return fromOklab([okL, a, b]);
  const own = Math.hypot(a, b), h = Math.atan2(b, a);
  if (own < 1e-4) return fromOklab([okL, a, b]);
  const scale = (Math.min(1, own / maxChroma(ownL, h)) * maxChroma(okL, h)) / own;
  return fromOklab([okL, a * scale, b * scale]);
}

/**
 * Hue text, a border or an outline, moved from `shared` toward `end`, the end
 * text reads against. It only moves away from the background, so no hue reads
 * worse than it would without a spread: on light backgrounds the deep hues
 * get deeper, and on dark ones the light hues get lighter.
 */
export function spreadInk(hue: string, color: string, shared: string, end: string, lighter: boolean, spread: number): string {
  if (!spread || isDeep(hue) === lighter) return shared;
  const from = lightness(shared), to = lightness(end);
  const move = Math.min(spread / 100, Math.max(0, lighter ? to - from : from - to) * room);
  return move > 0 ? relit(color, from + (lighter ? move : -move), false) : shared;
}

/**
 * A full-strength fill, moved from `shared`. On light backgrounds the deep
 * hues get deeper and the light ones lighter. On dark ones every hue moves up
 * by half the spread, so red stays as visible as it is without one. Yellow
 * stops where it is most colorful: many themes use an orange, which fades to
 * peach past that.
 */
export function spreadFill(hue: string, color: string, shared: string, background: string, end: string, lighter: boolean, spread: number): string {
  if (!spread) return shared;
  const from = lightness(shared);
  const move = (fillShift[hue] + (lighter ? 0.5 : 0)) * (spread / 100);
  if (!move) return shared;
  const away = lighter === move > 0;
  const limit = Math.abs(lightness(away ? end : background) - from) * (away ? room : roomBack);
  const to = from + Math.sign(move) * Math.min(Math.abs(move), limit);
  return relit(color, hue === "yellow" ? Math.max(from, Math.min(to, peakOf(color))) : to, true);
}

/** How much of the spread applies at an amount (0–1): none for tints, all of it at full strength. */
export const spreadShare = (amount: number) => Math.max(0, (amount - sharedUpTo) / (1 - sharedUpTo));
