import { pageOfBoxes, uniformPage, viewing, type Display, type Room, type Viewer } from "huet/viewing";

/*
  The eye check, as numbers. Each trial shows a square patch in the middle of
  a full screen and asks for the faintest one that can still be seen. The model
  predicts that patch for any viewer and room, so three of its settings can be
  fitted to what someone reports:

    on white             how big a difference this viewer needs    threshold
    on black             how much light the room adds              illuminance
    in a black panel,    how much of the white around the panel    scatter
    inside white         their eye scatters onto it
*/

/** The patch's side, in CSS pixels: about 1.5° at half a meter on a 16-inch MacBook Pro. */
export const patch = 64;

export const trials = [
  { key: "white", name: "On white", field: 1, panel: 0 },
  { key: "near", name: "In a small black panel", field: 0, panel: 200 },
  { key: "far", name: "In a large black panel", field: 0, panel: 560 },
  { key: "black", name: "On black", field: 0, panel: 0 },
] as const;
export type Trial = (typeof trials)[number];
export type TrialKey = Trial["key"];

/** How far each trial's faintest visible patch was from what it sits on, as a relative luminance (0 to 1). */
export type Measured = Partial<Record<TrialKey, number>>;

export interface Setup {
  display: Display;
  room: Room;
  viewer: Viewer;
  /** The screen during the check, in CSS pixels. */
  screen: { width: number; height: number };
}

const model = (trial: Trial, { display, room, viewer, screen }: Setup) => {
  const { width, height } = screen;
  const page = trial.panel
    ? pageOfBoxes(
        [{ x: (width - trial.panel) / 2, y: (height - trial.panel) / 2, width: trial.panel, height: trial.panel, color: [0, 0, 0] }],
        screen,
        [1, 1, 1],
        96,
      )
    : uniformPage(trial.field);
  return viewing({ display: { ...display, pixels: width }, room, viewer, page });
};

/** The faintest patch the model says can be seen in `trial`: its distance from the field, as a relative luminance. */
export function predict(trial: Trial, setup: Setup): number {
  return model(trial, setup).faintest(trial.field, { width: patch, height: patch }, trial.field === 0);
}

/** The stray light on `trial`'s field that the model expects, as a fraction of white. */
export function strayLight(trial: Trial, setup: Setup): number {
  return model(trial, setup).light(trial.field).flare;
}

/** A value of `x` between `low` and `high` where rising `f` crosses zero, searched on a log scale. */
const solve = (f: (x: number) => number, low: number, high: number) => {
  for (let i = 0; i < 40; i++) {
    const mid = Math.sqrt(low * high);
    if (f(mid) < 0) low = mid;
    else high = mid;
  }
  return Math.sqrt(low * high);
};

/**
 * The stray light that would make a patch as faint as `measured` the faintest
 * one visible on black, as a fraction of white: what the measurement says
 * about the light at that spot without the model's guess at where it comes
 * from. Null when the patch is fainter than the model allows in total darkness.
 */
export function impliedStrayLight(measured: number, setup: Setup): number | null {
  const faintest = (stray: number) =>
    viewing({
      display: { ...setup.display, pixels: setup.screen.width, black: stray / (1 + stray) },
      room: { ...setup.room, illuminance: 0 },
      viewer: setup.viewer,
      page: uniformPage(0),
    }).faintest(0, { width: patch, height: patch }) / (1 + stray);
  if (faintest(1e-9) >= measured) return null;
  return solve((stray) => faintest(stray) - measured, 1e-9, 10);
}

export interface Fit {
  /** `viewer.threshold`: from the trial on white. */
  threshold: number;
  /** `room.illuminance`, in lux: from the trial on black. */
  illuminance: number;
  /** `viewer.scatter`: from the trials in black panels. */
  scatter: number;
  /** Which of the three the measurements could fit. The others are `setup`'s. */
  fitted: { threshold: boolean; illuminance: boolean; scatter: boolean };
  /** What the fitted model predicts for each trial. */
  predicted: Record<TrialKey, number>;
}

/** The viewer and room that best explain `measured`, starting from `setup`. */
export function fit(measured: Measured, setup: Setup): Fit {
  const by = Object.fromEntries(trials.map((trial) => [trial.key, trial])) as Record<TrialKey, Trial>;
  let { threshold, scatter } = setup.viewer;
  let { illuminance } = setup.room;
  const fitted = { threshold: false, illuminance: false, scatter: false };
  const at = (): Setup => ({ ...setup, viewer: { ...setup.viewer, threshold, scatter }, room: { ...setup.room, illuminance } });

  // On white, stray light hardly matters, so the patch gives the threshold.
  if (measured.white) {
    for (let i = 0; i < 4; i++) threshold *= measured.white / predict(by.white, at());
    fitted.threshold = true;
  }
  // The room and the eye's scatter each change both of the other trials a little, so fit them in turns.
  for (let round = 0; round < 3; round++) {
    if (measured.black) {
      const off = (lux: number) => {
        illuminance = lux;
        return predict(by.black, at()) - measured.black!;
      };
      illuminance = off(1e-3) >= 0 ? 0 : solve(off, 1e-3, 2e5);
      fitted.illuminance = true;
    }
    const panels = (["near", "far"] as const).filter((key) => measured[key]);
    if (panels.length) {
      const off = (value: number) => {
        scatter = value;
        return panels.reduce((sum, key) => sum + Math.log(predict(by[key], at()) / measured[key]!), 0);
      };
      scatter = solve(off, 0.05, 20);
      fitted.scatter = true;
    }
  }
  const predicted = Object.fromEntries(trials.map((trial) => [trial.key, predict(trial, at())])) as Record<TrialKey, number>;
  return { threshold, illuminance, scatter, fitted, predicted };
}
