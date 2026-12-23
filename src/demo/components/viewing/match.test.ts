import { describe, expect, it } from "vitest";
import { macBookPro16, rooms, studioDisplay, typicalViewer } from "huet/viewing";
import type { Setup } from "./fit";
import { fit, hexOf, lightOf, predict, shadows, valueOf, type Matched } from "./match";

const setup: Setup = {
  display: { ...macBookPro16, white: 171 },
  room: rooms["lit room"],
  viewer: typicalViewer,
  screen: { width: 1728, height: 1117 },
};
/** What a viewer the model describes exactly would set. */
const matches = (actual: Setup): Matched => predict(actual);

describe("grays as channel values", () => {
  it("convert to luminance and back", () => {
    for (const value of [0, 3, 17, 28.4, 128, 240, 255]) expect(valueOf(lightOf(value))).toBeCloseTo(value, 9);
    expect(lightOf(17)).toBeCloseTo(0.0056, 4);
    expect(hexOf(16.6)).toBe("#111111");
    expect(hexOf(300)).toBe("#ffffff");
  });
});

describe("what the model expects in the matching test", () => {
  const expected = predict(setup);

  it("is #111111 for half-lit stripes of #1b1b1b", () => {
    expect(hexOf(expected.shadow)).toBe("#111111");
  });

  it("is about #111111 on black for #f0f0f0 on white in a lit room, darker in the dark and lighter in an office", () => {
    expect(expected.pages).toBeGreaterThan(15);
    expect(expected.pages).toBeLessThan(20);
    const dark = predict({ ...setup, room: rooms["pitch black"], display: { ...macBookPro16, white: 40 } });
    const office = predict({ ...setup, room: rooms["bright office"], display: { ...macBookPro16, white: 279 } });
    expect(dark.pages).toBeLessThan(expected.pages - 3);
    expect(office.pages).toBeGreaterThan(expected.pages + 3);
    // It doesn't know about labels.
    expect(expected.labels).toBe(expected.pages);
  });

  it("is a much lighter gray inside a black card in a white page than on a black page", () => {
    expect(expected.card).toBeGreaterThan(40);
    expect(expected.card).toBeLessThan(60);
    // Most of that light is spread by the eye's optics within a degree, which the scatter setting doesn't scale.
    expect(Math.abs(predict({ ...setup, viewer: { ...typicalViewer, scatter: 2 } }).card - expected.card)).toBeLessThan(6);
    // An older eye spreads more.
    expect(predict({ ...setup, viewer: { ...typicalViewer, age: 70 } }).card).toBeGreaterThan(expected.card);
  });

  it("is a lighter gray for a small square than for a large block", () => {
    expect(expected.small).toBeGreaterThan(30);
    expect(expected.small).toBeLessThan(40);
  });

  it("asks for a lighter gray on black the higher the eye's floor", () => {
    const floors = [0, 0.003, 0.01, 0.02, 0.04].map((floor) => predict({ ...setup, viewer: { ...typicalViewer, floor } }).pages);
    for (let i = 1; i < floors.length; i++) expect(floors[i]).toBeGreaterThan(floors[i - 1] + 1);
    // At 2%, about #1b1b1b: where hand-tuned dark themes put their first step.
    expect(floors[3]).toBeGreaterThan(24);
    expect(floors[3]).toBeLessThan(32);
  });
});

describe("fitting the model to someone's matches", () => {
  it("finds nothing to change for the viewer it already describes", () => {
    const found = fit(matches(setup), setup);
    expect(found.floor).toBeCloseTo(typicalViewer.floor, 5);
    expect(found.fitted).toBe(true);
    // The card's match implies the stray light the model has there.
    expect(found.card!.implied / found.card!.model).toBeGreaterThan(0.97);
    expect(found.card!.implied / found.card!.model).toBeLessThan(1.03);
    expect(found.card!.model).toBeGreaterThan(0.02);
  });

  it("recovers a viewer's floor from their matches", () => {
    for (const display of [setup.display, { ...studioDisplay, white: 200 }])
      for (const floor of [0.001, 0.015, 0.03]) {
        const actual = { ...setup, display, viewer: { ...typicalViewer, floor } };
        const found = fit(matches(actual), { ...setup, display });
        expect(found.floor).toBeCloseTo(floor, 5);
        for (const key of ["pages", "card", "small"] as const) expect(found.predicted[key]).toBeCloseTo(matches(actual)[key]!, 3);
      }
  });

  it("reports the light over black a match implies: the model's stray light plus the floor", () => {
    const found = fit({ pages: 28 }, setup);
    // #1c1c1c on black to match #f0f0f0 on white takes about 2% of white over the black.
    expect(found.veil).toBeGreaterThan(0.018);
    expect(found.veil).toBeLessThan(0.03);
    expect(found.floor).toBeLessThan(found.veil!);
    expect(found.card).toBeNull();
  });

  it("sets the floor to none when the match is darker than the model's stray light allows", () => {
    const found = fit({ pages: 8 }, setup);
    expect(found.floor).toBe(0);
    expect(found.fitted).toBe(true);
  });

  it("reports the light over the card that its match implies, which grows with the gray that was needed", () => {
    const implied = [30, 40, 50, 70].map((value) => fit({ card: value }, setup).card!.implied);
    for (let i = 1; i < implied.length; i++) expect(implied[i]).toBeGreaterThan(implied[i - 1]);
    // The fixed fill itself means no more light than the black page has.
    expect(fit({ card: 28 }, setup).card!.implied).toBeLessThan(0.01);
    const found = fit({ card: 48 }, setup);
    expect(found.fitted).toBe(false);
    expect(found.floor).toBe(typicalViewer.floor);
    expect(found.veil).toBeNull();
    expect(fit({}, setup).fitted).toBe(false);
  });
});

describe("what the stripes say about the screen", () => {
  it("is sRGB at #111111, and darker at #141414, where a plain 2.2 gamma puts it", () => {
    expect(shadows(17)).toBe("as sRGB says");
    expect(shadows(16)).toBe("as sRGB says");
    // (27 / 255) ** 2.2 / 2 is the light of (19.7 / 255) ** 2.2.
    expect(255 * ((27 / 255) ** 2.2 / 2) ** (1 / 2.2)).toBeCloseTo(19.7, 1);
    expect(shadows(19.7)).toBe("darker than sRGB says");
    expect(shadows(14)).toBe("lighter than sRGB says");
  });
});
