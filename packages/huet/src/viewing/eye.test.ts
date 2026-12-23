import { describe, expect, it } from "vitest";
import { ageFactor, detectable, discOf, glareSpread, kept, rings, seenLightness, stepScale } from "./eye";

const observer = { age: 35, pigment: 0.5, scatter: 1, threshold: 1, floor: 0.003 };

describe("the eye's spread of light", () => {
  it("agrees with the CIE general disability glare equation between 1 and 30 degrees", () => {
    // Equation 11 of CIE 135/1: the simpler form the full function was written to match.
    const general = (theta: number, age: number, p: number) =>
      10 / theta ** 3 + (5 / theta ** 2 + (0.1 * p) / theta) * (1 + (age / 62.5) ** 4) + 2.5e-3 * p;
    for (const age of [20, 35, 60, 75])
      for (const pigment of [0, 0.5, 1])
        for (const theta of [1, 2, 5, 10, 20, 30]) {
          const ratio = glareSpread(theta, { age, pigment, scatter: 1 }) / general(theta, age, pigment);
          expect(ratio, `${theta}° at ${age}, pigment ${pigment}`).toBeGreaterThan(0.75);
          expect(ratio, `${theta}° at ${age}, pigment ${pigment}`).toBeLessThan(1.35);
        }
  });

  it("is the age-adjusted Stiles-Holladay rule, 10/θ², to within a factor of 1.5 from 3 to 30 degrees", () => {
    for (const theta of [3, 5, 10, 20, 30]) {
      const ratio = glareSpread(theta, observer) / ((10 * (1 + (35 / 70) ** 4)) / theta ** 2);
      expect(ratio).toBeGreaterThan(0.6);
      expect(ratio).toBeLessThan(1.5);
    }
  });

  it("cuts into rings whose shares sum to 1", () => {
    const sum = rings(observer).reduce((total, ring) => total + ring.weight, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  it("puts about 30% of the light within a minute of arc, as the CIE report says", () => {
    const within = (degrees: number, viewer = observer) =>
      rings(viewer).filter((ring) => ring.outer <= degrees * 1.001).reduce((total, ring) => total + ring.weight, 0);
    expect(within(1 / 60)).toBeGreaterThan(0.25);
    expect(within(1 / 60)).toBeLessThan(0.4);
    // What lands more than a degree away is the veil: about 6% at 35, and more with age.
    expect(1 - within(1)).toBeGreaterThan(0.05);
    expect(1 - within(1)).toBeLessThan(0.08);
    expect(1 - within(1, { ...observer, age: 70 })).toBeGreaterThan(1.5 * (1 - within(1)));
    expect(1 - within(1, { ...observer, scatter: 2 })).toBeGreaterThan(1.4 * (1 - within(1)));
  });
});

describe("detection thresholds", () => {
  it("joins up where Adrian's three luminance ranges meet", () => {
    for (const boundary of [0.6, 0.00418])
      for (const size of [1, 10, 60]) {
        const below = detectable(boundary * 0.999, size), above = detectable(boundary * 1.001, size);
        expect(Math.abs(below / above - 1)).toBeLessThan(0.04);
      }
  });

  it("follows Weber's law for large details in daylight: under 1% of the background", () => {
    for (const L of [50, 100, 250, 500]) {
      const fraction = detectable(L, 60) / L;
      expect(fraction).toBeGreaterThan(0.006);
      expect(fraction).toBeLessThan(0.01);
    }
  });

  it("asks more of small details, and much more of them in the dark", () => {
    expect(detectable(100, 3)).toBeGreaterThan(3 * detectable(100, 60));
    const penalty = (L: number) => detectable(L, 3) / detectable(L, 60);
    expect(penalty(1)).toBeGreaterThan(2 * penalty(100));
    // Small enough, and what counts is the light in the detail: Ricco's law.
    expect(detectable(100, 1) / detectable(100, 2)).toBeGreaterThan(3);
  });

  it("rises with age", () => {
    expect(ageFactor(23)).toBeCloseTo(1, 1);
    expect(ageFactor(60)).toBeCloseTo(1.77, 1);
    expect(ageFactor(70)).toBeGreaterThan(ageFactor(60));
  });

  it("treats a long hairline as a disc of its width times a degree", () => {
    expect(discOf(1.4, 2000)).toBeCloseTo(Math.sqrt((4 / Math.PI) * 1.4 * 60), 6);
    expect(discOf(10, 10)).toBeCloseTo(11.28, 2);
  });
});

describe("the scale of just-noticeable steps", () => {
  const scale = stepScale(60, observer);

  it("counts one step per detection threshold", () => {
    for (const L of [0.01, 1, 30, 300]) {
      const step = detectable(L, 60) * ageFactor(35);
      expect(scale.steps(L + step) - scale.steps(L)).toBeGreaterThan(0.9);
      expect(scale.steps(L + step) - scale.steps(L)).toBeLessThan(1.05);
    }
  });

  it("converts back", () => {
    for (const L of [1e-7, 0.003, 0.5, 80, 4000]) expect(scale.luminance(scale.steps(L)) / L).toBeCloseTo(1, 5);
    expect(scale.steps(0)).toBe(0);
  });

  it("has fewer steps for a smaller detail and for an older eye", () => {
    const range = (s: ReturnType<typeof stepScale>) => s.steps(500) - s.steps(0.5);
    expect(range(stepScale(3, observer))).toBeLessThan(range(scale) / 3);
    expect(range(stepScale(60, { ...observer, age: 65 }))).toBeLessThan(range(scale) / 1.5);
  });

});

describe("how light a luminance looks", () => {
  const lstar = (Y: number) => (Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y);

  it("is CIE L*, moved up by 16, wherever L* is a cube root", () => {
    for (const Y of [0.01, 0.05, 0.18, 0.5, 1]) expect(seenLightness(Y) - 16).toBeCloseTo(lstar(Y), 9);
  });

  it("puts black and white closer together under a veil, and takes most from the dark end", () => {
    const apart = (a: number, b: number, veil: number) => seenLightness(a, veil) - seenLightness(b, veil);
    expect(apart(1, 0, 0.02)).toBeLessThan(apart(1, 0, 0.005));
    // A step next to black loses half its strength between 0.5% and 2.5%. The same step next to white loses 2%.
    expect(apart(0.0056, 0, 0.025) / apart(0.0056, 0, 0.005)).toBeLessThan(0.5);
    expect(apart(1, 0.871, 0.025) / apart(1, 0.871, 0.005)).toBeGreaterThan(0.97);
  });

  it("matches L*'s straight toe when the veil is 0.9% of white", () => {
    // L* rises 903.3 per unit of luminance next to black. So does the cube root with this much veil.
    const slope = (seenLightness(1e-5, 0.0089) - seenLightness(0, 0.0089)) / 1e-5;
    expect(slope / (24389 / 27)).toBeGreaterThan(0.95);
    expect(slope / (24389 / 27)).toBeLessThan(1.05);
  });
});

describe("how much of a detail's light stays on it", () => {
  const spread = rings(observer);
  it("is nearly all of it for a large fill and a fraction for a hairline", () => {
    expect(kept(240, 240, spread)).toBeGreaterThan(0.93);
    expect(kept(60, 22, spread)).toBeGreaterThan(0.8);
    // One pixel of a laptop screen is about 0.7 minutes of arc across.
    expect(kept(0.7, 200, spread)).toBeGreaterThan(0.2);
    expect(kept(0.7, 200, spread)).toBeLessThan(0.45);
    expect(kept(0.7, 0.7, spread)).toBeLessThan(kept(0.7, 200, spread));
  });
  it("grows with either side", () => {
    const sizes = [0.5, 1, 2, 5, 10, 30, 100];
    for (let i = 1; i < sizes.length; i++) {
      expect(kept(sizes[i], 10, spread)).toBeGreaterThan(kept(sizes[i - 1], 10, spread));
      expect(kept(10, sizes[i], spread)).toBeGreaterThan(kept(10, sizes[i - 1], spread));
    }
    expect(kept(6, 20, spread)).toBeCloseTo(kept(20, 6, spread), 9);
  });
});
