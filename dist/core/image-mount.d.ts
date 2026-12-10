import { ImageOptions } from './raster';
import { Theme } from './theme';
export interface MountImagesOptions extends ImageOptions {
    /**
     * Which images to recolor. Defaults to `img[data-huet-recolor], [data-huet-recolor] img`:
     * marked images, and every image inside a marked element.
     */
    selector?: string;
    /** Show the original image while the pointer is over it. */
    hoverOriginal?: boolean;
    /**
     * Where Huet can read an image's pixels, given its absolute URL: the URL
     * itself, another one, such as your own origin's proxy for a host without
     * CORS headers, or null when there's no way to read it, which keeps the
     * original. Another URL is fetched with `crossOrigin = "anonymous"`, and the
     * `<img>` keeps its own `src`. Defaults to the URL itself.
     */
    readableUrl?: (src: string) => string | null;
}
/**
 * Recolor matching `<img>` elements under `root` into a theme, and keep them
 * recolored as images are added, change `src`, or the theme is updated.
 * Each image is drawn into a `<canvas>` laid over its content box, like a
 * video's, inside its border and padding, with the same rounded corners,
 * `object-fit` and `object-position`. The `<img>` stays in the page as it
 * was, with its `src`, `srcset`, attributes and listeners, so galleries,
 * lightboxes and screen readers still see it, and it keeps its border,
 * background and shadow; only its own pixels are moved out of view. The
 * canvas ignores the pointer, so clicks and hovers reach the `<img>`.
 * New originals stay hidden until their recolored copy is ready to paint.
 * Theme updates redraw once per frame, and images far outside the viewport
 * are redrawn when they scroll near it. `destroy` removes the canvases.
 *
 * Color functions of a CSS `filter` on the image, such as `grayscale(1)`, are
 * applied before recoloring, and the canvas takes on the rest of the filter,
 * such as `blur()`. Color filters on ancestors that wrap only recolored
 * images are folded in too, and lifted while the copies show, since they
 * would otherwise wash out the theme. A color filter on an ancestor that also
 * shows other content can't be lifted, so it's reported as an error, once
 * per image. Like a video's canvas, the copy follows the image's size and
 * place but not a `transform` on the image itself.
 *
 * A theme `contrast` below 1 fades the recolored copies toward what's behind
 * them, as it fades the page's colors, so at 0 they're gone.
 *
 * A theme that changes nothing for images, at `images.strength` 0 or with the
 * source's own ramps, and doesn't fade them, draws no canvases: each image
 * shows as it is, with `data-huet-recolored="original"`, until an update
 * brings a theme that changes something. The original keeps showing until
 * its recolored copy is ready.
 */
export declare function mountImages(root: ParentNode & Node, theme: Theme, options?: MountImagesOptions): {
    /** Recolor every image into a new theme, optionally with new options. */
    update(next: Theme, nextOptions?: ImageOptions): void;
    /**
     * Resolves once every image queued so far has been recolored, including
     * images outside the viewport, which this draws right away.
     */
    ready(): Promise<void>;
    destroy(): void;
};
