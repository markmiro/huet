import { describe, expect, it } from "vitest";
import { autoBrightness, macBookPro16, pageOfBoxes, rooms, seenLightness, stepScale, typicalViewer, viewing } from "./index";

/*
  One person's eyes, as a check on the model. On 17 November 2026 Mark set
  these by hand in the by-eye step tuner (PR #93): for each background, eleven
  grays from that background to black or white, each moved until every step
  looked as big as the next. One rough pass, on a black page, on his own
  screen, in a room nobody measured. The values are CIE L*.

  docs/viewing-light.md quotes the numbers these tests check.
*/
const rows = [
  [0, 9, 22.6, 34.6, 46.2, 54.7, 64.5, 73.7, 80.2, 91.4, 100],
  [16.6, 22.5, 29, 37.8, 47.7, 56.5, 65.9, 75.1, 83.2, 91.8, 100],
  [28.4, 35.4, 42.4, 49.8, 57, 65, 72.2, 79.5, 86.3, 93.4, 100],
  [38.2, 43.7, 50.1, 56.5, 63.3, 68.9, 76.2, 82, 88.1, 94.1, 100],
  [47.6, 53.2, 58.6, 63.6, 69.2, 74.8, 79.5, 84.9, 89.9, 95.1, 100],
  [56.7, 59.7, 63.9, 67.9, 71.8, 75.7, 80.4, 84.9, 90.8, 95.4, 100],
  [65.5, 69, 72.6, 76.2, 79.5, 83.1, 86.3, 89.9, 93.4, 96.9, 100],
  [83.1, 77.3, 71.8, 63.3, 56.8, 48.2, 40.3, 32.8, 23.5, 13.7, 0],
  [91.6, 83.8, 75.9, 68.1, 60.2, 52, 44.6, 35.6, 26.5, 16.2, 0],
  [100, 92.3, 82.7, 74.8, 65.1, 56.3, 47.2, 37.8, 28, 18.2, 0],
];

const luminanceOf = (L: number) => (L > 8 ? ((L + 16) / 116) ** 3 : (L * 27) / 24389);
const lstar = (Y: number) => (Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y);
const encoded = (Y: number) => (Y <= 0.0031308 ? 12.92 * Y : 1.055 * Y ** (1 / 2.4) - 0.055);

/** The L* of eleven grays between a row's ends that are evenly spaced on `scale` (a rising function of luminance). */
function even(row: number[], scale: (Y: number) => number): number[] {
  const first = luminanceOf(row[0]), last = luminanceOf(row[10]);
  return row.map((_, i) => {
    const target = scale(first) + ((scale(last) - scale(first)) * i) / 10;
    let low = Math.min(first, last), high = Math.max(first, last);
    for (let k = 0; k < 60; k++) {
      const mid = (low + high) / 2;
      if (scale(mid) < target) low = mid;
      else high = mid;
    }
    return lstar((low + high) / 2);
  });
}
/** How far a way of spacing is from what he set, over every row: the root mean square, in L*. */
const miss = (spaced: (row: number[]) => number[]) => {
  let sum = 0;
  for (const row of rows) spaced(row).forEach((value, i) => (sum += (value - row[i]) ** 2));
  return Math.sqrt(sum / (rows.length * 11));
};

/** The tuner as he saw it: a band across the page in the row's background, with 72 × 112 swatches from its left. */
function tuner(row: number[], room: keyof typeof rooms) {
  const width = 1728, height = 1117;
  const gray = (L: number) => [0, 1, 2].map(() => encoded(luminanceOf(L))) as unknown as readonly [number, number, number];
  const boxes = [{ x: 8, y: 180, width: width - 16, height: 360, color: gray(row[0]) }];
  row.forEach((L, i) => boxes.push({ x: 24 + 72 * i, y: 196, width: 72, height: 112, color: gray(L) }));
  const white = autoBrightness(rooms[room].illuminance);
  const model = viewing({
    display: { ...macBookPro16, white },
    room: rooms[room],
    viewer: typicalViewer,
    page: pageOfBoxes(boxes, { width, height }, [0, 0, 0], 256),
  });
  /** Stray light on swatch `i`, as a fraction of white. */
  const stray = (i: number) => model.light(luminanceOf(row[i]), (24 + 72 * i + 36) / width, (196 + 56) / height).flare;
  return { stray, white };
}
/** The stray light where a row is darkest: between its two darkest swatches. */
const darkEnd = (row: number[], room: keyof typeof rooms) => {
  const { stray } = tuner(row, room);
  return Math.max(0, row[0] < row[10] ? (stray(0) + stray(1)) / 2 : (stray(9) + stray(10)) / 2);
};
/** Steps even in seen lightness: the cube root of luminance plus the model's stray light and `floor`. */
const seen = (room: keyof typeof rooms, floor: number) => (row: number[]) => {
  const veil = darkEnd(row, room) + floor;
  return even(row, (Y) => seenLightness(Y, veil));
};

describe("one person's by-eye gray steps", () => {
  it("make the step into black much bigger on light backgrounds, and no bigger on dark ones", () => {
    const next = (row: number[], i: number) => Math.abs(row[i + 1] - row[i]) / (Math.abs(row[10] - row[0]) / 10);
    // Rows on #cfcfcf, #e7e7e7 and white: the last step, into black, is 1.65 to 1.8 even L* steps.
    for (const row of rows.slice(7)) expect(next(row, 9)).toBeGreaterThan(1.6);
    // Rows on black to #9f9f9f: the step nearest black is at most one.
    for (const row of rows.slice(0, 7)) expect(next(row, 0)).toBeLessThan(1.1);
  });

  it("are stray light the model predicts without being fitted: 2 to 3% where a white row meets black", () => {
    for (const room of ["dim", "lit room"] as const) {
      // He needed about 2.5% there (the best single veil for each of the three light rows).
      expect(darkEnd(rows[9], room)).toBeGreaterThan(0.02);
      expect(darkEnd(rows[9], room)).toBeLessThan(0.03);
      expect(darkEnd(rows[7], room)).toBeGreaterThan(0.012);
      // On the black row there's a tenth of that.
      expect(darkEnd(rows[0], room)).toBeLessThan(0.006);
    }
  });

  it("fit the cube root of luminance plus that stray light, better than L* or a count of thresholds", () => {
    const plain = miss((row) => even(row, lstar));
    const cubeRoot = miss(seen("lit room", typicalViewer.floor));
    // Round 1's scale: one step per detection threshold at each luminance
    const thresholds = miss((row) => {
      const { white } = tuner(row, "lit room"), veil = darkEnd(row, "lit room");
      const scale = stepScale(60, typicalViewer);
      return even(row, (Y) => scale.steps(white * (Y + veil)));
    });
    expect(plain).toBeGreaterThan(3.2);
    expect(cubeRoot).toBeLessThan(1.4);
    expect(thresholds).toBeGreaterThan(5);
    // A third is the exponent that fits. A quarter or 0.43 (CIECAM16's on black) are worse.
    const power = (exponent: number) =>
      miss((row) => {
        const veil = darkEnd(row, "lit room") + typicalViewer.floor;
        return even(row, (Y) => ((Y + veil) / (1 + veil)) ** exponent);
      });
    expect(power(1 / 3)).toBeCloseTo(cubeRoot, 6);
    expect(power(0.25)).toBeGreaterThan(cubeRoot * 1.5);
    expect(power(0.43)).toBeGreaterThan(cubeRoot * 1.5);
  });

  it("put the eye's floor between 0 and 0.7% of white, depending on how bright his room was", () => {
    const floors = [0, 0.001, 0.002, 0.003, 0.005, 0.007, 0.01, 0.015, 0.02];
    const best = (room: keyof typeof rooms) => floors.reduce((a, b) => (miss(seen(room, b)) < miss(seen(room, a)) ? b : a));
    expect(best("bright office")).toBe(0);
    expect(best("lit room")).toBeLessThanOrEqual(0.003);
    expect(best("dim")).toBeGreaterThanOrEqual(0.003);
    expect(best("dim")).toBeLessThanOrEqual(0.007);
    // 2%, the veil that would halve a 5 L* step on black, fits worse than no floor at all in any of them.
    for (const room of ["dim", "lit room", "bright office"] as const) expect(miss(seen(room, 0.02))).toBeGreaterThan(miss(seen(room, 0)));
  });
});
