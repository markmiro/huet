import { apcaFromY, apcaY, contrast, fromOklab, lightness, maxChroma, textEnd, toOklab } from "./color";
import { spreadInk } from "./hueSpread";

/**
 * Experimental: how a theme's hues are placed when it sets `hueRamp`. Each hue
 * then keeps its own color as a fill, and its text and borders start from that
 * fill. `signalLightness` isn't used.
 */
export interface HueRampSettings {
  /**
   * The APCA lightness contrast (Lc) a full-strength fill, such as
   * `huet-bg-red-100`, keeps from its parent background, from 0 to 45. At 0,
   * the default, the fill is the hue's color exactly as the theme gives it.
   * Above 0, a fill too close to its background moves lighter or darker until
   * it stands off by this much.
   */
  standOff?: number;
  /**
   * The Lc that hue text, borders and outlines read at against their
   * background at full strength, from 30 to 90. Defaults to 60. Higher values
   * leave less room for color.
   */
  textContrast?: number;
  /**
   * Keep every hue color between the lightness of the neutral ramp's ends.
   * Off by default: a hue has its own range, from black to white.
   */
  withinNeutral?: boolean;
}

export const defaultHueRamp = { standOff: 0, textContrast: 60, withinNeutral: false } as const;

interface Sample { hex: string; y: number }
const size = 256;

/**
 * A ramp through `color` from OKLab lightness `lo` to `hi`. It keeps the
 * color's hue everywhere, and its share of the chroma sRGB allows: a color at
 * 80% of what fits at its own lightness is at 80% of what fits at any other.
 * A fixed chroma would gray out where the gamut is narrow and leave color
 * unused where it's wide. The color itself is on the ramp when its lightness
 * is in range.
 */
function build(color: string, lo: number, hi: number) {
  const [ownL, a, b] = toOklab(color);
  const own = Math.hypot(a, b), h = Math.atan2(b, a);
  const share = own < 1e-4 ? 0 : Math.min(1, own / Math.max(1e-6, maxChroma(ownL, h)));
  const lightnessAt = (i: number) => lo + ((hi - lo) * i) / size;
  const samples: Sample[] = Array.from({ length: size + 1 }, (_, i) => {
    const L = lightnessAt(i), c = share * maxChroma(L, h);
    const hex = fromOklab([L, c * Math.cos(h), c * Math.sin(h)]);
    return { hex, y: apcaY(hex) };
  });
  const indexOf = (L: number) => Math.round(Math.min(1, Math.max(0, (L - lo) / (hi - lo || 1))) * size);
  /** Where the color itself sits, or the nearest end when its lightness is out of range. */
  const home = indexOf(ownL);
  if (ownL >= lo && ownL <= hi) {
    const exact = fromOklab([ownL, a, b]);
    samples[home] = { hex: exact, y: apcaY(exact) };
  }
  const lc = (i: number, bgY: number) => Math.abs(apcaFromY(samples[i].y, bgY));
  /** The first sample from `from` toward `end` that reaches `target`, or the strongest on the way. */
  const walk = (from: number, end: number, bgY: number, target: number) => {
    const direction = end >= from ? 1 : -1;
    let best = from;
    for (let i = from; i !== end + direction; i += direction) {
      if (lc(i, bgY) >= target) return i;
      if (lc(i, bgY) > lc(best, bgY)) best = i;
    }
    return best;
  };
  const fills = new Map<string, string>(), inks = new Map<string, string>();
  const remember = (cache: Map<string, string>, key: string, value: string) => {
    if (cache.size >= 2048) cache.clear();
    cache.set(key, value);
    return value;
  };
  /**
   * The color as a fill on `background`: the color itself, moved only as far
   * as it takes to stand off the background by `standOff`. It moves away from
   * the background first, and the other way only when that falls short.
   */
  const fill = (background: string, standOff: number): string => {
    const key = background + standOff;
    const cached = fills.get(key);
    if (cached) return cached;
    const bgY = apcaY(background);
    if (lc(home, bgY) >= standOff) return remember(fills, key, samples[home].hex);
    const away = home >= indexOf(toOklab(background)[0]) ? size : 0;
    const first = walk(home, away, bgY, standOff), second = walk(home, size - away, bgY, standOff);
    const chosen = lc(first, bgY) >= standOff || lc(first, bgY) >= lc(second, bgY) ? first : second;
    return remember(fills, key, samples[chosen].hex);
  };
  /**
   * The color as text or a border on `background`. It starts as `shown`, the
   * fill on that background, and moves toward the end text reads against
   * (`lighter`) only as far as `target` needs. So a border or link is never
   * darker or more colorful than the fills beside it, only further the same way.
   */
  const ink = (background: string, target: number, shown: string, lighter: boolean): string => {
    const key = background + target + shown + lighter;
    const cached = inks.get(key);
    if (cached) return cached;
    const bgY = apcaY(background), end = lighter ? size : 0;
    const from = indexOf(toOklab(background)[0]), at = indexOf(toOklab(shown)[0]);
    // A fill on the far side of the background from the text starts at the background instead.
    const onTextSide = lighter ? at >= from : at <= from;
    if (onTextSide && Math.abs(apcaFromY(apcaY(shown), bgY)) >= target) return remember(inks, key, shown);
    return remember(inks, key, samples[walk(onTextSide ? at : from, end, bgY, target)].hex);
  };
  return { fill, ink };
}
export type HueRamp = ReturnType<typeof build>;

const ramps = new Map<string, HueRamp>();
/** The ramp through `color` between two OKLab lightnesses, shared between themes. */
export function hueRamp(color: string, lo = 0, hi = 1): HueRamp {
  const key = `${color}:${lo}:${hi}`;
  let ramp = ramps.get(key);
  if (!ramp) {
    if (ramps.size >= 64) ramps.clear();
    ramps.set(key, (ramp = build(color, lo, hi)));
  }
  return ramp;
}

/** Lc the neutral foreground aims for. A ramp that can't reach it lowers hue text in proportion. */
const fullRange = 90;

/**
 * Hue fills and inks (text, borders, outlines) for a theme's hue anchors and
 * neutral ends, under `settings`. The role colors and the explicit-amount
 * classes both use it, so `text-huet-red` and `huet-text-red-100` agree.
 * `spread` is the theme's `hueSpread`. Only inks take it: fills keep their own color.
 */
export function hueSolver(colors: Readonly<Record<string, string>>, dark: string, light: string, settings: HueRampSettings, spread = 0) {
  const { standOff, textContrast, withinNeutral } = { ...defaultHueRamp, ...settings };
  const [lo, hi] = withinNeutral ? [toOklab(dark)[0], toOklab(light)[0]].sort((x, y) => x - y) : [0, 1];
  const range = Math.min(contrast(dark, light), contrast(light, dark));
  const target = textContrast * (withinNeutral ? Math.min(1, range / fullRange) : 1);
  const rampOf = (hue: string) => {
    if (!(hue in colors)) throw new TypeError(`Unknown ramp: ${hue}`);
    return hueRamp(colors[hue], lo, hi);
  };
  return {
    /** The hue at full strength as a background on `background`. */
    fill: (hue: string, background: string) => rampOf(hue).fill(background, standOff),
    /** The hue at full strength as text or a border on `background`. */
    ink(hue: string, background: string) {
      const ramp = rampOf(hue);
      const end = textEnd(background, dark, light), lighter = end === light;
      const inkOf = (ramp: HueRamp) => ramp.ink(background, target, ramp.fill(background, standOff), lighter);
      const ink = inkOf(ramp);
      if (!spread) return ink;
      // Spread from where the hue would read as well as the one it moves away
      // from, whose own color may already read past the target. If this hue's
      // own color is further out still, it stays.
      const level = Math.max(target, contrast(background, inkOf(rampOf(lighter ? "red" : "green"))));
      const own = spreadInk(hue, colors[hue], ramp.ink(background, level, background, lighter), end, lighter, spread);
      return lighter === lightness(own) > lightness(ink) ? own : ink;
    },
  };
}
export type HueSolver = ReturnType<typeof hueSolver>;
