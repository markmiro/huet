/*
  The observer: how light spreads inside the eye, the smallest luminance
  difference the eye can detect, and how light a luminance looks. The first
  two are published fits to measurements of many people. The third is CIE L*'s
  cube root. docs/viewing-light.md gives the sources and what each covers.
*/

/** The person looking at the screen. */
export interface Viewer {
  /** Eye to screen, in meters. */
  distance: number;
  /** Years. Light scatter in the eye and detection thresholds both rise with age. */
  age: number;
  /** Eye pigmentation, from 0 (very dark eyes) through 0.5 (brown) to 1 (blue or green). Lighter eyes scatter more. */
  pigment: number;
  /**
   * Scales the light the eye scatters beyond its sharp image. 1 is the CIE
   * standard observer for the age and pigment above. People of one age differ
   * by about a factor of 1.6 either way.
   */
  scatter: number;
  /** Scales every detection threshold. 1 is Adrian's alerted lab observer. */
  threshold: number;
  /**
   * Light the eye acts as if it had over everything, on top of the stray
   * light the model works out, as a fraction of white. It stops the darkest
   * colors from looking further apart without limit as stray light goes to
   * zero. About 0.3% fits one person's by-eye settings (0 to 0.7%), and the
   * matching test on the Viewing Light page measures it. CIE L* has about
   * 0.9% of it built in, as its straight toe.
   */
  floor: number;
}

const radians = Math.PI / 180;

/**
 * The eye's point spread function: of the light entering the eye from a point,
 * the share per steradian that lands `theta` degrees away. This is the CIE
 * 1999 total glare function (CIE 135/1, equation 8, by Vos and van den Berg),
 * as printed in van den Berg et al. 2013. It covers 0 to 100 degrees.
 */
export function glareSpread(theta: number, { age, pigment, scatter }: Pick<Viewer, "age" | "pigment" | "scatter">): number {
  return sharp(theta, age) + scatter * scattered(theta, age, pigment);
}
/** The two narrow terms: the image the eye's optics focus. */
function sharp(theta: number, age: number) {
  return (1 - 0.08 * (age / 70) ** 4) * (
    9.2e6 / (1 + (theta / 0.0046) ** 2) ** 1.5 +
    1.5e5 / (1 + (theta / 0.045) ** 2) ** 1.5
  );
}
/** The wide terms: light scattered by the cornea, lens and fundus, and let through the eye wall. */
function scattered(theta: number, age: number, pigment: number) {
  const t = 1 + (theta / 0.1) ** 2;
  return (1 + 1.6 * (age / 70) ** 4) * (
    400 / t + 3e-8 * theta ** 2 +
    pigment * (1300 / t ** 1.5 + 0.8 / t ** 0.5)
  ) + 2.5e-3 * pigment;
}

/** A ring around the line of sight, with the share of the eye's light it holds. */
export interface Ring {
  /** The ring's angle from the line of sight, in degrees: the geometric middle of its edges. */
  theta: number;
  /** Its outer edge. */
  outer: number;
  /** Of the light the eye collects from a uniform field, the share that comes from this ring. */
  weight: number;
}

const innermost = 0.002, outermost = 90, perDecade = 10;

/**
 * The eye's spread cut into rings, innermost first, whose weights sum to 1.
 * The luminance the eye's optics deliver at a point is the sum over the rings
 * of weight × the scene's mean luminance on that ring: a uniform scene comes
 * back unchanged, and a dark spot in a bright scene is filled in.
 */
export function rings(viewer: Pick<Viewer, "age" | "pigment" | "scatter">): Ring[] {
  const count = Math.ceil(Math.log10(outermost / innermost) * perDecade);
  const edge = (i: number) => (i < 0 ? 0 : innermost * (outermost / innermost) ** (i / count));
  const result: Ring[] = [];
  let total = 0;
  for (let i = -1; i < count; i++) {
    const from = edge(i), to = edge(i + 1);
    // Light at the eye from a ring: spread × cos (the pupil seen at an angle) × the ring's solid angle.
    const steps = 24;
    let weight = 0;
    for (let k = 0; k < steps; k++) {
      // Midpoints, evenly spaced in angle for the central disc and in log angle after it.
      const a = from === 0 ? (to * k) / steps : from * (to / from) ** (k / steps);
      const b = from === 0 ? (to * (k + 1)) / steps : from * (to / from) ** ((k + 1) / steps);
      const middle = from === 0 ? (a + b) / 2 : Math.sqrt(a * b);
      weight += glareSpread(middle, viewer) * Math.cos(middle * radians) * 2 * Math.PI * Math.sin(middle * radians) * (b - a) * radians;
    }
    total += weight;
    result.push({ theta: from === 0 ? to / 2 : Math.sqrt(from * to), outer: to, weight });
  }
  for (const ring of result) ring.weight /= total;
  return result;
}

/**
 * The smallest luminance difference (cd/m²) a young observer detects on a
 * uniform background of luminance `background` (cd/m²), for a disc `size`
 * minutes of arc across, seen for two seconds or more: Adrian's 1989 model,
 * fitted to Blackwell's, Aulhorn's and his own measurements. Small targets
 * follow Ricco's law (the first term), large ones Weber's (the second).
 * Constants as printed in Kline, Kline and Kline 2020.
 */
export function detectable(background: number, size: number): number {
  const L = Math.max(background, 1e-7), log = Math.log10(L);
  let flux: number, weber: number;
  if (L >= 0.6) {
    flux = Math.log10(4.1925 * L ** 0.1556) + 0.1684 * L ** 0.5867;
    weber = 0.05946 * L ** 0.466;
  } else if (L > 0.00418) {
    flux = 10 ** (-0.072 + 0.3372 * log + 0.0866 * log * log);
    weber = 10 ** (-1.256 + 0.319 * log);
  } else {
    flux = 10 ** (0.028 + 0.173 * log);
    weber = 10 ** (-0.891 + 0.5275 * log + 0.0227 * log * log);
  }
  return 2.6 * (flux / size + weber) ** 2;
}

/** Adrian's age factor: how much higher thresholds are than at 23. */
export function ageFactor(age: number): number {
  const a = Math.max(23, Math.min(75, age));
  return a <= 64 ? (a - 19) ** 2 / 2160 + 0.99 : (a - 56.6) ** 2 / 116.3 + 1.43;
}

/** The eye sums light over about a degree, so a longer line is no easier to see. */
const summation = 60;
/**
 * The disc that's as easy to see as a `width` × `height` detail (minutes of
 * arc): the one with the same area, counting at most a degree each way.
 */
export function discOf(width: number, height: number): number {
  return Math.sqrt((4 / Math.PI) * Math.min(width, summation) * Math.min(height, summation));
}

/** A scale of luminance in just-noticeable steps, and back. */
export interface StepScale {
  /** Steps from black up to `luminance` (cd/m²). */
  steps: (luminance: number) => number;
  /** The luminance (cd/m²) that many steps up. */
  luminance: (steps: number) => number;
}

const lowest = 1e-6, highest = 2e5, samples = 520;
const scales = new Map<string, StepScale>();

/**
 * Luminance counted in just-noticeable steps for a detail `size` minutes of
 * arc across: each step is one detection threshold at that luminance, so the
 * difference between two luminances on this scale is how many thresholds
 * apart they are. It says whether a difference can be seen. How strong a
 * visible difference looks is `seenLightness`.
 */
export function stepScale(size: number, viewer: Pick<Viewer, "age" | "threshold">): StepScale {
  const key = `${size.toFixed(3)}|${viewer.age}|${viewer.threshold}`;
  const cached = scales.get(key);
  if (cached) return cached;
  const factor = ageFactor(viewer.age) * viewer.threshold;
  const threshold = (L: number) => factor * detectable(L, size);
  const span = Math.log(highest / lowest);
  const at = (i: number) => lowest * Math.exp((span * i) / (samples - 1));
  const table = new Float64Array(samples);
  table[0] = lowest / threshold(lowest);
  for (let i = 1; i < samples; i++) {
    // Simpson's rule on dL / threshold(L), in log luminance.
    const a = at(i - 1), b = at(i), m = Math.sqrt(a * b);
    table[i] = table[i - 1] + ((span / (samples - 1)) / 6) * (a / threshold(a) + (4 * m) / threshold(m) + b / threshold(b));
  }
  const scale: StepScale = {
    steps(luminance) {
      if (!(luminance > lowest)) return (Math.max(0, luminance) / lowest) * table[0];
      const position = Math.min(samples - 1, (Math.log(luminance / lowest) / span) * (samples - 1));
      const i = Math.min(samples - 2, Math.floor(position));
      return table[i] + (table[i + 1] - table[i]) * (position - i);
    },
    luminance(steps) {
      if (steps <= table[0]) return (Math.max(0, steps) / table[0]) * lowest;
      if (steps >= table[samples - 1]) return highest;
      let low = 0, high = samples - 1;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (table[middle] <= steps) low = middle;
        else high = middle;
      }
      return at(low + (steps - table[low]) / (table[high] - table[low]));
    },
  };
  if (scales.size >= 64) scales.clear();
  scales.set(key, scale);
  return scale;
}

/**
 * How light a luminance looks, in CIE L* points: 0 for no light at all, 116
 * for white. `light` is the luminance relative to white (0 to 1) and `veil`
 * the light lying over everything, white included, as a fraction of white.
 * It's L*'s cube root without the straight toe L* has below 0.9% of white:
 * here the veil is given, so nothing has to stand in for it. The difference
 * between two colors on this scale is how far apart they look.
 */
export function seenLightness(light: number, veil = 0): number {
  return 116 * Math.cbrt(Math.max(0, light + veil) / (1 + veil));
}

/**
 * Of the light a `width` × `height` detail (minutes of arc) adds to its
 * background, the share that still lands on its middle after the eye's optics
 * spread it: close to 1 for a fill, about a quarter for a one-pixel line.
 * `spread` is `rings(viewer)`.
 */
export function kept(width: number, height: number, spread: readonly Ring[]): number {
  const a = width / 120, b = height / 120;
  let share = 0;
  for (const ring of spread) {
    // The part of the ring that lies over the detail
    const from = Math.acos(Math.min(1, a / ring.theta)), to = Math.asin(Math.min(1, b / ring.theta));
    if (to > from) share += (ring.weight * (to - from)) / (Math.PI / 2);
  }
  return share;
}
