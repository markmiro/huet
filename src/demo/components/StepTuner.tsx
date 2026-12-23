import { useMemo, useRef, useState } from "react";

import { amounts } from "huet";
import { resolveTheme } from "huet/internal";
import usePersistentState, { asBoolean, type Parse } from "../../../packages/huet-react/src/private/persistentState";
import { fromLightness, lightness, lightnessOf, mix, toOklab } from "../../../packages/huet/src/core/color";
import { CurveEditor, curveAt, fitCurve, type Curve } from "./StepCurve";
import { themeName, useDemoTheme } from "./themeStore";

/*
  An experiment for finding how far apart gray steps should be to look even.
  Pick a background, then drag each swatch up (lighter) or down (darker)
  until the row looks evenly spaced. Each row starts from the theme's spacing
  and is saved by its background and end colors. The fits below show how close
  the flare and exponent model can get to what you set; "Copy data" exports
  every row for fitting a better one.
*/

const rows = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;
// Every amount a class takes, so 5 and 95 (subtle fills such as huet-bg-5) are half steps
const steps = [...amounts];
// Rows saved before 5 and 95 were added have the tens only
const tens = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
// Where the main row's steps are in `steps`, and the half steps with their neighbors
const indexOf = (step: number) => steps.indexOf(step as (typeof steps)[number]);
const tensAt = tens.map(indexOf);
const halfStepsAt = [[0, 5, 10].map(indexOf), [90, 95, 100].map(indexOf)];

/** Hand-set L* (0–100) of each step, by "background>end" hex. */
type ByEye = Record<string, number[]>;
const isLightness = (v: unknown) => typeof v === "number" && v >= 0 && v <= 100;
const asByEye: Parse<ByEye> = (stored) => {
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return undefined;
  const rows: ByEye = {};
  for (const [key, values] of Object.entries(stored)) {
    if (!Array.isArray(values) || !values.every(isLightness)) return undefined;
    if (values.length === steps.length) rows[key] = values;
    // Start 5 and 95 halfway between their neighbors
    else if (values.length === tens.length)
      rows[key] = steps.map((step) => {
        const i = tens.indexOf(step);
        return i >= 0 ? values[i] : step === 5 ? (values[0] + values[1]) / 2 : (values[9] + values[10]) / 2;
      });
    else return undefined;
  }
  return rows;
};

/** Each row's curve, once its handles have been moved. */
const asCurves: Parse<Record<string, Curve>> = (stored) =>
  typeof stored === "object" && stored !== null && !Array.isArray(stored)
    && Object.values(stored).every((curve) =>
      Array.isArray(curve) && curve.length === 4 && curve.every((v) => typeof v === "number" && v >= 0 && v <= 1))
    ? (stored as Record<string, Curve>)
    : undefined;

const luminanceOf = (hex: string) => toOklab(hex)[0] ** 3;

/** L* (0–100) of each step from `background` to `end`, spaced equally in flared L* with `exponent`. */
function modelSteps(background: string, end: string, flare: number, exponent: number) {
  const g = (y: number) => lightnessOf(Math.cbrt(((y + flare) / (1 + flare)) ** exponent));
  const from = g(luminanceOf(background)), to = g(luminanceOf(end));
  return steps.map((step) => {
    const target = from + ((to - from) * step) / 100;
    const y = (fromLightness(target) ** 3) ** (1 / exponent) * (1 + flare) - flare;
    return lightnessOf(Math.cbrt(Math.max(0, y))) * 100;
  });
}

const rms = (a: number[], b: number[]) =>
  Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length);

const flares = [0, ...Array.from({ length: 160 }, (_, i) => 10 ** (-4 + (4 * i) / 159))];
const exponents = Array.from({ length: 90 }, (_, i) => 10 ** (Math.log10(0.05) + ((Math.log10(4) - Math.log10(0.05)) * i) / 89));

interface Fit {
  flare: number;
  exponent: number;
  error: number;
}
// Dragging changes one row at a time, so keep the other rows' fits
const fitCache = new Map<string, Fit>();
/** The flare (and, with `withExponent`, exponent) whose spacing comes closest to `values`, in RMS L*. */
function fit(background: string, end: string, values: number[], withExponent: boolean): Fit {
  const key = `${background}>${end}|${values.join()}|${withExponent}`;
  const cached = fitCache.get(key);
  if (cached) return cached;
  let best: Fit = { flare: 0, exponent: 1, error: Infinity };
  for (const flare of flares)
    for (const exponent of withExponent ? exponents : [1]) {
      const error = rms(modelSteps(background, end, flare, exponent), values);
      if (error < best.error) best = { flare, exponent, error };
    }
  if (fitCache.size > 500) fitCache.clear();
  fitCache.set(key, best);
  return best;
}

/** The gray between `background` and `end` with L* `value` (0–100). */
function grayAt(background: string, end: string, value: number) {
  const from = toOklab(background)[0], to = toOklab(end)[0];
  const t = (fromLightness(value / 100) - from) / (to - from);
  return mix(background, end, Math.min(1, Math.max(0, t)));
}

const percent = (flare: number) => `${(flare * 100).toFixed(flare < 0.01 ? 2 : 1)}%`;

export default function StepTuner() {
  const { theme, background } = useDemoTheme();
  const [open, setOpen] = usePersistentState("demo:colorContrast:byEyeOpen", false, asBoolean);
  const [rowStep, setRowStep] = useState<number>(0);
  const [gaps, setGaps] = useState(false);
  const [showValues, setShowValues] = useState(false);
  const [outline, setOutline] = useState(true);
  const [byEye, setByEye] = usePersistentState<ByEye>("demo:colorContrast:byEye", {}, asByEye);
  const [curves, setCurves] = usePersistentState<Record<string, Curve>>("demo:colorContrast:byEyeCurves", {}, asCurves);
  const [copied, setCopied] = useState(false);

  const page = useMemo(() => resolveTheme(theme, { background }), [theme, background]);
  const rowInfo = useMemo(
    () =>
      rows.map((step) => {
        const surface = page.step(page.root, step, "gray");
        const end = page.step(surface, 100, "gray").hex;
        const themeSteps = steps.map((s) => lightness(page.step(surface, s, "gray").hex) * 100);
        return { step, background: surface.hex, end, key: `${surface.hex}>${end}`, themeSteps };
      }),
    [page],
  );
  const current = rowInfo.find((row) => row.step === rowStep)!;
  const values = byEye[current.key] ?? current.themeSteps;
  const [low, high] = [values[0], values[values.length - 1]].sort((a, b) => a - b);
  // The curve view: each step as a share of the L* from the background to the end
  const share = (value: number) => (value - values[0]) / (values[values.length - 1] - values[0]);
  const xs = steps.map((step) => step / 100);
  const storedCurve = curves[current.key];
  // Until its handles move, a row's curve is the one closest to its steps
  const curve = useMemo(() => storedCurve ?? fitCurve(xs, values.map(share)), [storedCurve, current.key, values]);
  const setCurve = (next: Curve) => {
    setCurves((saved) => ({ ...saved, [current.key]: next }));
    const [from, to] = [values[0], values[values.length - 1]];
    setByEye((saved) => ({
      ...saved,
      [current.key]: xs.map((x, i) =>
        i === 0 || i === xs.length - 1 ? values[i] : Math.round((from + (to - from) * curveAt(next, x)) * 10) / 10),
    }));
  };

  const setValue = (index: number, value: number) =>
    setByEye((saved) => {
      const next = [...(saved[current.key] ?? current.themeSteps)];
      next[index] = Math.round(value * 10) / 10;
      return { ...saved, [current.key]: next };
    });

  // Fits for every row set by eye, on this theme
  const fits = useMemo(
    () =>
      rowInfo
        .filter((row) => byEye[row.key])
        .map((row) => ({
          ...row,
          themeError: rms(row.themeSteps, byEye[row.key]),
          flareOnly: fit(row.background, row.end, byEye[row.key], false),
          both: fit(row.background, row.end, byEye[row.key], true),
        })),
    [rowInfo, byEye],
  );

  // One row per line, so it pastes compactly
  const data = [
    `{"theme": ${JSON.stringify(themeName(theme))}, "neutral": ${JSON.stringify(theme.neutral)}, "pageBackground": ${background}, "steps": ${JSON.stringify(steps)}, "rows": [`,
    Object.entries(byEye)
      .map(([key, lightness]) => {
        const [bg, end] = key.split(">");
        const row = rowInfo.find((info) => info.key === key)?.step ?? null;
        const values = lightness.map((v) => Math.round(v * 10) / 10);
        const curve = curves[key] ? `, "curve": ${JSON.stringify(curves[key].map((v) => Math.round(v * 1000) / 1000))}` : "";
        return `  {"row": ${row}, "background": "${bg}", "end": "${end}", "lightness": ${JSON.stringify(values)}${curve}}`;
      })
      .join(",\n"),
    "]}",
  ].join("\n");

  /** Swatches for the steps at `indices`, outlined as one strip. `half` names a half-step strip's middle. */
  const strip = (indices: number[], half?: number) => (
    <div>
      {/* The outline shows where the background box starts, since step 0 is the background */}
      <div className={`flex w-max border ${gaps ? "gap-4 p-4" : ""} ${outline ? "huet-border-5" : "border-transparent"}`}>
        {indices.map((index) => (
          <TunedSwatch
            key={index}
            label={`Step ${steps[index]} on row ${rowStep}${half && steps[index] !== half ? `, beside ${half}` : ""}`}
            color={grayAt(current.background, current.end, values[index])}
            value={values[index]}
            min={low}
            max={high}
            fixed={index === 0 || index === values.length - 1}
            onChange={(next) => setValue(index, next)}
          />
        ))}
      </div>
      {showValues && (
        <div className={`mt-1 flex w-max border-x border-transparent ${gaps ? "gap-4 px-4" : ""}`}>
          {indices.map((index) => (
            // The width is in the swatches' em, so the label sits under its swatch
            <div key={index} className="w-[4.5em] text-center">
              <span className="huet-text-60 block text-xs/[1.15] tabular-nums">{steps[index]}</span>
              <span className="text-xs/[1.15] tabular-nums">{values[index].toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="huet-border-20 border-y"
      data-step-tuner
    >
      <summary className="cursor-pointer p-2 font-bold">Tune gray steps by eye</summary>
      <div className="flex flex-col gap-2 p-2 pt-0">
        <p className="huet-text-60 max-w-[44em]">
          Drag a swatch up to lighten it or down to darken it (Shift for finer steps), or focus it and use the
          arrow keys, or bend the curve beside them. Move the steps until each looks as far from the next as every other. Below the row, 5 and
          95 sit between their neighbors: move each until it looks halfway. The first and last are fixed.
          Do a dark, a middle and a light row, then copy the data.
        </p>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Row">
          <span className="mr-1">Row</span>
          {rowInfo.map((row) => (
            <button
              key={row.step}
              type="button"
              aria-pressed={row.step === rowStep}
              onClick={() => setRowStep(row.step)}
              className={`huet-bg-gray-${row.step} huet-border-20 min-w-[2.6em] border px-1 py-[.2em] tabular-nums ${row.step === rowStep ? "outline-2 outline-offset-1" : ""}`}
            >
              {row.step}
              {byEye[row.key] ? " •" : ""}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={gaps} onChange={(event) => setGaps(event.target.checked)} />
            Gaps between swatches
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={outline} onChange={(event) => setOutline(event.target.checked)} />
            Outline the row
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={showValues} onChange={(event) => setShowValues(event.target.checked)} />
            Show L*
          </label>
        </div>

        <div className={`huet-bg-gray-${rowStep} overflow-x-auto p-4`}>
          {/* The half steps sit apart, under each end of the row, so they don't change how it looks */}
          <div className="flex w-max items-start gap-8">
            <div className="flex flex-col gap-8">
              {strip(tensAt)}
              <div className="flex justify-between">
                {strip(halfStepsAt[0], 5)}
                {strip(halfStepsAt[1], 95)}
              </div>
            </div>
            <div className="flex w-[16em] flex-col gap-1">
              <CurveEditor
                curve={curve}
                dots={xs.map((x, i) => [x, share(values[i])])}
                reference={xs.map((x, i) => [x, share(current.themeSteps[i])])}
                onChange={setCurve}
              />
              <p className="huet-text-60 text-xs/[1.15]">
                Drag the two handles to reshape every step at once. Across: the amount. Up: how far each step goes
                from the background toward the end, in L*. Dashed: the theme.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="huet-bg-10 huet-border-20 border px-2 py-1"
            disabled={!byEye[current.key]}
            onClick={() => {
              setByEye(({ [current.key]: _, ...others }) => others);
              setCurves(({ [current.key]: _, ...others }) => others);
            }}
          >
            Reset row {rowStep} to the theme
          </button>
          <button
            type="button"
            className="huet-bg-10 huet-border-20 border px-2 py-1"
            disabled={fits.length === 0}
            onClick={() => {
              navigator.clipboard?.writeText(data).then(() => setCopied(true), () => setCopied(false));
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy data"}
          </button>
        </div>

        {fits.length > 0 && (
          <>
            <table className="w-max text-sm/[1.15] tabular-nums">
              <caption className="mb-1 text-left">
                How close the model gets to each row you set, as RMS error in L*
              </caption>
              <thead className="huet-text-60">
                <tr>
                  <th className="pr-4 text-left font-normal">Row</th>
                  <th className="pr-4 text-right font-normal">Background L*</th>
                  <th className="pr-4 text-right font-normal">Theme’s error</th>
                  <th className="pr-4 text-right font-normal">Best flare</th>
                  <th className="pr-4 text-right font-normal">Error</th>
                  <th className="pr-4 text-right font-normal">Best flare, exponent</th>
                  <th className="text-right font-normal">Error</th>
                </tr>
              </thead>
              <tbody>
                {fits.map((row) => (
                  <tr key={row.key}>
                    <td className="pr-4">{row.step}</td>
                    <td className="pr-4 text-right">{(lightness(row.background) * 100).toFixed(0)}</td>
                    <td className="pr-4 text-right">{row.themeError.toFixed(1)}</td>
                    <td className="pr-4 text-right">{percent(row.flareOnly.flare)}</td>
                    <td className="pr-4 text-right">{row.flareOnly.error.toFixed(1)}</td>
                    <td className="pr-4 text-right">
                      {percent(row.both.flare)}, ×{row.both.exponent.toFixed(2)}
                    </td>
                    <td className="text-right">{row.both.error.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Clipboard needs a secure page, which the demo over a LAN address isn't, so the data is also here */}
            <textarea
              readOnly
              aria-label="Data"
              value={data}
              onFocus={(event) => event.currentTarget.select()}
              className="huet-border-20 h-[8em] w-full max-w-[44em] border p-1 font-[monospace,monospace] text-xs/[1.15]"
            />
          </>
        )}
      </div>
    </details>
  );
}

/** A swatch that is its own slider: drag it vertically, or use the arrow keys. */
function TunedSwatch({
  label,
  color,
  value,
  min,
  max,
  fixed,
  onChange,
}: {
  label: string;
  color: string;
  value: number;
  min: number;
  max: number;
  fixed: boolean;
  onChange: (value: number) => void;
}) {
  const drag = useRef<{ y: number; value: number } | null>(null);
  const size = "h-[7em] w-[4.5em]";
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  if (fixed) return <div aria-label={label} className={size} style={{ background: color }} />;
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`L* ${value.toFixed(1)}`}
      className={`${size} cursor-ns-resize touch-none focus-visible:outline-2 focus-visible:outline-offset-2`}
      style={{ background: color }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { y: event.clientY, value };
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        // Each pixel up adds 0.1 L*, or 0.02 with Shift
        const next = drag.current.value + (drag.current.y - event.clientY) * (event.shiftKey ? 0.02 : 0.1);
        drag.current = { y: event.clientY, value: Math.min(max, Math.max(min, next)) };
        set(next);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(event) => {
        const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        set(value + by * (event.shiftKey ? 0.1 : 0.5));
      }}
    />
  );
}
