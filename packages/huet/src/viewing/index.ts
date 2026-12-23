import { fromOklab, luminance, toOklab } from "../core/color";
import { discOf, rings, stepScale, type Ring, type Viewer } from "./eye";
import { meanLight, uniformPage, type Page } from "./page";

/*
  huet/viewing: how visible a detail on a page really is, given the screen, the
  room, the page's own light and the eye, and the color that makes up for what
  they take away. docs/viewing-light.md has the reasoning and the sources.

  Light adds up, so the model is a sum. At the spot you look at, the eye gets
  the surface's own light, plus light from elsewhere that lands on the same
  spot of the retina:

    the panel's leak      a black pixel isn't quite black
    the room, off glass   room light the screen reflects
    the page, in the eye  the rest of the page, scattered inside the eye
    the room, in the eye  the room around the screen, scattered the same way

  That extra light is the same for a detail and for its background, so it
  shrinks the difference between them. Visibility is then counted in
  just-noticeable steps: detection thresholds at the luminance the eye ends up
  with.
*/

export type { Viewer, Ring, StepScale } from "./eye";
export { glareSpread, rings, detectable, ageFactor, discOf, stepScale } from "./eye";
export type { Page, Box } from "./page";
export { uniformPage, meanLight, pageOfBoxes, pageOfPixels, pageOfElement } from "./page";

/** A screen at its current brightness. */
export interface Display {
  /** The lit area, in meters. */
  width: number;
  height: number;
  /** CSS pixels across the screen, to turn a detail's size into an angle. */
  pixels: number;
  /** Luminance of white at the current brightness, in cd/m² (nits). */
  white: number;
  /** The light a black pixel leaks, as a fraction of white: 1 / contrast ratio. */
  black: number;
  /** Of the light falling on the glass, the share it scatters back in every direction. */
  diffuse: number;
  /** The share it mirrors: you see a faint image of what's behind you. */
  specular: number;
}

/** The light around the screen. */
export interface Room {
  /** Light falling on the screen, in lux. */
  illuminance: number;
  /** Reflectance of what the eye sees around the screen (walls, desk), from 0 to 1. Its luminance is this × illuminance / π. */
  surround: number;
  /**
   * What the glass mirrors, as a multiple of a white surface under the room's
   * light: 0 for black cloth behind you, about 0.5 for a wall, 1 for a white
   * wall or an overcast sky, and more for a window or a lamp.
   */
  behind: number;
}

/** The viewing conditions colors were chosen for: what `compensate` restores. */
export interface Reference {
  /** Luminance of white, in cd/m². */
  white: number;
  /** Extra light on every color, as a fraction of white. */
  flare: number;
}

export interface Scene {
  display: Display;
  room: Room;
  viewer: Viewer;
  /** What the screen shows. Defaults to an all-white page. */
  page?: Page;
  /** Defaults to `srgbReference`. */
  reference?: Reference;
}

/** Something on the page to see: two colors, a size and a place. */
export interface Detail {
  /** The detail's color, as an opaque hex. */
  color: string;
  /** The color it sits on. */
  background: string;
  /** Its size in CSS pixels. A hairline is 1 × its length. */
  width: number;
  height: number;
  /** Where it is on the page, from 0 (left, top) to 1 (right, bottom). Defaults to the middle. */
  x?: number;
  y?: number;
}

/** Where the light at one spot comes from, in cd/m². The parts sum to `total`. */
export interface Light {
  /** The surface's own light. */
  surface: number;
  /** The panel's leak: what a black pixel still emits. */
  leak: number;
  /** Room light reflected off the glass. */
  reflected: number;
  /**
   * The rest of the page, scattered inside the eye. Negative on a surface
   * that's brighter than what's around it, which loses more light than it gains.
   */
  pageGlare: number;
  /** The room around the screen, scattered inside the eye. */
  roomGlare: number;
  total: number;
  /** Everything but the surface's own light, as a fraction of white: the "flare" at this spot. */
  flare: number;
  /** The luminance the eye is adapted to here: `total`, or more with `viewer.carryover`. */
  adapted: number;
}

export interface Visibility {
  /** Just-noticeable steps between the detail and its background, as seen. Under 1 it can't be seen. */
  steps: number;
  /** The same count under the reference conditions: what the colors were chosen to give. */
  intended: number;
  /** Where the light at the detail comes from. */
  light: Light;
  /** The detail's size as the eye sees it: the equivalent disc, in minutes of arc. */
  size: number;
}

export interface Compensation extends Visibility {
  /** The detail's color, moved away from its background until it's as visible as intended. */
  color: string;
  /** False when even black or white isn't enough. `color` is then the closest there is. */
  restored: boolean;
}

/** The 16-inch MacBook Pro's Liquid Retina XDR at full SDR brightness. Sources in docs/viewing-light.md. */
export const macBookPro16 = Object.freeze({
  // 3456 × 2234 pixels at 254 per inch
  width: 0.3456,
  height: 0.2234,
  // "Looks like 1728 × 1117", the default scaling
  pixels: 1728,
  // SDR brightness: 500 nits (2021 and early 2023), 600 (late 2023), up to 1000 outdoors (2024)
  white: 500,
  // 1,000,000:1
  black: 1e-6,
  // RTINGS, 2021 model: 1.91% total, of which 0.18% is scattered
  diffuse: 0.0018,
  specular: 0.0173,
  /** The dimmest and brightest SDR white, in cd/m². */
  dimmest: 4,
  brightest: 500,
}) satisfies Display;

/** Rooms from pitch black to direct sun. Illuminance is at the screen, and typical: see docs/viewing-light.md. */
export const rooms = Object.freeze({
  "pitch black": { illuminance: 0, surround: 0.3, behind: 0.5 },
  dim: { illuminance: 30, surround: 0.3, behind: 0.5 },
  "lit room": { illuminance: 150, surround: 0.3, behind: 0.5 },
  "bright office": { illuminance: 500, surround: 0.3, behind: 0.5 },
  "outside, shade": { illuminance: 10000, surround: 0.3, behind: 1 },
  "outside, sun": { illuminance: 60000, surround: 0.3, behind: 1 },
}) satisfies Record<string, Room>;

/** A 35-year-old with brown eyes, half a meter from the screen. */
export const typicalViewer: Viewer = Object.freeze({ distance: 0.5, age: 35, pigment: 0.5, scatter: 1, threshold: 1, carryover: 0 });

/** sRGB's reference viewing conditions (IEC 61966-2-1): an 80 cd/m² display with 1% viewing flare. */
export const srgbReference: Reference = Object.freeze({ white: 80, flare: 0.01 });

/**
 * A guess at what automatic brightness picks for a room, in cd/m². Apple
 * doesn't publish its curve. This one is 40 nits in the dark, about 280 in a
 * 500 lux office, and full brightness from about 2000 lux.
 */
export function autoBrightness(illuminance: number, { dimmest = 4, brightest = 500 } = {}): number {
  return Math.max(dimmest, Math.min(brightest, 40 + 10.7 * Math.sqrt(Math.max(0, illuminance))));
}

const azimuths = 24;
const turn = Array.from({ length: azimuths * 2 }, (_, i) => [Math.cos((Math.PI * i) / azimuths), Math.sin((Math.PI * i) / azimuths)]);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/**
 * The viewing model for one scene. `light` is where the light at a spot
 * comes from, `visibility` how many just-noticeable steps a detail is from
 * its background, `faintest` the smallest difference that shows, and
 * `compensate` the color that brings a detail back to what was intended.
 */
export function viewing(scene: Scene) {
  const { display, room, viewer } = scene;
  const page = scene.page ?? uniformPage(1);
  const reference = scene.reference ?? srgbReference;
  const spread: Ring[] = rings(viewer);
  const emitted = (light: number) => display.white * (1 - display.black) * light;
  const leak = display.white * display.black;
  const glass = ((display.diffuse + display.specular * room.behind) * room.illuminance) / Math.PI;
  const surround = (room.surround * room.illuminance) / Math.PI;
  const { distance } = viewer;
  /** Half a page cell's diagonal, in meters. Closer than this to the spot, the page is the surface itself. */
  const cell = Math.hypot(display.width / page.columns, display.height / page.rows) / 2;

  /** Light gathered by the eye when it looks at a spot of the page whose own relative luminance is `own`. */
  const gather = (x: number, y: number, own: number) => {
    // The eye is at (0, 0, distance), facing the middle of the screen at z = 0.
    const px = (x - 0.5) * display.width, py = (y - 0.5) * display.height;
    const reach = Math.hypot(px, py, distance);
    const wx = px / reach, wy = py / reach, wz = -distance / reach;
    // Two directions across the line of sight
    const un = Math.hypot(wz, wx) || 1;
    const ux = -wz / un, uz = wx / un;
    const vx = wy * uz, vy = wz * ux - wx * uz, vz = -wy * ux;
    // A coarse page still has the surface's own color only close by: within half a degree.
    const near = Math.min(0.5, (Math.atan(cell / reach) * 180) / Math.PI);
    let fromPage = 0, onScreen = 0;
    spread.forEach((ring, index) => {
      if (ring.outer <= near) {
        fromPage += ring.weight * own;
        onScreen += ring.weight;
        return;
      }
      const sin = Math.sin((ring.theta * Math.PI) / 180), cos = Math.cos((ring.theta * Math.PI) / 180);
      let sum = 0, hits = 0;
      for (let k = 0; k < azimuths; k++) {
        // Alternate rings start half a step round, so their samples don't line up.
        const [c, s] = turn[k * 2 + (index & 1)];
        const dx = cos * wx + sin * (c * ux + s * vx);
        const dy = cos * wy + sin * (s * vy);
        const dz = cos * wz + sin * (c * uz + s * vz);
        if (dz > -1e-6) continue;
        const t = distance / -dz;
        const column = Math.floor(((dx * t) / display.width + 0.5) * page.columns);
        const row = Math.floor(((dy * t) / display.height + 0.5) * page.rows);
        if (column < 0 || column >= page.columns || row < 0 || row >= page.rows) continue;
        sum += page.light[row * page.columns + column];
        hits++;
      }
      fromPage += (ring.weight * sum) / azimuths;
      onScreen += (ring.weight * hits) / azimuths;
    });
    return { fromPage, onScreen };
  };

  const middle = gather(0.5, 0.5, meanLight(page));
  /** The luminance the eye is adapted to over the page as a whole. */
  const anchor = emitted(meanLight(page)) + middle.onScreen * (leak + glass) + (1 - middle.onScreen) * surround;

  /** Where the light at (`x`, `y`) comes from, on a surface colored `background` (a hex, or its relative luminance). */
  function light(background: string | number, x = 0.5, y = 0.5): Light {
    const own = typeof background === "number" ? background : luminance(background);
    const { fromPage, onScreen } = gather(x, y, own);
    const surface = emitted(own);
    const parts = {
      surface,
      leak: onScreen * leak,
      reflected: onScreen * glass,
      pageGlare: emitted(fromPage) - surface,
      roomGlare: (1 - onScreen) * surround,
    };
    const total = parts.surface + parts.leak + parts.reflected + parts.pageGlare + parts.roomGlare;
    const adapted = viewer.carryover > 0 && total < anchor ? total * (anchor / total) ** viewer.carryover : total;
    return { ...parts, total, flare: (total - surface) / display.white, adapted };
  }

  /** The detail as the eye sees it: its disc, in minutes of arc. */
  const sizeOf = ({ width, height, x = 0.5, y = 0.5 }: Pick<Detail, "width" | "height" | "x" | "y">) => {
    const reach = Math.hypot((x - 0.5) * display.width, (y - 0.5) * display.height, distance);
    const arcmin = (pixels: number) => (Math.atan(((pixels / display.pixels) * display.width) / reach) * 180 * 60) / Math.PI;
    return discOf(arcmin(width), arcmin(height));
  };

  /** Steps between a detail of relative luminance `color` and the surface it's on, whose light is `at`. */
  const measure = (color: number, at: Light, size: number) => {
    const scale = stepScale(size, viewer, anchor);
    return Math.abs(scale.steps(emitted(color) + at.total - at.surface) - scale.steps(at.total));
  };
  /** Steps between two relative luminances under the reference conditions. */
  const intendedSteps = (color: number, background: number, size: number) => {
    const scale = stepScale(size, { ...viewer, carryover: 0 }, 0);
    return Math.abs(
      scale.steps(reference.white * (color + reference.flare)) - scale.steps(reference.white * (background + reference.flare)),
    );
  };

  /** How visible `detail` is here, and how visible it was meant to be. */
  function visibility(detail: Detail): Visibility {
    const color = luminance(detail.color), background = luminance(detail.background);
    const at = light(background, detail.x, detail.y), size = sizeOf(detail);
    return { steps: measure(color, at, size), intended: intendedSteps(color, background, size), light: at, size };
  }

  /**
   * The faintest detail that shows on `background` here: how far its relative
   * luminance (0 to 1) has to be from the background's to be one step away.
   * `lighter` picks the side. It's finer than hex colors are, for working
   * out what to look for in a test.
   */
  function faintest(background: string | number, at: Pick<Detail, "width" | "height" | "x" | "y">, lighter = true): number {
    const seen = light(background, at.x, at.y);
    const scale = stepScale(sizeOf(at), viewer, anchor);
    const edge = scale.luminance(Math.max(0, scale.steps(seen.total) + (lighter ? 1 : -1)));
    return Math.abs(edge - seen.total) / (display.white * (1 - display.black));
  }

  /**
   * The detail's color, moved further from its background (keeping its hue)
   * until it's as many steps away as intended. A detail that's already at
   * least that visible keeps its color. `share` asks for that share of the
   * intended steps instead of all of them.
   */
  function compensate(detail: Detail, share = 1): Compensation {
    const seen = visibility(detail), goal = seen.intended * share;
    if (seen.steps >= goal) return { ...seen, color: detail.color, restored: true };
    const color = luminance(detail.color), background = luminance(detail.background);
    const lighter = color >= background;
    const veil = seen.light.total - seen.light.surface;
    const scale = stepScale(seen.size, viewer, anchor);
    const base = scale.steps(seen.light.total);
    // The luminance that many steps from the background, as the relative luminance the pixel must have
    const target = clamp(
      (scale.luminance(Math.max(0, base + (lighter ? goal : -goal))) - veil) / (display.white * (1 - display.black)),
    );
    // Same hue and chroma, at the OKLab lightness whose luminance is the target
    const [, tintA, tintB] = toOklab(detail.color);
    // A gray stays exactly gray.
    const [a, b] = Math.hypot(tintA, tintB) < 1e-4 ? [0, 0] : [tintA, tintB];
    let low = 0, high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (luminance(fromOklab([mid, a, b])) < target) low = mid;
      else high = mid;
    }
    // Of the two colors around the target, the one that's far enough, if either is
    const candidates = [fromOklab([high, a, b]), fromOklab([low, a, b])];
    if (!lighter) candidates.reverse();
    let best = candidates[0], bestSteps = measure(luminance(best), seen.light, seen.size);
    if (bestSteps < goal) {
      const other = measure(luminance(candidates[1]), seen.light, seen.size);
      if (other > bestSteps) [best, bestSteps] = [candidates[1], other];
    }
    return { ...seen, steps: bestSteps, color: best, restored: bestSteps >= goal * 0.98 };
  }

  return { light, visibility, faintest, compensate, anchor };
}

export type Viewing = ReturnType<typeof viewing>;

/** The size, in CSS pixels, of what each kind of color paints: an area, a letter's stroke, a hairline. */
const kinds = { fill: [64, 32], text: [1.5, 8], line: [1, 200] } as const;

/**
 * For `mountTheme` and `themeCss`'s `viewing` option: a function that moves
 * each of a theme's colors away from the surface it's on until it's as
 * visible in `scene` as it was meant to be. Where the screen can't show that
 * much (white on black outdoors is fewer steps than it was meant to be),
 * every color gets the same share of what it was meant to have, so a theme's
 * colors stay apart and in order instead of all ending up white.
 *
 * A theme doesn't know where on the page each of its surfaces is, so each
 * background is judged at one spot: `at`, or else a spot where the page is
 * about as light as that background, with the median stray light of such
 * spots. Give the scene the page being shown: `uniformPage` of the page
 * background's relative luminance, or `pageOfElement(document.body)`.
 */
export function compensator(scene: Scene, at?: { x: number; y: number }) {
  const model = viewing(scene);
  const page = scene.page ?? uniformPage(1);
  const cellCount = page.light.length;
  const places = new Map<string, { x: number; y: number }>();
  /** Where colors on `background` are judged. */
  const placeOf = (background: string) => {
    let place = at ?? places.get(background);
    if (!place) {
      const own = luminance(background), tone = Math.cbrt(own);
      // The cells most like this background by lightness: the nearest 2%, and five of those, spread across the page
      const unlike = Float32Array.from(page.light, (light) => Math.abs(Math.cbrt(light) - tone));
      const likely = Array.from(unlike.keys())
        .sort((a, b) => unlike[a] - unlike[b] || a - b)
        .slice(0, Math.max(1, Math.ceil(cellCount / 50)))
        .sort((a, b) => a - b);
      const picks = likely.length <= 5 ? likely : [0.1, 0.3, 0.5, 0.7, 0.9].map((share) => likely[Math.floor(share * likely.length)]);
      const spots = picks
        .map((cell) => {
          const x = ((cell % page.columns) + 0.5) / page.columns, y = (Math.floor(cell / page.columns) + 0.5) / page.rows;
          return { x, y, flare: model.light(own, x, y).flare };
        })
        .sort((a, b) => a.flare - b.flare);
      place = spots[spots.length >> 1];
      places.set(background, place);
    }
    return place;
  };
  const known = new Map<string, string>();
  return (color: string, background: string, kind: keyof typeof kinds = "fill"): string => {
    const key = `${color}|${background}|${kind}`;
    let result = known.get(key);
    if (result === undefined) {
      const [width, height] = kinds[kind];
      const detail = { color: hex6(color), background: hex6(background), width, height, ...placeOf(hex6(background)) };
      result = color;
      if (detail.color !== detail.background) {
        // The most this background can show, on the detail's side of it, against the most it was meant to
        const end = luminance(detail.color) >= luminance(detail.background) ? "#ffffff" : "#000000";
        const most = model.visibility({ ...detail, color: end });
        result = model.compensate(detail, Math.min(1, most.steps / most.intended)).color;
      }
      if (known.size >= 4096) known.clear();
      known.set(key, result);
    }
    return result;
  };
}
/** `#abc` as `#aabbcc`. */
const hex6 = (hex: string) => (hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex);
