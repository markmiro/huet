import { pageOfBoxes, uniformPage, viewing, type Detail } from "huet/viewing";
import type { Setup } from "./fit";

/*
  The matching test, as numbers. The eye check asks what can only just be
  seen. This asks what looks equally strong, well above that: a gray is moved
  until its difference from what it's on looks like another one's. The model
  predicts each match, and one of its settings is fitted to the first:

    a fill on black against     how much light the eye acts as if it   floor
    one on white                had over black, beyond the model's
                                stray light

  The rest are checks of the model, not fits. A fill in a black card inside
  white, against one on black, says how much of the white lands on the card:
  the model's answer comes from the eye's optics, and hardly moves with any
  one setting. The same fills with labels on them and a small square against
  a large block test what the model leaves out or assumes. Stripes against a
  plain gray say whether the screen shows near-black as sRGB says it should.

  Every answer is the gray's 8-bit channel value (17 is #111111).
*/

/** Sizes in CSS pixels. */
export const fill = { width: 96, height: 36 };
export const card = { width: 240, height: 140 };
export const block = { width: 240, height: 160 };
export const dot = { width: 8, height: 8 };
/** Where the small square and the large block sit: this far either side of the middle. */
export const aside = 170;

/** The fixed grays: the fill on white, the fill on black, and the lit lines of the stripes. */
export const fixed = { onWhite: 240, onBlack: 28, stripes: 27 };

export const trials = [
  { key: "shadow", name: "Stripes against a plain gray", flips: false, starts: [8, 30] },
  { key: "pages", name: "A fill on black, against one on white", flips: true, starts: [6, 44] },
  { key: "labels", name: "The same fills with labels", flips: true, starts: [6, 44] },
  { key: "card", name: "A fill in a black card inside white, against one on black", flips: true, starts: [16, 84] },
  { key: "small", name: "A small square, against a large block", flips: false, starts: [16, 84] },
] as const;
export type Trial = (typeof trials)[number];
export type TrialKey = Trial["key"];
/** The gray each trial was matched with, as a channel value. Fractions are averages of runs. */
export type Matched = Partial<Record<TrialKey, number>>;

/** Relative luminance of a gray with this channel value, which doesn't have to be whole. */
export const lightOf = (value: number) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** The channel value of a gray with this relative luminance, not rounded. */
export const valueOf = (light: number) => 255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055);
export const hexOf = (value: number) => {
  const pair = Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0");
  return `#${pair}${pair}${pair}`;
};

const onBlack: Omit<Detail, "color"> = { background: "#000000", ...fill };
const scenes = ({ display, room, viewer, screen }: Setup) => {
  const scene = { display: { ...display, pixels: screen.width }, room, viewer };
  return {
    white: viewing({ ...scene, page: uniformPage(1) }),
    black: viewing({ ...scene, page: uniformPage(0) }),
    inCard: viewing({
      ...scene,
      page: pageOfBoxes(
        [{ x: (screen.width - card.width) / 2, y: (screen.height - card.height) / 2, ...card, color: [0, 0, 0] }],
        screen,
        [1, 1, 1],
        128,
      ),
    }),
  };
};
/** How strong the fixed fill on black looks, in L* points. */
const referenceOnBlack = (black: ReturnType<typeof viewing>) => black.visibility({ color: hexOf(fixed.onBlack), ...onBlack }).strength;

/** The gray the model expects each trial to be matched with, as a channel value. */
export function predict(setup: Setup): Record<TrialKey, number> {
  const { white, black, inCard } = scenes(setup);
  // As strong as the fill on white
  const pages = valueOf(black.level(white.visibility({ color: hexOf(fixed.onWhite), background: "#ffffff", ...fill }).strength, onBlack));
  const left = 0.5 - aside / setup.screen.width, right = 0.5 + aside / setup.screen.width;
  const large = black.visibility({ color: hexOf(fixed.onBlack), background: "#000000", ...block, x: left }).strength;
  return {
    // Half the lines are lit, so the stripes give half their light.
    shadow: valueOf(lightOf(fixed.stripes) / 2),
    pages,
    // The model doesn't know about the labels.
    labels: pages,
    card: valueOf(inCard.level(referenceOnBlack(black), onBlack)),
    small: valueOf(black.level(large, { background: "#000000", ...dot, x: right })),
  };
}

/** A value of `x` between `low` and `high` where rising `f` crosses zero. */
const solve = (f: (x: number) => number, low: number, high: number) => {
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (f(mid) < 0) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
};

export interface Fit {
  /** `viewer.floor`: from the fill on black against the one on white. The setup's when that wasn't matched. */
  floor: number;
  fitted: boolean;
  /** What the fitted model expects for each trial. */
  predicted: Record<TrialKey, number>;
  /**
   * The light over black that the first match implies, as a fraction of
   * white, whatever its source: the model's stray light plus the floor.
   */
  veil: number | null;
  /**
   * The light over the black card that its match implies, the same way, and
   * what the fitted model has there.
   */
  card: { implied: number; model: number } | null;
}

/** The viewer that best explains `matched`, starting from `setup`. */
export function fit(matched: Matched, setup: Setup): Fit {
  let { floor } = setup.viewer;
  const at = (): Setup => ({ ...setup, viewer: { ...setup.viewer, floor } });
  const fitted = matched.pages !== undefined;
  if (fitted) {
    const off = (value: number) => {
      floor = value;
      return predict(at()).pages - matched.pages!;
    };
    // With no floor at all the model may still expect a lighter gray than was set: then the floor is 0.
    floor = off(0) >= 0 ? 0 : solve(off, 0, 0.5);
  }
  const { black, inCard } = scenes(at());
  let inside: Fit["card"] = null;
  if (matched.card !== undefined) {
    const reference = referenceOnBlack(black), light = lightOf(matched.card);
    // A black page in the dark on a screen that leaks nothing, so the only light over it is the floor: how much makes the matched gray look like the reference?
    const veiled = (veil: number) =>
      viewing({
        display: { ...setup.display, pixels: setup.screen.width, black: 0 },
        room: { ...setup.room, illuminance: 0 },
        viewer: { ...setup.viewer, floor: veil },
        page: uniformPage(0),
      }).level(reference, onBlack);
    inside = { implied: veiled(0) >= light ? 0 : solve((veil) => veiled(veil) - light, 0, 1), model: inCard.light(0).flare + floor };
  }
  return { floor, fitted, predicted: predict(at()), veil: fitted ? black.light(0).flare + floor : null, card: inside };
}

/**
 * What the stripes say about the screen. Half-lit stripes of #1b1b1b give
 * the light of #111111 on a screen that follows sRGB, and of #141414 on one
 * with a plain 2.2 gamma, which shows the darkest grays at about half the
 * light sRGB says.
 */
export function shadows(matched: number): "as sRGB says" | "darker than sRGB says" | "lighter than sRGB says" {
  const expected = valueOf(lightOf(fixed.stripes) / 2);
  return matched >= expected + 1.5 ? "darker than sRGB says" : matched <= expected - 1.5 ? "lighter than sRGB says" : "as sRGB says";
}
