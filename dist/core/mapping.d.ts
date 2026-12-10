import { Triple } from './color';
import { Theme } from './theme';
/** The theme images are assumed to be in when no `source` is given: black to white. */
export declare const defaultSource: Theme;
export type Transform = (r: number, g: number, b: number) => Triple;
export declare const vividness: (L: number) => number;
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
export declare function frame(theme: Theme): Frame;
/** Express OKLab colors in a theme's ramp coordinates. */
export declare function decomposer(source: Frame): ([L, a, b]: Triple) => {
    t: number;
    i0: number;
    i1: number;
    w0: number;
    w1: number;
};
/**
 * How strongly, and with how much of the neutral ramp's tint, a kind of media
 * takes on the target theme, from its `images` (or `svgs`) settings. At tint 1
 * (the default), chroma is added on top of the neutral ramp, so a
 * yellow-tinted ramp turns blue skies teal. At 0, the tint fades out as colors
 * approach anchor saturation, keeping hues closer to the theme's anchors.
 */
export declare function settingsOf(target: Theme, media: "images" | "svgs"): {
    strength: number;
    tint: number;
};
/**
 * Map gamma-encoded sRGB channels (0–1) from the source theme into the target
 * theme. `before` runs on each color first, as a CSS color filter does.
 */
export declare function mapper(target: Theme, options: {
    source?: Theme;
    invert?: boolean;
}, media: "images" | "svgs", before?: Transform | null): Transform;
/**
 * Whether recoloring into `target` leaves every color as it is, to within
 * half an 8-bit step: its strength for this kind of media is 0, or its ramps
 * are the source's, as the default preset's are. Mounts show the originals
 * for such a theme instead of drawing copies of them. A theme `contrast`
 * below 1, which fades images and SVGs, isn't part of this.
 */
export declare function changesNothing(target: Theme, options?: {
    source?: Theme;
    invert?: boolean;
}, media?: "images" | "svgs"): boolean;
