import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// recolorMedia, from huet/media: one call for every kind of media.
// Vite serves the library source, so the page imports it like an app would.
const clip = "/src/demo/assets/video/market.webm";

async function setup(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Another origin, serving the repo's files without CORS headers.
  await page.route("https://elsewhere.test/**", (route) =>
    route.fulfill({ path: fileURLToPath(new URL(".." + new URL(route.request().url()).pathname, import.meta.url)) }),
  );
  await page.goto("/lab.html");
  await page.evaluate(async (clip) => {
    const w = window as any;
    // Before the import, so the test can tell when the recoloring code loads.
    w.html = document.documentElement;
    w.html.setAttribute("data-huet-media-pending", "");
    w.media = await import("/packages/huet/src/core/media.ts");
    // Which kinds' recoloring code the page has fetched: each kind's mount is a module of its own.
    const modules = { images: "image-mount", svgs: "svgs", videos: "videos", iframes: "iframes" };
    w.loaded = () => {
      const names = performance.getEntriesByType("resource").map((entry) => entry.name);
      return Object.fromEntries(
        Object.entries(modules).map(([kind, file]) => [kind, names.some((name) => name.includes(`/packages/huet/src/core/${file}.ts`))]),
      );
    };
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 16;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#808080";
    context.fillRect(0, 0, 16, 16);
    context.fillStyle = "#0082dc";
    context.fillRect(16, 0, 16, 16);
    w.fixture = canvas.toDataURL();
    w.root = document.createElement("main");
    w.root.setAttribute("data-huet-recolor", "");
    w.root.style.cssText = "position: relative";
    w.root.innerHTML = `
      <img id="photo" src="${w.fixture}" style="display: block; width: 64px; height: 32px" alt="">
      <svg id="logo" width="20" height="20"><rect width="20" height="20" fill="#0082dc"/></svg>
      <video id="clip" muted preload="auto" style="display: block; width: 160px; height: 90px"><source src="${clip}" type="video/webm"></video>
      <iframe id="embed" srcdoc="<body style='margin:0;background:#fff'></body>" style="display: block; width: 100px; height: 50px; border: 0"></iframe>`;
    document.body.prepend(w.root);
    const video = w.root.querySelector("video");
    if (video.readyState < 2) await new Promise((r) => video.addEventListener("loadeddata", r, { once: true }));
    // What's recolored under the root: a canvas over each image and video, layers over each iframe, mapped SVG paints.
    w.state = () => ({
      images: !!w.root.querySelector("#photo + canvas[data-huet-image]"),
      svgs: w.root.querySelector("#logo rect").getAttribute("fill") !== "#0082dc",
      videos: !!w.root.querySelector("#clip + canvas[data-huet-video]"),
      iframes: !!w.root.querySelector("#embed + [data-huet-iframe]"),
    });
    w.sunset = { neutral: ["#242744", "#ffe173"], colorModel: "hcl" };
    w.base = { neutral: ["#000000", "#ffffff"] };
    w.frames = async (count: number) => {
      for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
    };
  }, clip);
  return errors;
}

test("recolorMedia loads nothing for a theme that changes nothing, then recolors every kind", async ({ page }) => {
  const errors = await setup(page);
  const result = await page.evaluate(async () => {
    const { media, root, sunset, base, state, html, loaded, frames } = window as any;
    const handle = media.recolorMedia(root, base);
    await handle.ready();
    const idle = { loaded: loaded(), pending: html.hasAttribute("data-huet-media-pending"), state: state() };

    // The same call with a theme that changes something.
    const again = media.recolorMedia(root, sunset);
    await again.ready();
    await frames(2);
    const recolored = { loaded: loaded(), same: again === handle, state: state() };

    // Back to the default ramps: originals, still watched.
    media.recolorMedia(root, base);
    await handle.ready();
    await frames(2);
    const off = {
      state: state(),
      markers: ["#photo", "#clip", "#embed"].map((id) => root.querySelector(id).getAttribute("data-huet-recolored")),
    };
    handle.destroy();
    return { idle, recolored, off };
  });
  const none = { images: false, svgs: false, videos: false, iframes: false };
  expect(result.idle).toEqual({
    loaded: none,
    pending: false,
    state: { images: false, svgs: false, videos: false, iframes: false },
  });
  expect(result.recolored).toEqual({ loaded: { images: true, svgs: true, videos: true, iframes: true }, same: true, state: { images: true, svgs: true, videos: true, iframes: true } });
  expect(result.off).toEqual({
    state: { images: false, svgs: false, videos: false, iframes: false },
    markers: ["original", "original", "original"],
  });
  expect(errors).toEqual([]);
});

test("recolorMedia loads a kind's code only once the page has one of its elements", async ({ page }) => {
  const errors = await setup(page);
  const result = await page.evaluate(async (clip) => {
    const { media, sunset, loaded, frames } = window as any;
    const root = document.createElement("div");
    root.setAttribute("data-huet-recolor", "");
    root.innerHTML = `<img src="${(window as any).fixture}" style="display: block; width: 64px; height: 32px" alt="">`;
    document.body.append(root);
    const handle = media.recolorMedia(root, sunset);
    await handle.ready();
    await frames(2);
    const imagesOnly = { loaded: loaded(), image: !!root.querySelector("img + canvas[data-huet-image]") };

    // A video added later loads the video code, and is recolored.
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.style.cssText = "display: block; width: 160px; height: 90px";
    video.src = clip;
    root.append(video);
    await new Promise((r) => setTimeout(r));
    await handle.ready();
    if (video.readyState < 2) await new Promise((r) => video.addEventListener("loadeddata", r, { once: true }));
    await handle.ready();
    await frames(2);
    const withVideo = { loaded: loaded(), video: !!root.querySelector("video + canvas[data-huet-video]") };
    handle.destroy();
    return { imagesOnly, withVideo };
  }, clip);
  expect(result.imagesOnly).toEqual({ loaded: { images: true, svgs: false, videos: false, iframes: false }, image: true });
  expect(result.withVideo).toEqual({ loaded: { images: true, svgs: false, videos: true, iframes: false }, video: true });
  expect(errors).toEqual([]);
});

test("recolorMedia toggles each kind, follows the latest call, and cleans up", async ({ page }) => {
  const errors = await setup(page);
  const result = await page.evaluate(async () => {
    const { media, root, sunset, state, frames } = window as any;
    const steps: Record<string, unknown> = {};
    const run = async (name: string, options: object, theme = sunset) => {
      await media.recolorMedia(root, theme, options).ready();
      await frames(2);
      steps[name] = { ...state(), canvases: root.querySelectorAll("canvas").length };
    };
    await run("all", {});
    await run("no videos", { videos: false });
    await run("no svgs or iframes", { svgs: false, iframes: false });
    await run("only images", { images: true, svgs: false, videos: false, iframes: false });
    await run("all again", {});
    // A kind's own options start it over; the others keep their mounts.
    const canvas = root.querySelector("#photo + canvas");
    await run("own selector", { videos: { selector: "#clip" } });
    steps.keptImage = root.querySelector("#photo + canvas") === canvas;

    // hoverOriginal is on by default, and can be turned off for one kind.
    const photo = root.querySelector("#photo");
    photo.dispatchEvent(new PointerEvent("pointerenter"));
    steps.hovered = getComputedStyle(root.querySelector("#photo + canvas")).visibility;
    photo.dispatchEvent(new PointerEvent("pointerleave"));
    await run("no image hover", { images: { hoverOriginal: false } });
    photo.dispatchEvent(new PointerEvent("pointerenter"));
    steps.notHovered = getComputedStyle(root.querySelector("#photo + canvas")).visibility;
    photo.dispatchEvent(new PointerEvent("pointerleave"));

    media.recolorMedia(root, sunset).destroy();
    await frames(2);
    steps.destroyed = { ...state(), canvases: root.querySelectorAll("canvas").length };
    // A later call starts over.
    await run("started over", {});
    media.recolorMedia(root, sunset).destroy();
    return steps;
  });
  const every = { images: true, svgs: true, videos: true, iframes: true, canvases: 2 };
  expect(result.all).toEqual(every);
  expect(result["no videos"]).toEqual({ ...every, videos: false, canvases: 1 });
  expect(result["no svgs or iframes"]).toEqual({ images: true, svgs: false, videos: true, iframes: false, canvases: 2 });
  expect(result["only images"]).toEqual({ images: true, svgs: false, videos: false, iframes: false, canvases: 1 });
  expect(result["all again"]).toEqual(every);
  expect(result["own selector"]).toEqual(every);
  expect(result.keptImage).toBe(true);
  expect(result.hovered).toBe("hidden");
  expect(result.notHovered).toBe("visible");
  expect(result.destroyed).toEqual({ images: false, svgs: false, videos: false, iframes: false, canvases: 0 });
  expect(result["started over"]).toEqual(every);
  expect(errors).toEqual([]);
});

test("recolorMedia reads other origins through proxies", async ({ page }) => {
  const errors = await setup(page);
  const result = await page.evaluate(async () => {
    const { media, sunset } = window as any;
    const root = document.createElement("div");
    root.innerHTML = `
      <img data-huet-recolor id="proxied" src="https://elsewhere.test/src/demo/assets/video/market-poster.jpg" alt="">
      <img data-huet-recolor id="unproxied" src="https://elsewhere.test/src/demo/assets/video/market-poster.jpg#2" alt="">`;
    document.body.append(root);
    const [proxied, unproxied] = root.querySelectorAll("img");
    // One proxy per origin; the second image's host has none, so it's read as it is, and can't be.
    const handle = media.recolorMedia(root, sunset, {
      images: { selector: "#proxied" },
      proxies: { "/": "https://elsewhere.test" },
    });
    await handle.ready();
    const routed = proxied.getAttribute("data-huet-recolored");
    handle.destroy();
    const other = media.recolorMedia(root, sunset, { images: { selector: "#unproxied" } });
    await other.ready();
    const refused = unproxied.getAttribute("data-huet-recolored");
    other.destroy();
    return { routed, refused, src: proxied.getAttribute("src") };
  });
  expect(result.routed).toBe("");
  expect(result.refused).toBe("original");
  // The <img> keeps its own src.
  expect(result.src).toBe("https://elsewhere.test/src/demo/assets/video/market-poster.jpg");
  expect(errors).toEqual([]);
});

test("recolorMedia checks its options before changing anything", async ({ page }) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const { media, root, sunset, state } = window as any;
    const attempt = (...args: unknown[]) => {
      try {
        media.recolorMedia(...args);
        return "no error";
      } catch (error) {
        return (error as Error).message;
      }
    };
    const errors = {
      unknown: attempt(root, sunset, { image: false }),
      kindOption: attempt(root, sunset, { iframes: { readableUrl: (s: string) => s } }),
      svgHover: attempt(root, sunset, { svgs: { hoverOriginal: true } }),
      both: attempt(root, sunset, { proxies: { "/p": "https://a.test" }, readableUrl: (s: string) => s }),
      proxyPath: attempt(root, sunset, { proxies: { "p": "https://a.test" } }),
      proxyOrigin: attempt(root, sunset, { proxies: { "/p": "a.test" } }),
      theme: attempt(root, { neutral: ["nope", "#ffffff"] }),
      kind: attempt(root, sunset, { videos: "yes" }),
    };
    const untouched = { ...state(), canvases: root.querySelectorAll("canvas").length };
    // Roots can't overlap, as with mountTheme.
    const handle = media.recolorMedia(root, sunset);
    const overlap = attempt(root.querySelector("#photo"), sunset);
    const outer = attempt(document.body, sunset);
    handle.destroy();
    return { errors, untouched, overlap, outer };
  });
  expect(result.errors.unknown).toMatch(/^recolorMedia: unknown option image\. Options are /);
  expect(result.errors.kindOption).toMatch(/^recolorMedia: iframes has no option readableUrl\. Its options are selector, hoverOriginal, source$/);
  expect(result.errors.svgHover).toMatch(/svgs don't have hoverOriginal/);
  expect(result.errors.both).toMatch(/both proxies and readableUrl/);
  expect(result.errors.proxyPath).toMatch(/must be a path on this origin/);
  expect(result.errors.proxyOrigin).toMatch(/must be an absolute URL/);
  expect(result.errors.theme).not.toBe("no error");
  expect(result.errors.kind).toMatch(/videos must be true, false or an object/);
  expect(result.untouched).toEqual({ images: false, svgs: false, videos: false, iframes: false, canvases: 0 });
  expect(result.overlap).toMatch(/roots must not overlap/);
  expect(result.outer).toMatch(/roots must not overlap/);
});

test("huet/media.css hides media until recolorMedia takes them over", async ({ page }) => {
  await page.goto("/lab.html");
  const css = readFileSync(new URL("../packages/huet/src/core/media.css", import.meta.url), "utf8");
  const result = await page.evaluate(async ({ clip, css }) => {
    const sheet = document.createElement("style");
    sheet.textContent = css;
    document.head.append(sheet);
    document.documentElement.setAttribute("data-huet-media-pending", "");
    const root = document.createElement("div");
    root.innerHTML = `<img data-huet-recolor src="/src/demo/assets/video/market-poster.jpg" alt=""><video src="${clip}"></video><img src="/src/demo/assets/video/market-poster.jpg#plain" alt="">`;
    document.body.append(root);
    const els = [...root.children];
    const visibility = () => els.map((el) => getComputedStyle(el).visibility);
    const before = visibility();
    const media = await import("/packages/huet/src/core/media.ts");
    const handle = media.recolorMedia(root, { neutral: ["#242744", "#ffe173"], colorModel: "hcl" }, { videos: false });
    // Until the code loads, everything stays hidden.
    const loading = visibility();
    await handle.ready();
    const after = visibility();
    handle.destroy();
    return { before, loading, after, pending: document.documentElement.hasAttribute("data-huet-media-pending") };
  }, { clip, css });
  expect(result.before).toEqual(["hidden", "hidden", "hidden"]);
  expect(result.loading).toEqual(["hidden", "hidden", "hidden"]);
  // The recolored image shows its copy; the video (turned off) and the unmarked image show as they are.
  expect(result.after).toEqual(["visible", "visible", "visible"]);
  expect(result.pending).toBe(false);
});
