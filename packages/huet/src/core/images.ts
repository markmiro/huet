import { colorFilter, dropFilter, filtersOver, liftFilter, pageFilter, reportStuck } from "./filters";
import { overlay, type Overlay } from "./overlay";
import { gpuRecolor, lutFor, type ImageOptions } from "./raster";
import { applyLut, changesNothing, recolorer } from "./recolor";
import type { Theme } from "./theme";

export {
  applyLut,
  applyTransform,
  buildLut,
  changesNothing,
  coordinatesOf,
  rampColor,
  recolorer,
  toCube,
} from "./recolor";
export type { Coordinates, RecolorOptions, Transform } from "./recolor";
export { GpuRecolor } from "./gpu";
export { mountSvgs, type MountSvgsOptions } from "./svgs";
export { mountVideos, type MountVideosOptions } from "./videos";
export { blendLayers, mountIframes, type BlendLayers, type MountIframesOptions } from "./iframes";
export type { ImageOptions } from "./raster";

/** True when the `"gpu"` renderer can use WebGL2 in this browser. */
export const hasGpu = () => gpuRecolor() !== null;

type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap;
const sizeOf = (source: Source) =>
  source instanceof HTMLImageElement
    ? [source.naturalWidth, source.naturalHeight]
    : source instanceof HTMLVideoElement
      ? [source.videoWidth, source.videoHeight]
      : [source.width, source.height];

/**
 * Draw a decoded image, or a video's current frame, through a theme into a
 * canvas (a new one unless `out` is given), on the GPU when WebGL2 is
 * available unless `renderer: "cpu"`. Cross-origin sources need CORS headers
 * and `crossOrigin` set, or the browser refuses to read them.
 */
export function recolorImage(
  source: Source,
  theme: Theme,
  options: ImageOptions = {},
  out = document.createElement("canvas"),
): HTMLCanvasElement {
  const [width, height] = sizeOf(source);
  const { renderer: preferred = "gpu", ...lutOptions } = options;
  const size = lutOptions.lutSize ?? 17;
  const lut = lutFor(theme, lutOptions);
  const renderer = preferred === "gpu" ? gpuRecolor() : null;
  if (renderer) {
    renderer.setLut(lut, size);
    renderer.render(source, out, width, height);
    return out;
  }
  // Resizing a canvas reallocates it, even to the same size.
  if (out.width !== width) out.width = width;
  if (out.height !== height) out.height = height;
  const context = out.getContext("2d", { willReadFrequently: true })!;
  context.clearRect(0, 0, width, height);
  context.drawImage(source, 0, 0);
  const pixels = context.getImageData(0, 0, width, height);
  applyLut(pixels.data, lut, size);
  context.putImageData(pixels, 0, 0);
  return out;
}

/** Scale a canvas's alpha by `opacity`, as `opacity` would, without touching the page's styles. */
function fadeCanvas(canvas: HTMLCanvasElement, opacity: number) {
  if (opacity >= 1) return;
  const context = canvas.getContext("2d")!;
  context.save();
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = `rgba(0, 0, 0, ${opacity})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.restore();
}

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

interface Entry {
  /** The decoded original, once the `<img>` has loaded it. */
  image?: HTMLImageElement;
  /** Shows the recolored pixels over the `<img>`, and the layer that places it. */
  canvas?: HTMLCanvasElement;
  layer?: Overlay;
  /** Whether the canvas holds the current original, drawn at some version. */
  ready: boolean;
  /** The theme and options version the canvas was last drawn with. */
  drawn: number;
  failed: boolean;
  hovering: boolean;
  /** The original was showing, as it does while the theme changes nothing, so it stays until the first draw. */
  holding: boolean;
  /** Whether the `<img>` is near the viewport. */
  near: boolean;
  generation: number;
  /** The inline styles this mount overrode on the `<img>`, to put back. */
  saved: Map<string, [string, string]>;
  /** Color filters on ancestors, folded into the canvas, with the element that sets each one; lifted while the canvas shows. */
  filters: { el: Element; filter: string }[];
  /** The rest of the image's own filter (`blur()`, `drop-shadow()`, …), which the canvas takes on. */
  filter: string;
  listeners: [string, EventListener][];
}

/** A theme that leaves images as they are: one that maps no color, and doesn't fade them. */
const isOff = (theme: Theme, options: ImageOptions) =>
  changesNothing(theme, options) && !((theme.contrast ?? 1) < 1);

/** Paints the image's content far outside its box, which clips it, so only its border, background and shadow show. */
const away = "-100000px -100000px";
/** What the canvas takes from the `<img>`'s computed style, as the page sets it, so it draws the same way. */
const copied = ["object-fit", "object-position", "opacity", "image-rendering", "visibility"] as const;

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
export function mountImages(
  root: ParentNode & Node,
  theme: Theme,
  options: MountImagesOptions = {},
) {
  const {
    selector = "img[data-huet-recolor], [data-huet-recolor] img",
    hoverOriginal = false,
    readableUrl,
    ...recolor
  } = options;
  let target = theme,
    settings: ImageOptions = recolor,
    version = 0,
    frame: number | undefined,
    off = isOff(theme, recolor),
    disposed = false;
  // Check the theme and settings now, so a bad one throws here rather than at the first frame.
  recolorer(theme, recolor);
  const entries = new Map<HTMLImageElement, Entry>();
  const canvases = new Map<HTMLCanvasElement, HTMLImageElement>();
  /** Images shown as they are, while the theme changes nothing. */
  const originals = new Set<HTMLImageElement>();
  const sources = new Map<string, Promise<HTMLImageElement>>();
  const reported = new WeakMap<Element, Set<Element>>();
  const isMedia = (el: Element) =>
    entries.has(el as HTMLImageElement) || canvases.has(el as HTMLCanvasElement);
  let pending = new Set<Promise<void>>();

  const load = (src: string, crossOrigin: string | null) => {
    const key = `${crossOrigin} ${src}`;
    let source = sources.get(key);
    if (!source) {
      const image = new Image();
      image.crossOrigin = crossOrigin;
      image.src = src;
      sources.set(key, (source = image.decode().then(() => image)));
      source.catch(() => sources.delete(key));
    }
    return source;
  };

  /** Override an inline style on the `<img>`, or put the page's value back. */
  const style = (img: HTMLImageElement, entry: Entry, property: string, value?: string) => {
    const saved = entry.saved.get(property);
    if (value === undefined) {
      if (!saved) return;
      entry.saved.delete(property);
      if (saved[0]) img.style.setProperty(property, saved[0], saved[1]);
      else img.style.removeProperty(property);
      return;
    }
    if (!saved)
      entry.saved.set(property, [img.style.getPropertyValue(property), img.style.getPropertyPriority(property)]);
    if (img.style.getPropertyValue(property) !== value || img.style.getPropertyPriority(property) !== "important")
      img.style.setProperty(property, value, "important");
  };
  /** Give the canvas the `<img>`'s own fit, opacity and visibility, read without this mount's overrides. */
  const copyStyle = (img: HTMLImageElement, entry: Entry) => {
    const { canvas } = entry;
    if (!canvas) return;
    const overrides = [...entry.saved.keys()].map((property) => [property, img.style.getPropertyValue(property)]);
    for (const [property, [value, priority]] of entry.saved)
      if (value) img.style.setProperty(property, value, priority);
      else img.style.removeProperty(property);
    const computed = getComputedStyle(img);
    for (const property of copied) {
      // The canvas hides itself while the original shows.
      if (property === "visibility" && canvas.style.visibility === "hidden" && !showsCanvas(entry)) continue;
      canvas.style.setProperty(property, computed.getPropertyValue(property));
    }
    canvas.style.filter = entry.filter;
    for (const [property, value] of overrides) img.style.setProperty(property, value, "important");
  };
  const createCanvas = (img: HTMLImageElement, entry: Entry) => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("data-huet-image", "");
    canvases.set(canvas, img);
    entry.canvas = canvas;
    entry.layer = overlay(img, [canvas]);
    copyStyle(img, entry);
    return canvas;
  };

  const showsCanvas = (entry: Entry) => !!entry.canvas && entry.ready && !entry.failed && !entry.hovering;
  /** Lift the ancestors' filters folded into the canvas, or put them back. */
  const lift = (entry: Entry, on: boolean) => {
    for (const { el, filter } of entry.filters)
      if (on) liftFilter(el, entry, filter);
      else dropFilter(el, entry);
  };
  /** Show the canvas, the original, or neither, from the entry's state. */
  const present = (img: HTMLImageElement, entry: Entry) => {
    const { canvas } = entry;
    const shown = showsCanvas(entry);
    lift(entry, shown);
    if (canvas) {
      if (shown) {
        // The page's visibility, which `copyStyle` gave it.
        if (canvas.style.visibility === "hidden") copyStyle(img, entry);
        if (img.nextSibling !== canvas) entry.layer!.place();
      } else canvas.style.visibility = "hidden";
    }
    if (shown) style(img, entry, "object-position", away);
    else style(img, entry, "object-position");
    // Waiting for a recolored copy: keep the space, but don't paint the original.
    if (entry.ready || entry.failed || entry.holding) style(img, entry, "visibility");
    else style(img, entry, "visibility", "hidden");
    if (entry.failed || (entry.holding && !entry.ready)) img.setAttribute("data-huet-recolored", "original");
    else if (entry.ready) img.setAttribute("data-huet-recolored", "");
    else img.removeAttribute("data-huet-recolored");
  };
  /** Show the original after all, marking that it couldn't be recolored. */
  const giveUp = (img: HTMLImageElement, entry: Entry) => {
    entry.failed = true;
    entry.ready = false;
    present(img, entry);
  };
  const restore = (img: HTMLImageElement, entry: Entry) => {
    for (const [type, listener] of entry.listeners) img.removeEventListener(type, listener);
    lift(entry, false);
    if (entry.canvas) {
      entry.layer!.remove();
      canvases.delete(entry.canvas);
    }
    visibility.unobserve(img);
    for (const property of [...entry.saved.keys()]) style(img, entry, property);
    img.removeAttribute("data-huet-recolored");
    entries.delete(img);
  };

  const draw = (img: HTMLImageElement, entry: Entry) => {
    try {
      const canvas = entry.canvas ?? createCanvas(img, entry);
      const { folded, stuck } = filtersOver(img, isMedia);
      reportStuck(reported, img, stuck);
      lift(entry, false);
      // The image's own filter paints over the `<img>`, not the canvas, so it needs no lifting.
      const own = folded.find(({ el }) => el === img);
      entry.filters = folded.filter(({ el }) => el !== img);
      entry.filter = own ? colorFilter(own.filter).rest : pageFilter(img);
      const key = folded.map(({ filter }) => filter).join(" ");
      recolorImage(entry.image!, target, key ? { ...settings, filter: key } : settings, canvas);
      fadeCanvas(canvas, target.contrast ?? 1);
      entry.drawn = version;
      entry.ready = true;
      entry.holding = false;
      copyStyle(img, entry);
      present(img, entry);
    } catch {
      // Unreadable (e.g. cross-origin without CORS) images stay as they are.
      giveUp(img, entry);
    }
  };
  const stale = (entry: Entry) => entry.image && !entry.failed && entry.drawn !== version;
  /** Draw stale images near the viewport, or every stale image with `all`. */
  const flush = (all = false) => {
    frame = undefined;
    for (const [img, entry] of entries) if (stale(entry) && (all || entry.near)) draw(img, entry);
  };
  const schedule = () => {
    if (disposed || frame !== undefined) return;
    frame = requestAnimationFrame(() => flush());
  };
  // Start drawing a screen ahead, so scrolling rarely reveals a stale image.
  const visibility = new IntersectionObserver(
    (records) => {
      for (const { target: element, isIntersecting } of records) {
        const entry = entries.get(element as HTMLImageElement);
        if (!entry) continue;
        entry.near = isIntersecting;
        if (isIntersecting && stale(entry)) schedule();
      }
    },
    { rootMargin: "100% 0px" },
  );

  const track = (promise: Promise<void>) => {
    pending.add(promise);
    void promise.finally(() => pending.delete(promise));
  };

  const adopt = (img: HTMLImageElement, holding: boolean) => {
    const entry: Entry = {
      ready: false,
      drawn: -1,
      failed: false,
      hovering: false,
      holding,
      near: false,
      generation: 0,
      saved: new Map(),
      filters: [],
      filter: "none",
      listeners: [],
    };
    entries.set(img, entry);
    if (hoverOriginal) {
      const hover = (hovering: boolean) => () => {
        entry.hovering = hovering;
        present(img, entry);
      };
      entry.listeners.push(["pointerenter", hover(true)], ["pointerleave", hover(false)]);
      for (const [type, listener] of entry.listeners) img.addEventListener(type, listener);
    }
    visibility.observe(img);
    start(img, entry);
  };
  /** Wait for the original to load, so `currentSrc` reflects srcset. */
  const start = (img: HTMLImageElement, entry: Entry) => {
    const current = ++entry.generation;
    entry.image = undefined;
    entry.ready = entry.failed = false;
    present(img, entry);
    const begin = async () => {
      if (entries.get(img) !== entry || current !== entry.generation) return;
      // Only srcset needs `currentSrc`, which can lag behind a new `src`.
      const src = (img.srcset ? img.currentSrc : "") || img.src;
      const readable = src && (readableUrl ? readableUrl(src) : src);
      if (!readable) return giveUp(img, entry);
      try {
        const image = await load(readable, readable === src ? img.crossOrigin : "anonymous");
        if (entries.get(img) !== entry || current !== entry.generation) return;
        entry.image = image;
        entry.drawn = -1;
        schedule();
      } catch {
        if (entries.get(img) === entry && current === entry.generation) giveUp(img, entry);
      }
    };
    track(
      img.complete
        ? begin()
        : new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(begin()), { once: true });
            img.addEventListener(
              "error",
              () =>
                resolve(
                  entries.get(img) === entry && current === entry.generation
                    ? giveUp(img, entry)
                    : undefined,
                ),
              { once: true },
            );
          }),
    );
  };

  const scan = () => {
    if (disposed) return;
    const found = new Set<HTMLImageElement>();
    if (root instanceof HTMLImageElement && root.matches(selector)) found.add(root);
    for (const img of root.querySelectorAll(selector))
      if (img instanceof HTMLImageElement) found.add(img);
    const held = new Set(originals);
    for (const img of originals)
      if (!off || !found.has(img)) {
        originals.delete(img);
        img.removeAttribute("data-huet-recolored");
      }
    for (const [img, entry] of entries)
      if (off || !found.has(img)) restore(img, entry);
      // Moved images take their canvas along.
      else if (entry.canvas && img.nextSibling !== entry.canvas) entry.layer!.place();
    for (const img of found)
      if (off) {
        originals.add(img);
        img.setAttribute("data-huet-recolored", "original");
      } else if (!entries.has(img)) adopt(img, held.has(img));
  };

  const observer = new MutationObserver((records) => {
    for (const { type, target: node, attributeName } of records) {
      if (type !== "attributes" || !(node instanceof HTMLImageElement)) continue;
      const entry = entries.get(node);
      if (!entry) continue;
      if (attributeName === "class") {
        // The page restyled the image: the canvas follows its fit, and the filters are read again.
        copyStyle(node, entry);
        entry.layer?.place();
        if (entry.image && !entry.failed) {
          entry.drawn = -1;
          schedule();
        }
      } else if (attributeName !== "data-huet-recolor") {
        // The page changed the image itself: recolor its new original.
        entry.holding = false;
        start(node, entry);
      }
    }
    scan();
  });
  scan();
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src", "srcset", "sizes", "class", "data-huet-recolor"],
  });

  return {
    /** Recolor every image into a new theme, optionally with new options. */
    update(next: Theme, nextOptions?: ImageOptions) {
      if (disposed) throw new Error("Cannot update a destroyed Huet image mount");
      recolorer(next, nextOptions ?? settings);
      target = next;
      if (nextOptions) settings = nextOptions;
      version++;
      const wasOff = off;
      off = isOff(next, settings);
      if (off !== wasOff) scan();
      schedule();
    },
    /**
     * Resolves once every image queued so far has been recolored, including
     * images outside the viewport, which this draws right away.
     */
    async ready() {
      do {
        await Promise.all(pending);
        if (!disposed) flush(true);
      } while (pending.size);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      for (const [img, entry] of entries) restore(img, entry);
      for (const img of originals) img.removeAttribute("data-huet-recolored");
      originals.clear();
      pending = new Set();
    },
  };
}
