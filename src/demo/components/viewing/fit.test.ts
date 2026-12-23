import { describe, expect, it } from "vitest";
import { macBookPro16, rooms, typicalViewer } from "huet/viewing";
import { fit, impliedStrayLight, predict, strayLight, trials, type Measured, type Setup } from "./fit";

const setup: Setup = {
  display: macBookPro16,
  room: rooms["pitch black"],
  viewer: typicalViewer,
  screen: { width: 1728, height: 1117 },
};
const by = Object.fromEntries(trials.map((trial) => [trial.key, trial]));
/** What a viewer the model describes exactly would report. */
const report = (actual: Setup): Measured => Object.fromEntries(trials.map((trial) => [trial.key, predict(trial, actual)]));

describe("what the model expects in the eye check", () => {
  it("is a patch under 1% from white, and far fainter ones on black", () => {
    const seen = report(setup);
    expect(seen.white).toBeGreaterThan(0.001);
    expect(seen.white).toBeLessThan(0.01);
    expect(seen.black).toBeLessThan(seen.far! / 10);
    // The closer the white, the more of it the eye scatters onto the panel.
    expect(seen.near).toBeGreaterThan(seen.far! * 1.5);
  });
  it("is more stray light in the small panel than the large one", () => {
    expect(strayLight(by.near, setup)).toBeGreaterThan(strayLight(by.far, setup) * 1.5);
    expect(strayLight(by.far, setup)).toBeGreaterThan(0.005);
  });
});

describe("fitting the model to what someone reports", () => {
  it("changes nothing for the viewer it already describes", () => {
    const found = fit(report(setup), setup);
    expect(found.threshold).toBeCloseTo(1, 2);
    expect(found.scatter).toBeCloseTo(1, 2);
    expect(found.illuminance).toBe(0);
  });
  it("recovers a viewer who needs more contrast and scatters more, in a room that isn't dark", () => {
    const actual: Setup = {
      ...setup,
      viewer: { ...typicalViewer, threshold: 1.6, scatter: 1.8 },
      room: { ...setup.room, illuminance: 120 },
    };
    const found = fit(report(actual), setup);
    expect(found.threshold / 1.6).toBeCloseTo(1, 1);
    expect(found.scatter / 1.8).toBeCloseTo(1, 1);
    expect(found.illuminance / 120).toBeCloseTo(1, 1);
    expect(found.fitted).toEqual({ threshold: true, illuminance: true, scatter: true });
  });
  it("fits what it can from the trials it has", () => {
    const actual: Setup = { ...setup, viewer: { ...typicalViewer, threshold: 2 } };
    const found = fit({ white: predict(by.white, actual) }, setup);
    expect(found.threshold).toBeCloseTo(2, 1);
    expect(found.fitted).toEqual({ threshold: true, illuminance: false, scatter: false });
    expect(found.scatter).toBe(1);
  });
});

describe("the stray light a measurement implies", () => {
  it("is what the model had, when the model made the measurement", () => {
    for (const key of ["near", "far"] as const) {
      const implied = impliedStrayLight(predict(by[key], setup), setup)!;
      expect(implied / strayLight(by[key], setup)).toBeCloseTo(1, 1);
    }
  });
  it("is null for a patch fainter than total darkness allows", () => {
    expect(impliedStrayLight(1e-9, setup)).toBeNull();
  });
});
