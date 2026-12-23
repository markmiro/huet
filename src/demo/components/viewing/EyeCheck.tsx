import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Display, Room, Viewer } from "huet/viewing";
import usePersistentState, { asString } from "../../../../packages/huet-react/src/private/persistentState";
import { fit, impliedStrayLight, patch, predict, strayLight, trials, type Fit, type Measured, type Setup, type TrialKey } from "./fit";

/*
  A check of the model against the person looking: full screen, a square patch
  in the middle, made fainter or stronger until it can only just be seen.

  Hex colors are too far apart for this. Next to black, one step of an 8-bit
  channel is hundreds of times the faintest difference an eye in the dark can
  see, and next to white it's about one such difference. So the patch is
  dithered: a share of its pixels are one step up, in a pattern too fine to see.
*/

/** How many times each trial is run. The runs are averaged. */
const runsEach = 2;
/** The dither pattern's side. The finest level is 1/256 of a channel step. */
const order = 16;
const bayer = (() => {
  let matrix = [[0]];
  while (matrix.length < order) {
    const n = matrix.length;
    const next = Array.from({ length: n * 2 }, () => new Array<number>(n * 2));
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const v = matrix[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    matrix = next;
  }
  return matrix.flat().map((v) => (v + 0.5) / (order * order));
})();

const decode = (code: number) => {
  const c = code / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** The finest difference the dither can show next to `field`: 1/256 of the channel step there. */
const finest = (field: number) => Math.abs(decode(field ? 254 : 1) - decode(field ? 255 : 0)) / (order * order);

/** Paints a gray of relative luminance `light` (0 to 1) into a square of `data`, dithered between the two nearest channel values. */
function paint(image: ImageData, left: number, top: number, side: number, light: number) {
  let low = 0;
  while (low < 254 && decode(low + 1) <= light) low++;
  const share = Math.max(0, Math.min(1, (light - decode(low)) / (decode(low + 1) - decode(low))));
  for (let y = top; y < top + side; y++)
    for (let x = left; x < left + side; x++) {
      const value = bayer[(y % order) * order + (x % order)] < share ? low + 1 : low;
      const i = (y * image.width + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
}

type Runs = Partial<Record<TrialKey, number[]>>;
const asRuns = (stored: string): Runs => {
  try {
    const runs = JSON.parse(stored) as Runs;
    for (const trial of trials) {
      const values = runs[trial.key];
      if (values !== undefined && !(Array.isArray(values) && values.every((v) => typeof v === "number" && v > 0))) return {};
    }
    return runs;
  } catch {
    return {};
  }
};
/** Each trial's runs, averaged on a log scale. */
const averaged = (runs: Runs): Measured =>
  Object.fromEntries(
    trials.flatMap((trial) => {
      const values = runs[trial.key];
      return values?.length ? [[trial.key, Math.exp(values.reduce((sum, v) => sum + Math.log(v), 0) / values.length)]] : [];
    }),
  );

const percent = (value: number, digits = 2) => {
  const shown = value * 100;
  return `${shown.toPrecision(Math.abs(shown) < 1 ? digits : digits + 1).replace(/\.?0+$/, "")}%`;
};

interface Props {
  display: Display;
  room: Room;
  viewer: Viewer;
  /** Called with the fit when the person asks to use it. */
  onUse: (fit: Fit) => void;
}

export default function EyeCheck({ display, room, viewer, onUse }: Props) {
  const [stored, setStored] = usePersistentState("demo:viewing:eyeCheck", "{}", asString);
  const runs = useMemo(() => asRuns(stored), [stored]);
  const [screen, setScreen] = usePersistentState("demo:viewing:eyeCheckScreen", "1728x1117", asString);
  const [running, setRunning] = useState(false);

  const setup: Setup = useMemo(() => {
    const [width, height] = screen.split("x").map(Number);
    return { display, room, viewer, screen: { width: width || 1728, height: height || 1117 } };
  }, [display, room, viewer, screen]);
  const measured = useMemo(() => averaged(runs), [runs]);
  const done = Object.keys(measured).length > 0;
  const found = useMemo(() => (done ? fit(measured, setup) : null), [measured, setup, done]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setRunning(true)} className="huet-bg-100 cursor-pointer rounded px-4 py-2 font-bold">
          {done ? "Run the check again" : "Start the check (full screen)"}
        </button>
        {done && (
          <button type="button" onClick={() => setStored("{}")} className="huet-border-40 cursor-pointer rounded border px-3 py-2">
            Clear my results
          </button>
        )}
      </div>
      {running && (
        <Run
          setup={setup}
          onDone={(next, size) => {
            setRunning(false);
            if (Object.keys(next).length) {
              setStored(JSON.stringify(next));
              setScreen(`${size.width}x${size.height}`);
            }
          }}
        />
      )}
      {found && (
        <div className="mt-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-sm tabular-nums">
              <thead>
                <tr className="huet-text-60 text-left">
                  <th className="py-1 pr-3 font-normal">Faintest patch you saw</th>
                  <th className="py-1 pr-3 text-right font-normal">You</th>
                  <th className="py-1 pr-3 text-right font-normal">Model, as set above</th>
                  <th className="py-1 pr-3 text-right font-normal">Stray light this implies</th>
                  <th className="py-1 text-right font-normal">Model's stray light</th>
                </tr>
              </thead>
              <tbody>
                {trials.map((trial) => {
                  const mine = measured[trial.key];
                  // On white the patch says how sensitive the eye is, not how much stray light there is.
                  const implied = mine && trial.field === 0 ? impliedStrayLight(mine, { ...setup, viewer: { ...viewer, threshold: found.threshold } }) : undefined;
                  return (
                    <tr key={trial.key} className="huet-border-20 border-t">
                      <td className="py-1.5 pr-3">{trial.name}</td>
                      <td className="py-1.5 pr-3 text-right">{mine ? `${percent(mine)}${mine <= finest(trial.field) * 1.05 ? " or less" : ""}` : "not run"}</td>
                      <td className="py-1.5 pr-3 text-right">{percent(predict(trial, setup))}</td>
                      <td className="py-1.5 pr-3 text-right">{implied === undefined ? "" : implied === null ? "none" : percent(implied)}</td>
                      <td className="py-1.5 text-right">{trial.field === 0 ? percent(Math.max(0, strayLight(trial, setup))) : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="huet-text-60 mt-2 text-sm">
            All of these are a share of white's luminance. "Stray light this implies" is the light that must be lying over the black for your patch to be the faintest one
            visible, whatever its source.
          </p>
          <div className="huet-bg-5 mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded p-3">
            <div>
              <div className="huet-text-60 text-sm">The model fits what you saw with</div>
              <div className="font-bold tabular-nums">
                {[
                  found.fitted.threshold && `threshold × ${found.threshold.toFixed(2)}`,
                  found.fitted.scatter && `scatter × ${found.scatter.toFixed(2)}`,
                  found.fitted.illuminance && `${found.illuminance < 10 ? found.illuminance.toFixed(1) : Math.round(found.illuminance)} lux in the room`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
            <button type="button" onClick={() => onUse(found)} className="huet-bg-100 ml-auto cursor-pointer rounded px-3 py-1.5 font-bold">
              Use these
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface RunProps {
  setup: Setup;
  onDone: (runs: Runs, screen: { width: number; height: number }) => void;
}

/** The full-screen part: every trial `runsEach` times, then `onDone`. Escape ends it early and keeps what's finished. */
function Run({ setup, onDone }: RunProps) {
  const overlay = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  /** Where run `at` starts: well under what the model expects, and at a different place each time. */
  const startOf = (at: number) => {
    const next = trials[Math.floor(at / runsEach)];
    return Math.max(finest(next.field), predict(next, { ...setup, screen: size }) / (at % runsEach ? 3.2 : 6));
  };
  // How far the patch is from the field, as a relative luminance
  const [difference, setDifference] = useState(() => startOf(0));
  // Seconds left for the eyes to settle before the trials on a dark screen
  const [settle, setSettle] = useState(0);
  const results = useRef<Runs>({});
  const trial = trials[Math.floor(index / runsEach)];
  const lowest = finest(trial.field);

  // The page re-renders while this is open, so the latest onDone is kept to one side.
  const done = useRef(onDone);
  done.current = onDone;
  const finish = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    done.current(results.current, { width: window.innerWidth, height: window.innerHeight });
  }, []);

  // Full screen where the browser allows it. Leaving it ends the check.
  useEffect(() => {
    const el = overlay.current!;
    let entered = false;
    el.requestFullscreen?.().then(
      () => (entered = true),
      () => {},
    );
    const onChange = () => {
      if (entered && !document.fullscreenElement) finish();
    };
    const onResize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("resize", onResize);
    el.focus();
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("resize", onResize);
    };
  }, [finish]);

  useEffect(() => {
    if (settle <= 0) return;
    const timer = setTimeout(() => setSettle((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [settle]);

  // The field, the panel and the patch, one canvas pixel per screen pixel
  useEffect(() => {
    const el = canvas.current!, ratio = window.devicePixelRatio || 1;
    const width = Math.round(size.width * ratio), height = Math.round(size.height * ratio);
    el.width = width;
    el.height = height;
    const context = el.getContext("2d")!;
    context.fillStyle = trial.panel || trial.field ? "#fff" : "#000";
    context.fillRect(0, 0, width, height);
    if (trial.panel) {
      const side = Math.round(trial.panel * ratio);
      context.fillStyle = "#000";
      context.fillRect(Math.round((width - side) / 2), Math.round((height - side) / 2), side, side);
    }
    if (settle > 0) return;
    const side = Math.round(patch * ratio);
    const left = Math.round((width - side) / 2), top = Math.round((height - side) / 2);
    const image = context.createImageData(side, side);
    paint(image, 0, 0, side, trial.field ? 1 - difference : difference);
    context.putImageData(image, left, top);
  }, [size, trial, difference, settle]);

  const change = (factor: number) => setDifference((d) => Math.max(lowest, Math.min(0.5, d * factor)));
  const record = () => {
    if (settle > 0) return setSettle(0);
    (results.current[trial.key] ??= []).push(difference);
    const next = index + 1;
    if (next >= trials.length * runsEach) return finish();
    setIndex(next);
    setDifference(startOf(next));
    if (next % runsEach === 0 && trials[next / runsEach].key === "black") setSettle(20);
  };

  const dark = !trial.field && !trial.panel;
  const ink = dark ? "#262626" : trial.field ? "#666" : "#555";
  const button = { border: `1px solid ${ink}`, borderRadius: 6, padding: "6px 14px", background: "none", color: ink, cursor: "pointer", font: "inherit" };
  return (
    <div
      ref={overlay}
      tabIndex={-1}
      role="dialog"
      aria-label="Eye check"
      onKeyDown={(event) => {
        const strong = event.shiftKey ? 1.5 : 1.1;
        if (event.key === "ArrowUp" || event.key === "ArrowRight") change(strong);
        else if (event.key === "ArrowDown" || event.key === "ArrowLeft") change(1 / strong);
        else if (event.key === " " || event.key === "Enter") record();
        else if (event.key === "Escape") finish();
        else return;
        event.preventDefault();
      }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: dark ? "#000" : "#fff", outline: "none", cursor: "default" }}
    >
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", imageRendering: "pixelated" }} />
      <div
        style={{
          position: "absolute",
          insetInline: 0,
          bottom: 16,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
          padding: "0 16px",
          color: ink,
          font: "14px system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <span data-eye-check-status>
          {settle > 0
            ? `Look at the middle of the dark screen while your eyes settle: ${settle} s.`
            : `${index + 1} of ${trials.length * runsEach}. There's a square in the middle${trial.panel ? " of the black panel" : ""}. Make it stronger until you can only just see it.`}
        </span>
        {settle > 0 ? (
          <button type="button" style={button} onClick={record}>
            Skip
          </button>
        ) : (
          <>
            <button type="button" style={button} onClick={() => change(1 / 1.1)} aria-label="Fainter">
              ↓ Fainter
            </button>
            <button type="button" style={button} onClick={() => change(1.1)} aria-label="Stronger">
              ↑ Stronger
            </button>
            <button type="button" style={button} onClick={record}>
              Space: I can just see it
            </button>
          </>
        )}
        <button type="button" style={button} onClick={finish}>
          Esc: stop
        </button>
      </div>
    </div>
  );
}
