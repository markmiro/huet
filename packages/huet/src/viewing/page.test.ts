import { describe, expect, it } from "vitest";
import { meanLight, pageOfBoxes, pageOfPixels, uniformPage } from "./page";

const white = [1, 1, 1] as const, black = [0, 0, 0] as const;

describe("a page as a grid of light", () => {
  it("paints boxes in order, each over what's under it", () => {
    const page = pageOfBoxes(
      [
        { x: 0, y: 0, width: 50, height: 100, color: black },
        { x: 0, y: 0, width: 25, height: 100, color: white },
      ],
      { width: 100, height: 100 },
      white,
      4,
    );
    expect([page.columns, page.rows]).toEqual([4, 4]);
    expect([...page.light.slice(0, 4)]).toEqual([1, 0, 1, 1]);
    expect(meanLight(page)).toBeCloseTo(0.75, 6);
  });

  it("covers a cell by the share of it a box overlaps", () => {
    const page = pageOfBoxes([{ x: 0, y: 0, width: 12.5, height: 100, color: black }], { width: 100, height: 100 }, white, 4);
    // Half the first cell is black. Colors blend as a browser blends them, so it's #808080's light, not half of white's.
    expect(page.light[0]).toBeCloseTo(0.214, 2);
    expect(page.light[1]).toBe(1);
  });

  it("thins a box by its cover, as text thins its line", () => {
    const solid = pageOfBoxes([{ x: 0, y: 0, width: 100, height: 100, color: white }], { width: 100, height: 100 }, black, 2);
    const text = pageOfBoxes([{ x: 0, y: 0, width: 100, height: 100, color: white, cover: 0.18 }], { width: 100, height: 100 }, black, 2);
    expect(meanLight(solid)).toBe(1);
    expect(meanLight(text)).toBeGreaterThan(0.01);
    expect(meanLight(text)).toBeLessThan(0.05);
  });

  it("keeps the screen's shape and ignores what falls outside it", () => {
    const page = pageOfBoxes([{ x: -50, y: -50, width: 80, height: 80, color: black }], { width: 1728, height: 1117 }, white, 64);
    expect([page.columns, page.rows]).toEqual([64, 41]);
    expect(page.light[0]).toBe(0);
    expect(page.light[page.light.length - 1]).toBe(1);
  });

  it("averages pixels by their light, not their code values", () => {
    // Two pixels, black and white, in one cell: half of white's light.
    const page = pageOfPixels({ data: [0, 0, 0, 255, 255, 255, 255, 255], width: 2, height: 1 }, 1);
    expect(page.light[0]).toBeCloseTo(0.5, 6);
    const grid = pageOfPixels({ data: new Uint8ClampedArray(8 * 4 * 4).fill(255), width: 8, height: 4 }, 4);
    expect([grid.columns, grid.rows]).toEqual([4, 2]);
    expect(meanLight(grid)).toBeCloseTo(1, 6);
  });

  it("has a one-cell page for a single color", () => {
    expect(meanLight(uniformPage(0.2))).toBeCloseTo(0.2, 6);
  });
});
