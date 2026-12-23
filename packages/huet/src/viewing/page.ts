/*
  The page as a light source: a coarse grid of how much light each part of the
  screen emits. The model needs where the bright areas are and how big, since
  the eye scatters their light onto everything else.
*/

/** How much light each part of a full-screen page emits. */
export interface Page {
  columns: number;
  rows: number;
  /** Relative luminance (0 black, 1 white) of each cell, row by row from the top left. */
  light: Float32Array;
}

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Relative luminance of gamma-encoded sRGB channels from 0 to 1. */
const luminanceOf = (r: number, g: number, b: number) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** A page that's one color all over. `light` is its relative luminance, from 0 to 1. */
export function uniformPage(light: number): Page {
  return { columns: 1, rows: 1, light: Float32Array.of(light) };
}

/** The mean relative luminance of a page. */
export function meanLight(page: Page): number {
  let sum = 0;
  for (const value of page.light) sum += value;
  return sum / page.light.length;
}

/** A filled box on a page. Later boxes paint over earlier ones. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Gamma-encoded sRGB channels, each from 0 to 1. */
  color: readonly [number, number, number];
  /** How much of the box the color covers, from 0 to 1: its opacity, or the share of a text line that's ink. Defaults to 1. */
  cover?: number;
}

/**
 * A page from boxes painted in order onto `background`, on a grid `columns`
 * wide. Positions and `size` share any unit. Colors blend as a browser blends
 * them, in gamma-encoded sRGB.
 */
export function pageOfBoxes(
  boxes: Iterable<Box>,
  size: { width: number; height: number },
  background: readonly [number, number, number] = [1, 1, 1],
  columns = 64,
): Page {
  const rows = Math.max(1, Math.round((columns * size.height) / size.width));
  const paint = new Float32Array(columns * rows * 3);
  for (let i = 0; i < paint.length; i += 3) paint.set(background, i);
  const cellW = size.width / columns, cellH = size.height / rows;
  for (const box of boxes) {
    const cover = box.cover ?? 1;
    if (!(cover > 0) || !(box.width > 0) || !(box.height > 0)) continue;
    const left = Math.max(0, box.x), right = Math.min(size.width, box.x + box.width);
    const top = Math.max(0, box.y), bottom = Math.min(size.height, box.y + box.height);
    if (right <= left || bottom <= top) continue;
    const lastColumn = Math.min(columns - 1, Math.floor((right - 1e-9) / cellW));
    const lastRow = Math.min(rows - 1, Math.floor((bottom - 1e-9) / cellH));
    for (let row = Math.floor(top / cellH); row <= lastRow; row++) {
      const overlapY = Math.min(bottom, (row + 1) * cellH) - Math.max(top, row * cellH);
      for (let column = Math.floor(left / cellW); column <= lastColumn; column++) {
        const overlapX = Math.min(right, (column + 1) * cellW) - Math.max(left, column * cellW);
        // A box over part of a cell covers that share of it.
        const share = cover * Math.max(0, overlapX / cellW) * Math.max(0, overlapY / cellH);
        const i = (row * columns + column) * 3;
        for (let c = 0; c < 3; c++) paint[i + c] += (box.color[c] - paint[i + c]) * share;
      }
    }
  }
  const light = new Float32Array(columns * rows);
  for (let i = 0; i < light.length; i++) light[i] = luminanceOf(paint[i * 3], paint[i * 3 + 1], paint[i * 3 + 2]);
  return { columns, rows, light };
}

/**
 * A page from its pixels: RGBA bytes in sRGB, as `ImageData` or a decoded
 * screenshot gives them. Each cell is the mean light of the pixels in it.
 */
export function pageOfPixels(image: { data: ArrayLike<number>; width: number; height: number }, columns = 64): Page {
  columns = Math.min(columns, image.width);
  const rows = Math.max(1, Math.min(image.height, Math.round((columns * image.height) / image.width)));
  const sum = new Float64Array(columns * rows), count = new Uint32Array(columns * rows);
  const byte = Float64Array.from({ length: 256 }, (_, i) => linear(i / 255));
  for (let y = 0; y < image.height; y++) {
    const row = Math.min(rows - 1, Math.floor((y * rows) / image.height));
    for (let x = 0; x < image.width; x++) {
      const i = (y * image.width + x) * 4;
      const cell = row * columns + Math.min(columns - 1, Math.floor((x * columns) / image.width));
      sum[cell] += 0.2126 * byte[image.data[i]] + 0.7152 * byte[image.data[i + 1]] + 0.0722 * byte[image.data[i + 2]];
      count[cell]++;
    }
  }
  return { columns, rows, light: Float32Array.from(sum, (value, i) => value / Math.max(1, count[i])) };
}

/** Of a line of text's box, the share that's ink. An estimate for body text at a regular weight. */
const inkShare = 0.18;

/**
 * A page from what an element shows, read from the DOM: background colors,
 * text, and images, canvases and videos (as their average color). It assumes
 * the element fills the screen. It's an estimate: elements paint in document
 * order, and background images and gradients, borders, shadows and SVG
 * drawings are left out. Browser only.
 */
export function pageOfElement(root: HTMLElement, columns = 64): Page {
  const document = root.ownerDocument, view = document.defaultView!;
  const frame = root.getBoundingClientRect();
  const probe = document.createElement("canvas");
  probe.width = probe.height = 1;
  const context = probe.getContext("2d", { willReadFrequently: true });
  const colors = new Map<string, readonly [number, number, number, number]>();
  /** Any CSS color as sRGB channels and opacity, each from 0 to 1. */
  const colorOf = (css: string) => {
    let color = colors.get(css);
    if (!color) {
      color = [0, 0, 0, 0];
      if (context) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = "#000";
        context.fillStyle = css;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
        // The canvas holds the color times its opacity.
        color = a ? [r / a, g / a, b / a, a / 255] : color;
      }
      colors.set(css, color);
    }
    return color;
  };
  /** The average color of an image, canvas or video frame, or mid-gray when the browser won't let it be read. */
  const averageOf = (media: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement): readonly [number, number, number] => {
    try {
      if (!context) throw new Error("no canvas");
      context.clearRect(0, 0, 1, 1);
      context.drawImage(media, 0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return [r / 255, g / 255, b / 255];
    } catch {
      return [0.5, 0.5, 0.5];
    }
  };
  const boxes: Box[] = [];
  const add = (rect: DOMRect, color: readonly [number, number, number], cover: number) =>
    boxes.push({ x: rect.left - frame.left, y: rect.top - frame.top, width: rect.width, height: rect.height, color, cover });
  const range = document.createRange();
  const visit = (el: Element, opacity: number) => {
    const style = view.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return;
    opacity *= Number(style.opacity) || 0;
    if (opacity <= 0) return;
    const rect = el.getBoundingClientRect();
    const [r, g, b, a] = colorOf(style.backgroundColor);
    if (a > 0) add(rect, [r, g, b], a * opacity);
    if (el instanceof view.HTMLImageElement || el instanceof view.HTMLCanvasElement || el instanceof view.HTMLVideoElement)
      add(rect, averageOf(el), opacity);
    const [textR, textG, textB, textA] = colorOf(style.color);
    for (const child of el.childNodes) {
      if (child.nodeType === 1) visit(child as Element, opacity);
      else if (child.nodeType === 3 && textA > 0 && child.nodeValue!.trim()) {
        range.selectNodeContents(child);
        for (const line of range.getClientRects()) add(line, [textR, textG, textB], inkShare * textA * opacity);
      }
    }
  };
  // What shows through wherever the element paints nothing: the nearest ancestor's background, or white.
  let behind: readonly [number, number, number] = [1, 1, 1];
  for (let el = root.parentElement; el; el = el.parentElement) {
    const [r, g, b, a] = colorOf(view.getComputedStyle(el).backgroundColor);
    if (a > 0) {
      behind = [r, g, b];
      break;
    }
  }
  visit(root, 1);
  return pageOfBoxes(boxes, { width: frame.width, height: frame.height }, behind, columns);
}
