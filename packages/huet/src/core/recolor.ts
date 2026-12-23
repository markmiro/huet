import { fromLightness, oklabFromRgb, rgbFromOklab, writeRgbFromOklab, type Triple } from "./color";
import { colorFilter } from "./filters";
import { decomposer, defaultSource, frame, mapper, settingsOf, vividness, type Transform } from "./mapping";
import { checkTheme, hues, type Hue, type Theme } from "./theme";

export { changesNothing, type Transform } from "./mapping";

export interface Coordinates {
  /** Position on the dark → light ramp: 0 is dark, 1 is light. */
  t: number;
  /** Neighboring hue ramps and their weights (1 = anchor chroma). */
  weights: Partial<Record<Hue, number>>;
}

export interface RecolorOptions {
  /** The theme the image is assumed to be in. Defaults to black to white with Huet's default hues. */
  source?: Theme;
  /**
   * Flip the lightness coordinate. Off by default so light stays light and
   * dark stays dark; meant for UI screenshots shown in an opposite-polarity
   * theme, since inverted photos read as negatives.
   */
  invert?: boolean;
  /**
   * A CSS `filter` the image is shown with, such as `grayscale(1)`. Its color
   * functions run before recoloring, so the result can be shown without the
   * filter, which would otherwise wash out the theme. Other functions, like
   * `blur()`, are ignored.
   */
  filter?: string;
}

/** Coordinates of a color in a theme's ramps (useful for inspecting a pixel). */
export function coordinatesOf(
  [r, g, b]: Triple,
  source: Theme = defaultSource,
): Coordinates {
  const { t, i0, i1, w0, w1 } = decomposer(frame(source))(oklabFromRgb(r, g, b));
  const weights: Partial<Record<Hue, number>> = {};
  if (w0 > 1e-6) weights[hues[i0]] = w0;
  if (w1 > 1e-6) weights[hues[i1]] = (weights[hues[i1]] ?? 0) + w1;
  return { t, weights };
}

/**
 * Map gamma-encoded sRGB channels (0–1) from the source theme into the target
 * theme, with the target's `images` settings, or its `svgs` settings for SVGs.
 */
export function recolorer(target: Theme, options: RecolorOptions = {}, media: "images" | "svgs" = "images") {
  // Everything is checked now, so a bad theme throws here. The ramps are only
  // sampled once there's a color to map: a mount makes a recolorer for every
  // theme it's given, and a page being dragged through themes may have
  // nothing for it to recolor.
  checkTheme(target);
  const { strength, tint } = settingsOf(target, media);
  if (options.source) checkTheme(options.source);
  const filtered = options.filter ? colorFilter(options.filter).apply : null;
  let map: Transform | undefined;
  let lut: ((size: number) => Float32Array) | undefined;
  return Object.assign((r: number, g: number, b: number): Triple => (map ??= mapper(target, options, media, filtered))(r, g, b), {
    /**
     * The same mapping baked into a size³ lattice, as `buildLut` would. A
     * lattice point's place in the source theme doesn't depend on the target,
     * so it's kept from one target theme to the next: dragging a color builds a
     * table for every frame.
     */
    lut: (size: number) => (lut ??= lutBuilder())(size),
  });

  function lutBuilder() {
    const to = frame(target);
    const decompose = decomposer(frame(options.source ?? defaultSource));
    const { low, high } = to;
    return (size: number) => {
      const from = latticeOf(options, size, decompose, filtered);
      const out = new Float32Array(size ** 3 * 3);
      for (let p = 0, o = 0; o < out.length; p++, o += 3) {
        const position = from.t[p], i0 = from.i0[p], i1 = from.i1[p], w0 = from.w0[p], w1 = from.w1[p];
        const t = options.invert ? 1 - position : position;
        const neutral = tint + (1 - tint) * Math.max(0, 1 - w0 - w1);
        const L = fromLightness(low + t * (high - low));
        const k = 1 / Math.max(vividness(L), 1e-6);
        const [na, nb] = to.neutralAt(t);
        const a = neutral * na + k * (w0 * to.a[i0] + w1 * to.a[i1]),
          b = neutral * nb + k * (w0 * to.b[i0] + w1 * to.b[i1]);
        if (strength === 1) writeRgbFromOklab(out, o, L, a, b);
        else {
          const sL = from.lab[o], sa = from.lab[o + 1], sb = from.lab[o + 2];
          writeRgbFromOklab(out, o, sL + (L - sL) * strength, sa + (a - sa) * strength, sb + (b - sb) * strength);
        }
      }
      return out;
    };
  }
}

/** Each point of a size³ RGB lattice in a source theme's coordinates. Red varies fastest. */
interface Lattice {
  /** OKLab of each point. */
  lab: Float64Array;
  t: Float64Array;
  i0: Uint8Array;
  i1: Uint8Array;
  w0: Float64Array;
  w1: Float64Array;
}
const lattices = new Map<string, Lattice>();
function latticeOf(
  options: RecolorOptions,
  size: number,
  decompose: ReturnType<typeof decomposer>,
  filtered: Transform | null,
): Lattice {
  const key = JSON.stringify([options.source ?? null, options.filter ?? "", size]);
  let lattice = lattices.get(key);
  if (lattice) return lattice;
  const count = size ** 3;
  lattice = {
    lab: new Float64Array(count * 3),
    t: new Float64Array(count),
    i0: new Uint8Array(count),
    i1: new Uint8Array(count),
    w0: new Float64Array(count),
    w1: new Float64Array(count),
  };
  let p = 0;
  for (let blue = 0; blue < size; blue++)
    for (let green = 0; green < size; green++)
      for (let red = 0; red < size; red++, p++) {
        let [r, g, b] = [red / (size - 1), green / (size - 1), blue / (size - 1)];
        if (filtered) [r, g, b] = filtered(r, g, b);
        const lab = oklabFromRgb(r, g, b);
        const { t, i0, i1, w0, w1 } = decompose(lab);
        lattice.lab.set(lab, p * 3);
        lattice.t[p] = t;
        lattice.i0[p] = i0;
        lattice.i1[p] = i1;
        lattice.w0[p] = w0;
        lattice.w1[p] = w1;
      }
  if (lattices.size >= 16) lattices.clear();
  lattices.set(key, lattice);
  return lattice;
}

/** A color on a theme's neutral ramp, or on a hue ramp at anchor chroma. */
export function rampColor(theme: Theme, t: number, hue?: Hue): Triple {
  const { low, high, neutralAt, a, b } = frame(theme);
  const i = hue ? hues.indexOf(hue) : -1;
  const [na, nb] = neutralAt(t);
  return rgbFromOklab([
    fromLightness(low + t * (high - low)),
    na + (i >= 0 ? a[i] : 0),
    nb + (i >= 0 ? b[i] : 0),
  ]);
}

/**
 * Sample a transform on a size³ RGB lattice. Red varies fastest, matching
 * both the `.cube` format and WebGL's 3D texture layout.
 */
export function buildLut(transform: Transform, size = 33): Float32Array {
  const lut = new Float32Array(size ** 3 * 3);
  let o = 0;
  for (let b = 0; b < size; b++)
    for (let g = 0; g < size; g++)
      for (let r = 0; r < size; r++) {
        const x = transform(r / (size - 1), g / (size - 1), b / (size - 1));
        lut[o++] = x[0];
        lut[o++] = x[1];
        lut[o++] = x[2];
      }
  return lut;
}

/** Apply a LUT in place to RGBA pixels with trilinear interpolation. Alpha is kept. */
export function applyLut(pixels: Uint8ClampedArray, lut: Float32Array, size: number) {
  // Per-byte lattice index and fraction, shared by all three axes.
  const index = new Int32Array(256),
    frac = new Float32Array(256);
  for (let v = 0; v < 256; v++) {
    const x = (v / 255) * (size - 1);
    index[v] = Math.min(size - 2, Math.floor(x));
    frac[v] = x - index[v];
  }
  const sy = size * 3,
    sz = size * size * 3;
  for (let p = 0; p < pixels.length; p += 4) {
    const r = pixels[p],
      g = pixels[p + 1],
      b = pixels[p + 2];
    const fr = frac[r],
      fg = frac[g],
      fb = frac[b];
    const base = index[r] * 3 + index[g] * sy + index[b] * sz;
    for (let c = 0; c < 3; c++) {
      const o = base + c;
      const c00 = lut[o] + (lut[o + 3] - lut[o]) * fr;
      const c10 = lut[o + sy] + (lut[o + sy + 3] - lut[o + sy]) * fr;
      const c01 = lut[o + sz] + (lut[o + sz + 3] - lut[o + sz]) * fr;
      const c11 = lut[o + sy + sz] + (lut[o + sy + sz + 3] - lut[o + sy + sz]) * fr;
      const c0 = c00 + (c10 - c00) * fg,
        c1 = c01 + (c11 - c01) * fg;
      // Uint8ClampedArray rounds on assignment; adding 0.5 would bias up a level.
      pixels[p + c] = (c0 + (c1 - c0) * fb) * 255;
    }
  }
}

/** Apply a transform to every pixel directly (reference implementation). */
export function applyTransform(pixels: Uint8ClampedArray, transform: Transform) {
  for (let p = 0; p < pixels.length; p += 4) {
    const x = transform(pixels[p] / 255, pixels[p + 1] / 255, pixels[p + 2] / 255);
    pixels[p] = x[0] * 255;
    pixels[p + 1] = x[1] * 255;
    pixels[p + 2] = x[2] * 255;
  }
}

/** Serialize as an Adobe/Resolve `.cube` LUT, usable by ffmpeg's `lut3d` filter. */
export function toCube(lut: Float32Array, size: number, title = "Huet theme"): string {
  const lines = [`TITLE "${title.replace(/"/g, "'")}"`, `LUT_3D_SIZE ${size}`];
  for (let i = 0; i < lut.length; i += 3)
    lines.push(`${lut[i].toFixed(6)} ${lut[i + 1].toFixed(6)} ${lut[i + 2].toFixed(6)}`);
  return lines.join("\n") + "\n";
}
