import { test, expect, type Page } from "@playwright/test";

// Vite serves the library source, so the page imports it like an app would.
async function setup(page: Page, { webgl = true } = {}) {
  if (!webgl)
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type === "webgl2" ? null : getContext.call(this, type as "2d", ...(rest as []));
      } as typeof getContext;
    });
  await page.goto("/lab.html");
  await page.evaluate(async () => {
    const w = window as any;
    w.images = await import("/packages/huet/src/core/images.ts");
    w.core = await import("/packages/huet/src/core/index.ts");
    // A gray ramp over a band of the default theme's hue anchors.
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 32;
    const context = canvas.getContext("2d")!;
    for (let x = 0; x < 64; x++) {
      const v = Math.round((x / 63) * 255);
      context.fillStyle = `rgb(${v},${v},${v})`;
      context.fillRect(x, 0, 1, 16);
    }
    ["#d14457", "#9d6f00", "#298830", "#0082dc", "#a359b9"].forEach((color, i) => {
      context.fillStyle = color;
      context.fillRect(i * 13, 16, 13, 16);
    });
    w.fixture = canvas.toDataURL();
    w.pixels = async (src: string) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const c = document.createElement("canvas");
      c.width = image.naturalWidth;
      c.height = image.naturalHeight;
      const x = c.getContext("2d")!;
      x.drawImage(image, 0, 0);
      return Array.from(x.getImageData(0, 0, c.width, c.height).data);
    };
    w.canvasPixels = (canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data);
    w.tick = () => new Promise((r) => setTimeout(r));
    w.frames = async (count: number) => {
      for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
    };
    w.difference = (a: number[], b: number[]) => {
      let sum = 0;
      for (let i = 0; i < a.length; i += 4)
        sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      return sum / (a.length / 4);
    };
  });
}

for (const webgl of [true, false]) {
  test(`mountImages recolors over the image, follows changes, and cleans up (${webgl ? "GPU" : "CPU"})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await setup(page, { webgl });
    const result = await page.evaluate(async () => {
      const { images, fixture, pixels, canvasPixels, difference, tick } = window as any;
      const sheet = document.createElement("style");
      sheet.textContent = ".cover { object-fit: cover; opacity: 0.5 }";
      document.head.append(sheet);
      const root = document.createElement("div");
      root.style.cssText = "position: relative; padding: 10px";
      root.innerHTML = `<img data-huet-recolor class="photo" style="display: block; width: 64px; height: 32px; border: 3px solid red; border-radius: 8px" src="${fixture}" alt="Ramp"><img class="plain" src="${fixture}" alt="">`;
      document.body.prepend(root);
      const img = root.querySelector<HTMLImageElement>("img[data-huet-recolor]")!;
      const original = await pixels(fixture);
      const clicks: string[] = [];
      img.addEventListener("click", () => clicks.push("img"));

      const sunset = { neutral: ["#242744", "#ffe173"], colorModel: "hcl" };
      const mount = images.mountImages(root, sunset, { hoverOriginal: true });
      await mount.ready();
      const canvas = img.nextElementSibling as HTMLCanvasElement;
      const box = img.getBoundingClientRect();
      const over = canvas.getBoundingClientRect();
      const shown = {
        canvas: canvas instanceof HTMLCanvasElement,
        // The <img> stays as it was, with its border; only its pixels move out of view.
        imgDisplay: getComputedStyle(img).display,
        imgVisible: getComputedStyle(img).visibility,
        imgBorder: getComputedStyle(img).borderTopColor,
        imgPixels: getComputedStyle(img).objectPosition,
        src: img.getAttribute("src") === fixture,
        // The canvas covers the content box, inside the border, and lets the pointer through.
        left: over.left - box.left,
        top: over.top - box.top,
        width: over.width,
        height: over.height,
        radius: canvas.style.borderRadius,
        pointer: getComputedStyle(canvas).pointerEvents,
        hidden: canvas.getAttribute("aria-hidden"),
        marker: img.getAttribute("data-huet-recolored"),
      };
      document.elementFromPoint(over.left + 5, over.top + 5)!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      const sunsetDiff = difference(original, canvasPixels(canvas));

      img.dispatchEvent(new PointerEvent("pointerenter"));
      const hovered = { canvas: getComputedStyle(canvas).visibility, imgPixels: getComputedStyle(img).objectPosition };
      img.dispatchEvent(new PointerEvent("pointerleave"));
      const left = getComputedStyle(canvas).visibility;

      // The canvas draws like the image does, as the page restyles it.
      img.className = "photo cover";
      await tick();
      const restyled = { fit: canvas.style.objectFit, opacity: canvas.style.opacity };

      // A theme that changes nothing shows the original, with no canvas.
      mount.update({ neutral: ["#000000", "#ffffff"] });
      const off = {
        canvases: root.querySelectorAll("canvas").length,
        marker: img.getAttribute("data-huet-recolored"),
        style: img.getAttribute("style"),
      };
      // Back to a theme: the original keeps showing until its copy is ready.
      mount.update(sunset);
      const held = { marker: img.getAttribute("data-huet-recolored"), visible: getComputedStyle(img).visibility };
      await mount.ready();
      const back = img.nextElementSibling instanceof HTMLCanvasElement && img.getAttribute("data-huet-recolored") === "";

      // Images added later and new originals are picked up.
      const added = Object.assign(document.createElement("img"), { src: fixture });
      added.setAttribute("data-huet-recolor", "");
      root.append(added);
      await tick();
      await mount.ready();
      const addedRecolored = added.nextElementSibling instanceof HTMLCanvasElement;
      const inverted = document.createElement("canvas");
      inverted.width = inverted.height = 4;
      const swapped = inverted.toDataURL();
      img.src = swapped;
      await tick();
      await mount.ready();
      const swappedSize = canvasPixels(img.nextElementSibling as HTMLCanvasElement).length / 4;

      mount.destroy();
      sheet.remove();
      return {
        shown,
        clicks,
        sunsetDiff,
        hovered,
        left,
        restyled,
        off,
        held,
        back,
        added: addedRecolored,
        swappedSize,
        canvases: root.querySelectorAll("canvas").length,
        restored:
          img.getAttribute("src") === swapped &&
          img.getAttribute("style") === "display: block; width: 64px; height: 32px; border: 3px solid red; border-radius: 8px;",
        marker: img.hasAttribute("data-huet-recolored"),
      };
    });
    expect(result.shown).toEqual({
      canvas: true,
      imgDisplay: "block",
      imgVisible: "visible",
      imgBorder: "rgb(255, 0, 0)",
      imgPixels: "-100000px -100000px",
      src: true,
      left: 3,
      top: 3,
      // The page sizes boxes with box-sizing: border-box.
      width: 64 - 6,
      height: 32 - 6,
      radius: "5px",
      pointer: "none",
      hidden: "true",
      marker: "",
    });
    expect(result.clicks).toEqual(["img"]);
    expect(result.sunsetDiff).toBeGreaterThan(20);
    expect(result.hovered).toEqual({ canvas: "hidden", imgPixels: "50% 50%" });
    expect(result.left).toBe("visible");
    expect(result.restyled).toEqual({ fit: "cover", opacity: "0.5" });
    expect(result.off).toEqual({
      canvases: 0,
      marker: "original",
      style: "display: block; width: 64px; height: 32px; border: 3px solid red; border-radius: 8px;",
    });
    expect(result.held).toEqual({ marker: "original", visible: "visible" });
    expect(result.back).toBe(true);
    expect(result.added).toBe(true);
    expect(result.swappedSize).toBe(16);
    expect(result.canvases).toBe(0);
    expect(result.restored).toBe(true);
    expect(result.marker).toBe(false);
    expect(errors).toEqual([]);
  });
}

for (const webgl of [true, false]) {
  test(`mountImages fades its copies with contrast below 1 (${webgl ? "GPU" : "CPU"})`, async ({ page }) => {
    await setup(page, { webgl });
    const result = await page.evaluate(async () => {
      const { images, fixture, canvasPixels } = window as any;
      const root = document.createElement("div");
      root.innerHTML = `<img data-huet-recolor src="${fixture}" alt="">`;
      document.body.append(root);
      const img = root.querySelector("img")!;
      // Ramps of their own, so every contrast draws a copy.
      const theme = { neutral: ["#000000", "#fffaf0"] };
      const alphas = async () => {
        await mount.ready();
        const pixels = canvasPixels(img.nextElementSibling as HTMLCanvasElement);
        return [...new Set(pixels.filter((_: number, i: number) => i % 4 === 3))];
      };
      const mount = images.mountImages(root, { ...theme, contrast: 0.5 });
      const half = await alphas();
      mount.update({ ...theme, contrast: 0 });
      const none = await alphas();
      mount.update(theme);
      const full = await alphas();
      // The default ramps change nothing, but a lower contrast still fades them.
      mount.update({ neutral: ["#000000", "#ffffff"], contrast: 0.5 });
      const faded = img.nextElementSibling instanceof HTMLCanvasElement;
      mount.destroy();
      return { half, none, full, faded };
    });
    // Alpha is stored in 8 bits: half of 255 rounds either way.
    expect(result.half.length).toBe(1);
    expect(Math.abs(result.half[0] - 127.5)).toBeLessThanOrEqual(1);
    expect(result.none).toEqual([0]);
    expect(result.full).toEqual([255]);
    expect(result.faded).toBe(true);
  });
}

test("mountImages leaves srcset alone and unreadable images as they are", async ({ page }) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const { images, core, fixture } = window as any;
    const root = document.createElement("div");
    root.innerHTML = `<img data-huet-recolor src="${fixture}" srcset="${fixture} 1x" alt=""><img data-huet-recolor id="broken" src="/missing.png" alt="">`;
    document.body.append(root);
    const [img, broken] = root.querySelectorAll("img");
    const mount = images.mountImages(root, { neutral: ["#302723", "#f1e4cd"] });
    await mount.ready();
    const during = {
      srcset: img.getAttribute("srcset") === `${fixture} 1x`,
      canvas: img.nextElementSibling instanceof HTMLCanvasElement,
      broken: broken.getAttribute("data-huet-recolored"),
      brokenVisible: getComputedStyle(broken).visibility,
      brokenCanvas: broken.nextElementSibling instanceof HTMLCanvasElement,
    };
    mount.destroy();
    return during;
  });
  expect(result).toEqual({
    srcset: true,
    canvas: true,
    broken: "original",
    brokenVisible: "visible",
    brokenCanvas: false,
  });
});

test("mountImages never paints the original", async ({ page }) => {
  await setup(page);
  const frames = await page.evaluate(async () => {
    const { images, core, fixture } = window as any;
    const root = document.createElement("div");
    document.body.prepend(root);
    const sunset = { neutral: ["#242744", "#ffe173"], colorModel: "hcl" };
    const mount = images.mountImages(root, sunset);
    const frames: string[] = [];
    let sampling = true;
    const sample = () => {
      for (const img of root.querySelectorAll("img")) {
        const style = getComputedStyle(img);
        // Recolored images keep showing their box, with their pixels out of view.
        const painted = style.objectPosition !== "-100000px -100000px";
        if (style.visibility === "visible" && style.display !== "none" && painted && img.complete) frames.push("original");
      }
      if (root.querySelector("canvas")) frames.push("recolored");
      if (sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    const add = () => {
      const img = Object.assign(document.createElement("img"), { src: `${fixture}#${Math.random()}` });
      img.setAttribute("data-huet-recolor", "");
      root.append(img);
      return img;
    };
    // An image added after mounting, and one whose src changes.
    const changed = add();
    await new Promise((r) => setTimeout(r, 50));
    await mount.ready();
    changed.src = `${fixture}#changed`;
    add();
    await new Promise((r) => setTimeout(r, 50));
    await mount.ready();
    mount.update({ neutral: ["#302723", "#f1e4cd"] });
    await mount.ready();
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
    sampling = false;
    mount.destroy();
    return frames;
  });
  expect(frames).toContain("recolored");
  expect(frames).not.toContain("original");
});

test("mountImages redraws once per frame, and only near the viewport", async ({ page }) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const { images, core, fixture, frames } = window as any;
    let draws = 0;
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: any[]) {
      if (this.canvas.hasAttribute("data-huet-image")) draws++;
      return (drawImage as any).apply(this, args);
    };
    const root = document.createElement("div");
    root.innerHTML = `<img data-huet-recolor src="${fixture}" alt=""><div style="height: 500vh"></div><img data-huet-recolor id="far" src="${fixture}#far" alt="">`;
    document.body.prepend(root);
    window.scrollTo(0, 0);
    const [near, far] = root.querySelectorAll("img");
    const mount = images.mountImages(root, { neutral: ["#302723", "#ffffff"] });
    await frames(5);
    const initially = { near: !!near.nextElementSibling?.matches("canvas"), far: far.nextElementSibling !== null };

    draws = 0;
    for (const dark of ["#111111", "#222222", "#333333", "#444444"]) mount.update({ neutral: [dark, "#ffffff"] });
    await frames(3);
    const burst = draws;

    far.scrollIntoView();
    await frames(5);
    const scrolled = far.nextElementSibling instanceof HTMLCanvasElement;
    mount.destroy();
    window.scrollTo(0, 0);
    return { initially, burst, scrolled };
  });
  expect(result.initially).toEqual({ near: true, far: false });
  // Four updates in one frame draw the visible image once.
  expect(result.burst).toBe(1);
  expect(result.scrolled).toBe(true);
});

test("recolorImage matches on the GPU and CPU", async ({ browser }) => {
  const render = async (webgl: boolean) => {
    const page = await browser.newPage();
    await setup(page, { webgl });
    const data = await page.evaluate(async () => {
      const { images, core, fixture } = window as any;
      const image = new Image();
      image.src = fixture;
      await image.decode();
      const canvas = images.recolorImage(image, { neutral: ["#233b91", "#ffffff"] }, { strength: 0.8 });
      return Array.from(canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data) as number[];
    });
    await page.close();
    return data;
  };
  const [gpu, cpu] = [await render(true), await render(false)];
  expect(gpu.length).toBe(cpu.length);
  let worst = 0;
  for (let i = 0; i < gpu.length; i++) worst = Math.max(worst, Math.abs(gpu[i] - cpu[i]));
  // The GPU stores the LUT in 8 bits; both interpolate trilinearly.
  expect(worst).toBeLessThanOrEqual(3);
});
