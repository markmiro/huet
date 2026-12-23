import {
  fromLightness, lightnessOf as lightness, lightnessToe as toe,
  oklabFromRgb, rgbFromOklab, toOklab, type Triple,
} from "./color";
import { checkTheme, defaultColors, hues, neutralRampOf, rampOptionsOf, type Theme } from "./theme";

/*
  The color mapping on its own, without lookup tables, CSS filters or
  anything that draws: what `changesNothing` needs, so `huet/media` can
  tell whether a theme changes anything before it loads the rest.
  ./recolor builds on it.
*/

/*
  A theme's ramps form a coordinate system for colors:

  - `t` is the position along the neutral dark → light ramp, measured in CIE
    lightness (see `lightness` below).
  - Chroma is measured from the neutral ramp at that position and expressed as
    a weighted sum of the two neighboring hue anchors (red/yellow, yellow/green,
    …). A weight of 1 means "as colorful as this theme's anchor".

  Recoloring decomposes each pixel in a source theme and recomposes it in a
  target theme, so grays follow the target's neutral ramp, reds become the
  target's red, and so on. The mapping is a fixed function of RGB, so it can be
  baked into a 3D lookup table once per theme and applied cheaply (or on a GPU).
*/

/** The theme images are assumed to be in when no `source` is given: black to white. */
export const defaultSource: Theme = { neutral: ["#000000", "#ffffff"] };

export type Transform = (r: number, g: number, b: number) => Triple;

/*
  CIE lightness L* (0–1) of a color with OKLab lightness L, treating L³ as its
  luminance (exact for neutrals). Above the toe, L* is an affine function of
  OKLab L, so mappings there are unchanged. Near black, OKLab's cube root is
  infinitely steep: sRGB 0 → 1 spans 6.7% of the lightness range (0.27% in
  L*). Lifting a ramp's dark end would turn that invisible step into a band.
  The conversions live in ./color, shared with the contrast solver.
*/
/*
  OKLab's a and b come from the same cube roots, so near-black colors read as
  far more colorful than they look: (8, 0, 0) would become a visible red once
  lifted onto a navy ramp. Like CIELAB's a* and b*, measure chroma through the
  same toe: below it, lightness grows like L³ instead of L, so chroma is scaled
  by (L / toe)² on the way in and unscaled at the output lightness.
*/
export const vividness = (L: number) => (L < toe ? (L / toe) ** 2 : 1);

export interface Frame {
  /** CIE lightness of the neutral ramp's dark and light ends. */
  low: number;
  high: number;
  /** OKLab (a, b) of the neutral ramp at lightness position t (shared result). */
  neutralAt: (t: number) => readonly [number, number];
  /** OKLab (a, b) chroma vectors of each hue anchor, in `hues` order. */
  a: Float64Array;
  b: Float64Array;
}

const frames = new Map<string, Frame>();
export function frame(theme: Theme): Frame {
  checkTheme(theme);
  // Only these place a color. Images, SVGs and fonts each pass the theme with
  // their own settings, and share its frame.
  const key = JSON.stringify([theme.neutral, theme.colorModel, theme.colors]);
  let cached = frames.get(key);
  if (cached) return cached;
  const { colors } = theme;
  const { ramp } = neutralRampOf(rampOptionsOf(theme));
  // Sample the neutral ramp, which may pass through middle stops or travel
  // around the hue wheel, and index it by lightness: a gray lands on the ramp
  // color with the same relative lightness.
  const n = 257;
  const v = new Float64Array(n),
    ra = new Float64Array(n),
    rb = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const [L, a, b] = toOklab(ramp(i / (n - 1)));
    // Keep lightness non-decreasing so every lightness has one ramp color.
    v[i] = Math.max(lightness(L), i ? v[i - 1] : 0);
    ra[i] = a;
    rb[i] = b;
  }
  const low = v[0],
    high = v[n - 1];
  const out: [number, number] = [0, 0];
  const neutralAt = (t: number) => {
    const target = low + t * (high - low);
    let lo = 0,
      hi = n - 1;
    if (target <= low) hi = 0;
    else if (target >= high) lo = n - 1;
    else
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (v[mid] < target) lo = mid;
        else hi = mid;
      }
    const f = v[hi] > v[lo] ? (target - v[lo]) / (v[hi] - v[lo]) : 0;
    out[0] = ra[lo] + f * (ra[hi] - ra[lo]);
    out[1] = rb[lo] + f * (rb[hi] - rb[lo]);
    return out;
  };
  const anchors = hues.map((hue) => toOklab(colors?.[hue] ?? defaultColors[hue]));
  cached = {
    low,
    high,
    neutralAt,
    a: Float64Array.from(anchors, (x) => x[1]),
    b: Float64Array.from(anchors, (x) => x[2]),
  };
  if (frames.size >= 64) frames.clear();
  frames.set(key, cached);
  return cached;
}


/** Express OKLab colors in a theme's ramp coordinates. */
export function decomposer(source: Frame) {
  const n = hues.length;
  const angle = (i: number) => Math.atan2(source.b[i], source.a[i]);
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (x, y) => angle(x) - angle(y),
  );
  // Each sector spans two hue anchors adjacent on the hue circle. Inverting
  // the 2×2 basis once lets every pixel be decomposed with a few multiplies.
  const sectors = order.map((i0, k) => {
    const i1 = order[(k + 1) % n];
    const [a0, b0, a1, b1] = [source.a[i0], source.b[i0], source.a[i1], source.b[i1]];
    const det = a0 * b1 - a1 * b0;
    return { i0, i1, det, m: [b1 / det, -a1 / det, -b0 / det, a0 / det] };
  });
  const { low, high } = source;
  const span = high - low || 1;
  const out = { t: 0, i0: 0, i1: 0, w0: 0, w1: 0 };
  return ([L, a, b]: Triple) => {
    const t = (lightness(L) - low) / span;
    // Chroma relative to the (possibly tinted) neutral ramp at this lightness.
    const [na, nb] = source.neutralAt(t);
    const v = vividness(L);
    const ca = (a - na) * v,
      cb = (b - nb) * v;
    out.t = t;
    out.w0 = out.w1 = 0;
    if (ca * ca + cb * cb < 1e-10) return out;
    for (const { i0, i1, det, m } of sectors) {
      // A positive determinant means the anchors are less than 180° apart.
      if (det <= 1e-12) continue;
      const w0 = m[0] * ca + m[1] * cb,
        w1 = m[2] * ca + m[3] * cb;
      if (w0 >= -1e-9 && w1 >= -1e-9) {
        Object.assign(out, { i0, i1, w0: Math.max(0, w0), w1: Math.max(0, w1) });
        return out;
      }
    }
    // Anchors leave a gap of 180° or more: project onto the closest anchor.
    let best = -Infinity;
    for (let i = 0; i < n; i++) {
      const size = source.a[i] ** 2 + source.b[i] ** 2;
      const w = (ca * source.a[i] + cb * source.b[i]) / (size || 1);
      const fit = w * Math.sqrt(size);
      if (fit > best) Object.assign(out, { i0: i, i1: i, w0: Math.max(0, w), w1: 0 }), (best = fit);
    }
    return out;
  };
}

/**
 * How strongly, and with how much of the neutral ramp's tint, a kind of media
 * takes on the target theme, from its `images` (or `svgs`) settings. At tint 1
 * (the default), chroma is added on top of the neutral ramp, so a
 * yellow-tinted ramp turns blue skies teal. At 0, the tint fades out as colors
 * approach anchor saturation, keeping hues closer to the theme's anchors.
 */
export function settingsOf(target: Theme, media: "images" | "svgs") {
  const strength = target[media]?.strength ?? 1,
    tint = target[media]?.tint ?? 1;
  if (!(strength >= 0 && strength <= 1)) throw new RangeError("strength must be between 0 and 1");
  if (!(tint >= 0 && tint <= 1)) throw new RangeError("tint must be between 0 and 1");
  return { strength, tint };
}

/**
 * Map gamma-encoded sRGB channels (0–1) from the source theme into the target
 * theme. `before` runs on each color first, as a CSS color filter does.
 */
export function mapper(
  target: Theme,
  options: { source?: Theme; invert?: boolean },
  media: "images" | "svgs",
  before: Transform | null = null,
): Transform {
  const { strength, tint } = settingsOf(target, media);
  const to = frame(target);
  const decompose = decomposer(frame(options.source ?? defaultSource));
  const { low, high } = to;
  return (r, g, b) => {
    if (before) [r, g, b] = before(r, g, b);
    const lab = oklabFromRgb(r, g, b);
    const { t: position, i0, i1, w0, w1 } = decompose(lab);
    const t = options.invert ? 1 - position : position;
    const neutral = tint + (1 - tint) * Math.max(0, 1 - w0 - w1);
    const L = fromLightness(low + t * (high - low));
    const k = 1 / Math.max(vividness(L), 1e-6);
    const [na, nb] = to.neutralAt(t);
    const mapped: Triple = [
      L,
      neutral * na + k * (w0 * to.a[i0] + w1 * to.a[i1]),
      neutral * nb + k * (w0 * to.b[i0] + w1 * to.b[i1]),
    ];
    if (strength === 1) return rgbFromOklab(mapped);
    return rgbFromOklab(lab.map((v, i) => v + (mapped[i] - v) * strength) as unknown as Triple);
  };
}

const unchanged = new Map<string, boolean>();
/**
 * Whether recoloring into `target` leaves every color as it is, to within
 * half an 8-bit step: its strength for this kind of media is 0, or its ramps
 * are the source's, as the default preset's are. Mounts show the originals
 * for such a theme instead of drawing copies of them. A theme `contrast`
 * below 1, which fades images and SVGs, isn't part of this.
 */
export function changesNothing(
  target: Theme,
  options: { source?: Theme; invert?: boolean } = {},
  media: "images" | "svgs" = "images",
): boolean {
  if (options.invert) return false;
  const settings = target[media];
  if (settings?.strength === 0) return checkTheme(target), true;
  const key = JSON.stringify([target.neutral, target.colorModel, target.colors, settings, options.source ?? null]);
  let result = unchanged.get(key);
  if (result === undefined) {
    const map = mapper(target, { source: options.source }, media);
    // A lattice through every corner of the RGB cube, and the grays between.
    const steps = 9;
    result = true;
    search: for (let r = 0; r < steps; r++)
      for (let g = 0; g < steps; g++)
        for (let b = 0; b < steps; b++) {
          const rgb = [r / (steps - 1), g / (steps - 1), b / (steps - 1)];
          const out = map(rgb[0], rgb[1], rgb[2]);
          if (out.some((v, i) => Math.abs(Math.min(1, Math.max(0, v)) - rgb[i]) > 0.5 / 255)) {
            result = false;
            break search;
          }
        }
    if (unchanged.size >= 64) unchanged.clear();
    unchanged.set(key, result);
  }
  return result;
}
