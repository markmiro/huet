import { Theme } from './theme';
export type MediaKind = "images" | "svgs" | "videos" | "iframes";
interface Reading {
    /**
     * Same-origin paths that serve another origin's files, as `{ "/proxy/cdn": "https://cdn.example.com" }`,
     * for hosts without CORS headers. Huet reads an image's or video's pixels through the
     * matching path; files from other origins are read as they are.
     */
    proxies?: Readonly<Record<string, string>>;
    /**
     * Where Huet can read an image's or video's pixels, given its absolute URL,
     * or null to keep the original. For cases `proxies` can't express; pass one
     * or the other.
     */
    readableUrl?: (src: string) => string | null;
}
interface Mapping {
    /** Flip lightness, for UI screenshots shown in an opposite-polarity theme. */
    invert?: boolean;
    /** The theme the media are assumed to be in. Defaults to black to white with Huet's hues. */
    source?: Theme;
}
export interface MediaImagesOptions extends Reading, Mapping {
    /** Defaults to `img[data-huet-recolor], [data-huet-recolor] img`. */
    selector?: string;
    hoverOriginal?: boolean;
    lutSize?: number;
    renderer?: "gpu" | "cpu";
}
export interface MediaSvgsOptions extends Mapping {
    /** Defaults to `svg[data-huet-recolor], [data-huet-recolor] svg`. */
    selector?: string;
}
export interface MediaVideosOptions extends Reading, Mapping {
    /** Defaults to `video[data-huet-recolor], [data-huet-recolor] video`. */
    selector?: string;
    hoverOriginal?: boolean;
    lutSize?: number;
}
export interface MediaIframesOptions {
    /** Defaults to `iframe[data-huet-recolor], [data-huet-recolor] iframe`. */
    selector?: string;
    hoverOriginal?: boolean;
    source?: Theme;
}
export interface RecolorMediaOptions extends Reading, Mapping {
    /**
     * Show the original while the pointer is over an image, video or iframe.
     * Defaults to true: a video's native controls and an iframe's content are
     * only usable that way. SVGs don't have it.
     */
    hoverOriginal?: boolean;
    /** Lattice size of the lookup table images and videos use. Defaults to 17. */
    lutSize?: number;
    /** How images are drawn: `"gpu"` (the default, with a CPU fallback) or `"cpu"`. */
    renderer?: "gpu" | "cpu";
    /** Each kind is on by default. `false` turns it off; an object turns it on with its own options. */
    images?: boolean | MediaImagesOptions;
    svgs?: boolean | MediaSvgsOptions;
    videos?: boolean | MediaVideosOptions;
    iframes?: boolean | MediaIframesOptions;
}
export interface MediaHandle {
    /**
     * Resolves once the code for each kind on the page has loaded, if it's
     * needed, and every kind that's mounted is ready: images and video posters
     * recolored, including those outside the viewport, and SVG updates applied.
     * A kind still waiting for its first element isn't waited on. Rejects if a
     * kind's code couldn't load.
     */
    ready(): Promise<void>;
    /** Put every original back and stop watching the page. A later `recolorMedia` call starts over. */
    destroy(): void;
}
/**
 * Recolor the images, inline SVGs, videos and iframes under `root` into a
 * theme, and keep them recolored as the page changes. Call it again, with the
 * same root, for each new theme or set of options: the latest call wins, so
 * there's no mount to keep and no update to branch on. Media are picked by
 * the `data-huet-recolor` attribute, on the element or on a wrapper, unless a
 * kind's `selector` says otherwise.
 *
 * A theme that changes nothing for a kind of media, such as the default ramps
 * or a strength of 0, shows its originals. Each kind's recoloring code loads
 * on its own, the first time a theme changes that kind and `root` has one of
 * its elements; until then, a kind that's waiting watches `root` for its
 * first element, by the `data-huet-recolor`, `class` and `id` attributes and
 * by elements being added.
 *
 * Every kind is on by default; `false` turns one off, which puts its originals
 * back. `hoverOriginal` is on by default. Options are checked on every call,
 * before anything on the page changes: unknown names, `proxies` together with
 * `readableUrl`, and roots that overlap another `recolorMedia` root throw.
 *
 * The first call also removes `data-huet-media-pending` from `<html>`, which
 * `huet/media.css` uses to hide media until a script takes them over: once
 * the code for the kinds on the page has loaded, or straight away when none
 * is needed.
 */
export declare function recolorMedia(root: ParentNode & Node, theme: Theme, options?: RecolorMediaOptions): MediaHandle;
export {};
