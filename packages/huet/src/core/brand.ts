import chroma from "chroma-js";
import { fromOklab, maxChroma, rgb, toOklab, type Triple } from "./color";
import { stepper } from "./steps";
import { checkTheme, defaultColors, hues, neutralRampOf, rampOptionsOf, type Hue, type Theme } from "./theme";

/**
 * How far apart a brand fill and a signal fill must be, as distance in OKLab.
 * The closest two hues in any of Huet's hand-tuned presets are 0.079 apart.
 */
export const signalGap = 0.08;

/*
  Full protanopia and deuteranopia, for linear sRGB. Machado, Oliveira and
  Fernandes, "A Physiologically-based Model for Simulation of Color Vision
  Deficiency", IEEE TVCG 15(6), 2009, severity 1.0.
*/
const redGreenBlind: readonly (readonly Triple[])[] = [
  [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
];
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
/** A color as seen with normal vision, then with protanopia, then with deuteranopia, each in OKLab. */
function seen(hex: string): Triple[] {
  const from = rgb(hex).map(linear);
  return [toOklab(hex), ...redGreenBlind.map((matrix) => toOklab("#" + matrix.map((row) => {
    const v = row[0] * from[0] + row[1] * from[1] + row[2] * from[2];
    return Math.round(255 * gamma(Math.max(0, Math.min(1, v)))).toString(16).padStart(2, "0");
  }).join("")))];
}
const distance = (a: Triple, b: Triple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** How far apart two colors look with normal vision, protanopia and deuteranopia. */
export function colorGaps(a: string, b: string): Triple {
  const x = seen(a), y = seen(b);
  return [distance(x[0], y[0]), distance(x[1], y[1]), distance(x[2], y[2])];
}

/** OKLCH hues (degrees) that still read as each signal. A moved signal stays inside. */
const kept = { red: [5, 35], yellow: [70, 110], green: [140, 172] } as const;
/** How much darker or lighter a moved signal may get, in OKLab lightness. */
const maxShift = 0.14;

interface Move { color: string; cost: number }
/**
 * The colors `hue` may move to, with its share of the chroma sRGB allows, and
 * what each move costs. A darker red still says danger, while a pinker or
 * lighter one stops saying it, so darkening is the cheapest way to go. Without
 * `hueRamp` the solver sets every fill's lightness itself, so only hue can move.
 */
function movesOf(hue: keyof typeof kept, color: string, exact: boolean): Move[] {
  const [L, a, b] = toOklab(color);
  const own = Math.atan2(b, a), degrees = (own * 180) / Math.PI, chroma = Math.hypot(a, b);
  const share = Math.min(1, chroma / Math.max(1e-6, maxChroma(L, own)));
  const from = Math.min(degrees, kept[hue][0]), to = Math.max(degrees, kept[hue][1]);
  const result: Move[] = [{ color, cost: 0 }];
  const most = exact ? maxShift : 0;
  // Out from its own hue in both directions, so that hue itself is always tried
  for (let turn = Math.ceil((from - degrees) / 2) * 2; turn <= to - degrees; turn += 2)
    for (let shift = -most; shift <= most + 1e-9; shift += 0.02) {
      const angle = own + (turn * Math.PI) / 180, l = L + shift, c = share * maxChroma(l, angle);
      const turned = 2 * chroma * Math.abs(Math.sin((turn * Math.PI) / 360));
      result.push({
        color: fromOklab([l, c * Math.cos(angle), c * Math.sin(angle)]),
        cost: Math.abs(shift) * (shift > 0 ? 2 : 1) + turned * 5,
      });
    }
  return result;
}

/**
 * `theme` with `brand` as its brand color, and its red, yellow and green kept
 * apart from it. A signal whose fill looks too much like the brand's (closer
 * than `signalGap`) gets darker, or shifts its hue where that isn't enough,
 * until the two differ, with red-green color blindness too. Themes without
 * `hueRamp` can only shift the hue, so there a red turns toward rose instead.
 * The brand never moves, and neither does a signal that's already clear of it.
 *
 * The result is a plain theme, so you can look at what moved, change it or
 * save it. Always start from the original theme: a second brand on top of the
 * first keeps the first one's moves.
 *
 * It compares fills. Text can't be kept apart by color, since every hue aims
 * for the same contrast: give links an underline and errors an icon.
 */
export function withBrand(theme: Theme, brand: string): Theme {
  const result: Theme = { ...theme, colors: { ...theme.colors, brand } };
  checkTheme(result);
  const hex = chroma(brand).hex("rgb");
  const { custom, stops, colorModel, ramp } = neutralRampOf(rampOptionsOf(theme));
  const colors: Record<Hue, string> = { ...defaultColors, ...theme.colors };
  /** Each color's full-strength fill on the light page and the dark one. */
  const fillsOf = (candidates: readonly string[]) => {
    const steps = stepper({
      neutral: stops,
      colorModel: custom ? colorModel : "lab",
      // Any names do: the solver only looks its colors up by them
      colors: Object.fromEntries([...candidates.entries(), ["brand", hex]]),
      signalLightness: theme.signalLightness,
      hueRamp: theme.hueRamp,
    });
    const pages = [1, 0].map((background) => steps.surfaceOf(ramp(background)));
    const fill = (name: string) => pages.map((page) => seen(steps.step(page, 100, name as Hue).hex));
    return { brand: fill("brand"), of: (index: number) => fill(String(index)) };
  };
  const gaps = (a: Triple[][], b: Triple[][]) => a.flatMap((page, i) => page.map((lab, vision) => distance(lab, b[i][vision])));
  /** The closest two fills come on either page, with normal vision only. */
  const plainGap = (a: Triple[][], b: Triple[][]) => Math.min(...a.map((page, i) => distance(page[0], b[i][0])));

  for (const hue of ["red", "yellow", "green"] as const) {
    const moves = movesOf(hue, colors[hue], !!theme.hueRamp), others = hues.filter((x) => x !== hue);
    const fills = fillsOf([...moves.map((x) => x.color), ...others.map((x) => colors[x])]);
    const own = fills.of(0);
    if (plainGap(own, fills.brand) >= signalGap) continue;
    // Not at the cost of the other hues: stay as clear of them as it was, up to the same gap
    const rest = others.map((_, i) => {
      const other = fills.of(moves.length + i);
      return { other, atLeast: Math.min(signalGap, plainGap(own, other)) };
    });
    const options = moves.flatMap(({ color, cost }, i) => {
      const fill = fills.of(i);
      if (rest.some(({ other, atLeast }) => plainGap(fill, other) < atLeast - 1e-9)) return [];
      return [{ color, gap: Math.min(signalGap, ...gaps(fill, fills.brand)), cost }];
    });
    // The least move that gets there, or that gets about as far as any
    const reach = Math.max(...options.map((x) => x.gap)) - 0.003;
    colors[hue] = options.filter((x) => x.gap >= Math.min(reach, signalGap)).sort((a, b) => a.cost - b.cost)[0].color;
    result.colors = { ...result.colors, [hue]: colors[hue] };
  }
  return result;
}
