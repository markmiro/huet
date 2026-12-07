import { changesNothing } from "./recolor";
import { checkTheme, type Theme } from "./theme";

/*
  One call that recolors a page's images, inline SVGs, videos and iframes, and
  keeps them recolored. It's the entry point most pages need: call it again
  with each new theme, and with whichever kinds of media are on, and it mounts,
  updates or tears down `mountImages`, `mountSvgs`, `mountVideos` and
  `mountIframes` to match.

  This module is small. The recoloring code (WebGL, lookup tables) loads the
  first time a theme changes something, so a page that starts on a theme that
  changes nothing, such as the default ramps, never downloads it.
*/

export type MediaKind = "images" | "svgs" | "videos" | "iframes";
const kinds: readonly MediaKind[] = ["images", "svgs", "videos", "iframes"];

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
   * Resolves once the recoloring code has loaded, if it's needed, and every
   * kind that's on is ready: images and video posters recolored, including
   * those outside the viewport, and SVG updates applied.
   */
  ready(): Promise<void>;
  /** Put every original back and stop watching the page. A later `recolorMedia` call starts over. */
  destroy(): void;
}

/** What each kind's mount takes, by option name. */
const allowed: Record<MediaKind, readonly string[]> = {
  images: ["selector", "hoverOriginal", "proxies", "readableUrl", "invert", "source", "lutSize", "renderer"],
  svgs: ["selector", "invert", "source"],
  videos: ["selector", "hoverOriginal", "proxies", "readableUrl", "invert", "source", "lutSize"],
  iframes: ["selector", "hoverOriginal", "source"],
};
const shared = ["hoverOriginal", "proxies", "readableUrl", "invert", "source", "lutSize", "renderer"];

/** One kind's mount options, and what tells two calls' options apart. */
interface Config {
  options: Record<string, unknown>;
  key: string;
}

interface Mount {
  update(theme: Theme): void;
  ready?(): Promise<void>;
  destroy(): void;
}
type Mounts = typeof import("./images");

interface State {
  root: ParentNode & Node;
  theme: Theme;
  configs: Partial<Record<MediaKind, Config>>;
  /** The latest call's `readableUrl` for each kind, which mounts look up through. */
  readers: Partial<Record<MediaKind, (src: string) => string | null>>;
  mounts: Partial<Record<MediaKind, Mount>>;
  /** The options each mount was made with, to tell when a kind has to start over. */
  keys: Partial<Record<MediaKind, string>>;
  loading?: Promise<void>;
  destroyed: boolean;
  handle: MediaHandle;
}

const states = new Map<Node, State>();
let loader: Promise<Mounts> | undefined;
/** The recoloring code, once it has loaded. */
let loaded: Mounts | undefined;

const fail = (message: string): never => {
  throw new Error(`recolorMedia: ${message}`);
};

/** Turn `proxies` into a `readableUrl`, checking each entry. */
function fromProxies(proxies: Readonly<Record<string, string>>) {
  if (typeof proxies !== "object" || proxies === null) fail(`proxies must be an object of paths to origins, got ${String(proxies)}`);
  const routes = Object.entries(proxies).map(([path, origin]) => {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//"))
      fail(`each proxies key must be a path on this origin, such as "/proxy/cdn", got ${JSON.stringify(path)}`);
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      return fail(`proxies["${path}"] must be an absolute URL, such as "https://cdn.example.com", got ${JSON.stringify(origin)}`);
    }
    return [path.replace(/\/$/, ""), url.href.replace(/\/$/, "")] as const;
  });
  return (src: string) => {
    for (const [path, origin] of routes)
      if (src.startsWith(origin + "/")) return new URL(path + src.slice(origin.length), document.baseURI).href;
    return src;
  };
}

/** Check one call's options and work out each kind's mount options. Throws before anything changes. */
function configure(options: RecolorMediaOptions) {
  if (typeof options !== "object" || options === null) fail(`options must be an object, got ${String(options)}`);
  const known = new Set<string>([...shared, ...kinds]);
  const unknown = Object.keys(options).filter((key) => !known.has(key));
  if (unknown.length)
    fail(`unknown option${unknown.length > 1 ? "s" : ""} ${unknown.join(", ")}. Options are ${[...known].join(", ")}`);
  const configs: Partial<Record<MediaKind, Config>> = {};
  const readers: Partial<Record<MediaKind, (src: string) => string | null>> = {};
  for (const kind of kinds) {
    const own = options[kind] ?? true;
    if (own === false) continue;
    if (own !== true && (typeof own !== "object" || own === null))
      fail(`${kind} must be true, false or an object of options, got ${JSON.stringify(own)}`);
    const local: Record<string, unknown> = own === true ? {} : { ...own };
    for (const key of Object.keys(local))
      if (!allowed[kind].includes(key))
        fail(
          key === "hoverOriginal" && kind === "svgs"
            ? "svgs don't have hoverOriginal: an inline SVG has no original to show apart from its recolored paints"
            : `${kind} has no option ${key}. Its options are ${allowed[kind].join(", ")}`,
        );
    const merged: Record<string, unknown> = {};
    for (const key of allowed[kind]) {
      const value = key in local ? local[key] : (options as Record<string, unknown>)[key];
      if (value !== undefined) merged[key] = value;
    }
    if (allowed[kind].includes("hoverOriginal")) merged.hoverOriginal ??= true;
    if (merged.proxies !== undefined && merged.readableUrl !== undefined)
      fail(`${kind} got both proxies and readableUrl; pass one`);
    if (merged.readableUrl !== undefined && typeof merged.readableUrl !== "function")
      fail(`readableUrl must be a function, got ${String(merged.readableUrl)}`);
    if (merged.proxies !== undefined) readers[kind] = fromProxies(merged.proxies as Record<string, string>);
    else if (merged.readableUrl) readers[kind] = merged.readableUrl as (src: string) => string | null;
    if (merged.source !== undefined) checkTheme(merged.source as Theme);
    // A new readableUrl function is used from then on, without starting over; new proxies start over.
    const key = JSON.stringify(merged, (name, value) => (name === "readableUrl" ? true : value));
    const { proxies, readableUrl, ...rest } = merged;
    configs[kind] = { options: rest, key };
  }
  return { configs, readers };
}

/** Whether `theme` changes anything about a kind of media: its colors, or a fade. */
function changes(theme: Theme, kind: MediaKind, options: Record<string, unknown>) {
  const mapping = { invert: options.invert as boolean | undefined, source: options.source as Theme | undefined };
  const unchanged = changesNothing(theme, mapping, kind === "svgs" ? "svgs" : "images");
  const fades = (kind === "images" || kind === "svgs") && (theme.contrast ?? 1) < 1;
  return !unchanged || fades;
}

const documentOf = (root: Node) => (root.nodeType === Node.DOCUMENT_NODE ? (root as Document) : root.ownerDocument!);

/** Show media that `huet/media.css` hid before this script ran. */
const reveal = (root: Node) => documentOf(root).documentElement.removeAttribute("data-huet-media-pending");

/** Bring the mounts in line with the latest call, once the recoloring code has loaded. */
function apply(state: State, mounts: Mounts) {
  const { root, theme, configs } = state;
  for (const kind of kinds) {
    const config = configs[kind];
    const current = state.mounts[kind];
    if (current && (!config || state.keys[kind] !== config.key)) {
      current.destroy();
      delete state.mounts[kind];
    }
    if (!config) continue;
    if (state.mounts[kind]) {
      state.mounts[kind]!.update(theme);
      continue;
    }
    const options: Record<string, unknown> = { ...config.options };
    if (kind === "images" || kind === "videos")
      options.readableUrl = (src: string) => {
        const read = state.readers[kind];
        return read ? read(src) : src;
      };
    state.mounts[kind] =
      kind === "images"
        ? mounts.mountImages(root, theme, options)
        : kind === "svgs"
          ? mounts.mountSvgs(root, theme, options)
          : kind === "videos"
            ? mounts.mountVideos(root, theme, options)
            : mounts.mountIframes(root, theme, options);
    state.keys[kind] = config.key;
  }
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
 * or a strength of 0, shows its originals. The recoloring code loads the
 * first time a theme changes something.
 *
 * Every kind is on by default; `false` turns one off, which puts its originals
 * back. `hoverOriginal` is on by default. Options are checked on every call,
 * before anything on the page changes: unknown names, `proxies` together with
 * `readableUrl`, and roots that overlap another `recolorMedia` root throw.
 *
 * The first call also removes `data-huet-media-pending` from `<html>`, which
 * `huet/media.css` uses to hide media until a script takes them over.
 */
export function recolorMedia(root: ParentNode & Node, theme: Theme, options: RecolorMediaOptions = {}): MediaHandle {
  if (!root || typeof (root as Node).nodeType !== "number") fail(`root must be a DOM node, got ${String(root)}`);
  checkTheme(theme);
  const { configs, readers } = configure(options);
  const needed = kinds.some((kind) => configs[kind] && changes(theme, kind, configs[kind]!.options));

  let state = states.get(root);
  if (!state) {
    for (const other of states.keys())
      if (other.contains(root) || root.contains(other))
        fail("roots must not overlap: another recolorMedia root contains this one, or is inside it");
    const created: State = {
      root,
      theme,
      configs,
      readers,
      mounts: {},
      keys: {},
      destroyed: false,
      handle: {
        async ready() {
          if (created.loading) await created.loading;
          await Promise.all(Object.values(created.mounts).map((mount) => mount.ready?.()));
        },
        destroy() {
          if (created.destroyed) return;
          created.destroyed = true;
          for (const mount of Object.values(created.mounts)) mount.destroy();
          created.mounts = {};
          states.delete(root);
        },
      },
    };
    states.set(root, (state = created));
  }
  Object.assign(state, { theme, configs, readers });

  const settled = state;
  // A load in progress applies the latest call when it's done.
  if (settled.loading) return settled.handle;
  if (!needed && !Object.keys(settled.mounts).length) {
    // Nothing to recolor, and nothing mounted to put back.
    reveal(root);
    return settled.handle;
  }
  if (loaded) {
    try {
      apply(settled, loaded);
    } finally {
      reveal(root);
    }
    return settled.handle;
  }
  loader ??= import("./images").then((mounts) => (loaded = mounts));
  settled.loading = loader.then(
    (mounts) => {
      settled.loading = undefined;
      if (settled.destroyed) return;
      try {
        apply(settled, mounts);
      } finally {
        reveal(root);
      }
    },
    (error) => {
      settled.loading = undefined;
      loader = undefined;
      reveal(root);
      throw new Error("recolorMedia couldn't load Huet's recoloring code, so media keep their colors", { cause: error });
    },
  );
  // A failed load surfaces through ready(), and as an uncaught error when nothing waits on it.
  settled.loading.catch((error) => {
    if (!settled.destroyed) reportError(error);
  });
  return settled.handle;
}
