import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Display, Room, Viewer } from "huet/viewing";
import usePersistentState, { asString } from "../../../../packages/huet-react/src/private/persistentState";
import type { Setup } from "./fit";
import { aside, block, card, dot, fill, fit, fixed, hexOf, predict, shadows, trials, type Fit, type Matched, type Trial, type TrialKey } from "./match";

/*
  The matching test: full screen, a gray to move until its difference from
  what it's on looks as strong as another's. Where the two are on pages of
  different brightness, only one page shows at a time and Space flips between
  them, as light and dark mode are never on screen together either.
*/

/** How many times each trial is run: once starting too faint and once too strong. The runs are averaged. */
const runsEach = 2;
const total = trials.length * runsEach;

const asks: Record<TrialKey, string> = {
  shadow: "Make the plain square as light as the striped one beside it. Lean back if you can see the stripes.",
  pages: "Make the shape on the black page stand out from it as much as the shape on the white page stands out from white.",
  labels: "The same again, with a label on each.",
  card: "Make the shape in the black card stand out from the card as much as the shape on the black page stands out from black.",
  small: "Make the small square stand out from the black as much as the large block does.",
};
/** For trials that flip: the name of each page, the fixed one first. */
const pages: Partial<Record<TrialKey, [string, string]>> = {
  pages: ["White page", "Black page"],
  labels: ["White page", "Black page"],
  card: ["Black page", "White page"],
};

type Runs = Partial<Record<TrialKey, number[]>>;
const asRuns = (stored: string): Runs => {
  try {
    const runs = JSON.parse(stored) as Runs;
    for (const trial of trials) {
      const values = runs[trial.key];
      if (values !== undefined && !(Array.isArray(values) && values.every((v) => typeof v === "number" && v >= 0 && v <= 255))) return {};
    }
    return runs;
  } catch {
    return {};
  }
};
const averaged = (runs: Runs): Matched =>
  Object.fromEntries(
    trials.flatMap((trial) => {
      const values = runs[trial.key];
      return values?.length ? [[trial.key, values.reduce((sum, v) => sum + v, 0) / values.length]] : [];
    }),
  );
const percent = (value: number) => `${(value * 100).toFixed(value < 0.0995 ? 2 : 1).replace(/\.?0+$/, "")}%`;

interface Props {
  display: Display;
  room: Room;
  viewer: Viewer;
  /** Called with the fit when the person asks to use it. */
  onUse: (fit: Fit) => void;
}

export default function MatchCheck({ display, room, viewer, onUse }: Props) {
  const [stored, setStored] = usePersistentState("demo:viewing:matchCheck", "{}", asString);
  const runs = useMemo(() => asRuns(stored), [stored]);
  const [screen, setScreen] = usePersistentState("demo:viewing:matchCheckScreen", "1728x1117", asString);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const setup: Setup = useMemo(() => {
    const [width, height] = screen.split("x").map(Number);
    return { display, room, viewer, screen: { width: width || 1728, height: height || 1117 } };
  }, [display, room, viewer, screen]);
  const matched = useMemo(() => averaged(runs), [runs]);
  const done = Object.keys(matched).length > 0;
  const expected = useMemo(() => (done ? predict(setup) : null), [setup, done]);
  const found = useMemo(() => (done ? fit(matched, setup) : null), [matched, setup, done]);

  /** What each match means, in a few words. */
  const reading = (key: TrialKey): string => {
    const mine = matched[key];
    if (mine === undefined || !expected) return "";
    if (key === "shadow") return `This screen shows its darkest grays ${shadows(mine)}.`;
    if (key === "pages") return found?.veil != null ? `As if ${percent(found.veil)} of white lay over the black.` : "";
    if (key === "labels" && matched.pages !== undefined) {
      const more = mine - matched.pages;
      return Math.abs(more) < 1.5 ? "The labels made no difference." : `With labels you needed it ${Math.abs(Math.round(more))} channel steps ${more > 0 ? "lighter" : "darker"}.`;
    }
    if (key === "card") return found?.card ? `As if ${percent(found.card.implied)} of white lay over the card. The model has ${percent(found.card.model)}.` : "";
    if (key === "small") {
      const more = mine - expected.small;
      return Math.abs(more) < 3 ? "Small details lose what the model says they do." : more > 0 ? "Small details look weaker to you than the model says." : "Small details look stronger to you than the model says.";
    }
    return "";
  };

  const summary = useMemo(() => {
    if (!found || !expected) return "";
    const lines = [
      "Huet viewing light: matching test",
      `screen ${setup.screen.width}x${setup.screen.height}, white ${Math.round(display.white)} cd/m², contrast ${Math.round(1 / display.black)}:1, room ${Math.round(room.illuminance)} lux, ${Math.round(viewer.distance * 100)} cm`,
      ...trials.flatMap((trial) => {
        const values = runs[trial.key];
        return values?.length
          ? [`${trial.key}: ${hexOf(matched[trial.key]!)} (runs ${values.map(hexOf).join(", ")}), model ${hexOf(expected[trial.key])}`]
          : [];
      }),
      `fit: ${found.fitted ? `floor ${percent(found.floor)}` : "nothing"}`,
    ];
    if (found.veil != null) lines.push(`light over black: ${percent(found.veil)} of white`);
    if (found.card) lines.push(`light over the card: ${percent(found.card.implied)} of white, model ${percent(found.card.model)}`);
    if (matched.shadow !== undefined) lines.push(`darkest grays: ${shadows(matched.shadow)}`);
    return lines.join("\n");
  }, [found, expected, matched, runs, setup, display, room, viewer]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setRunning(true)} className="huet-bg-100 cursor-pointer rounded px-4 py-2 font-bold">
          {done ? "Run the matching test again" : "Start the matching test (full screen)"}
        </button>
        {done && (
          <button type="button" onClick={() => setStored("{}")} className="huet-border-40 cursor-pointer rounded border px-3 py-2">
            Clear my matches
          </button>
        )}
      </div>
      {running && (
        <Run
          onDone={(next, size) => {
            setRunning(false);
            if (Object.keys(next).length) {
              setStored(JSON.stringify(next));
              setScreen(`${size.width}x${size.height}`);
            }
          }}
        />
      )}
      {found && expected && (
        <div className="mt-4">
          <div role="table" aria-label="Your matches" className="text-sm tabular-nums">
            <div role="row" className="huet-text-60 hidden pb-1 sm:grid sm:grid-cols-[minmax(0,1.3fr)_7rem_7rem_minmax(0,1.2fr)] sm:gap-x-3">
              <span role="columnheader">Match</span>
              <span role="columnheader">You set</span>
              <span role="columnheader">Model, as set above</span>
              <span role="columnheader">What it says</span>
            </div>
            {trials.map((trial) => {
              const mine = matched[trial.key];
              return (
                <div key={trial.key} role="row" className="huet-border-20 grid grid-cols-2 items-center gap-x-3 gap-y-1 border-t py-1.5 sm:grid-cols-[minmax(0,1.3fr)_7rem_7rem_minmax(0,1.2fr)]">
                  <div role="cell" className="col-span-2 sm:col-span-1">
                    {trial.name}
                  </div>
                  <div role="cell" className="flex items-center gap-2">
                    <span className="huet-text-60 sm:hidden">You</span>
                    {mine === undefined ? <span className="huet-text-60">not run</span> : <Gray value={mine} />}
                  </div>
                  <div role="cell" className="flex items-center gap-2">
                    <span className="huet-text-60 sm:hidden">Model</span>
                    <Gray value={expected[trial.key]} />
                  </div>
                  <div role="cell" className="huet-text-60 col-span-2 sm:col-span-1">
                    {reading(trial.key)}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="huet-bg-5 mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded p-3">
            <div>
              <div className="huet-text-60 text-sm">The model fits your matches with</div>
              <div className="font-bold tabular-nums">
                {found.fitted ? `floor ${percent(found.floor)}` : "nothing: it needs the fill on black against the one on white"}
              </div>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(summary).then(
                    () => setCopied(true),
                    () => {},
                  );
                }}
                className="huet-border-40 cursor-pointer rounded border px-3 py-1.5"
              >
                {copied ? "Copied" : "Copy results"}
              </button>
              {found.fitted && (
                <button type="button" onClick={() => onUse(found)} className="huet-bg-100 cursor-pointer rounded px-3 py-1.5 font-bold">
                  Use this
                </button>
              )}
            </div>
          </div>
          <pre aria-label="Results to send back" className="huet-border-20 mt-3 overflow-x-auto rounded border p-3 text-xs/5 whitespace-pre-wrap">
            {summary}
          </pre>
          <p className="huet-text-60 mt-2 max-w-[46rem] text-sm">
            What this can't tell apart: the floor is whatever makes dark differences look weaker than the model's stray light explains. Room light the settings above leave
            out, a reflection of something bright behind you, a screen that shows its darkest grays darker than sRGB says, and the eye staying adapted to something brighter
            all look the same here. The stripes speak to the screen, and the eye check to the room. In the same way, the light over the card is everything the white around
            it does, in the eye's optics or after them.
          </p>
        </div>
      )}
    </div>
  );
}

/** A gray as a swatch on black, which every gray in the test is set against, with its hex. */
function Gray({ value }: { value: number }) {
  return (
    <>
      <span className="huet-border-30 inline-grid size-6 shrink-0 place-items-center rounded-xs border" style={{ background: "#000" }}>
        <span className="size-3 rounded-full" style={{ background: hexOf(value) }} />
      </span>
      {hexOf(value)}
    </>
  );
}

interface RunProps {
  onDone: (runs: Runs, screen: { width: number; height: number }) => void;
}

/** The full-screen part: every trial `runsEach` times, then `onDone`. Escape ends it early and keeps what's finished. */
function Run({ onDone }: RunProps) {
  const overlay = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [value, setValue] = useState<number>(trials[0].starts[0]);
  // Trials that flip start on the fixed page, so the thing to match is seen first.
  const [adjusting, setAdjusting] = useState(!trials[0].flips);
  const results = useRef<Runs>({});
  const trial: Trial = trials[Math.floor(index / runsEach)];

  // The page re-renders while this is open, so the latest onDone is kept to one side.
  const done = useRef(onDone);
  done.current = onDone;
  const finish = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    done.current(results.current, { width: window.innerWidth, height: window.innerHeight });
  }, []);

  // Full screen where the browser allows it. Leaving it ends the test.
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

  /** Whether the page showing is a white one. */
  const whitePage = trial.key === "card" ? adjusting : trial.flips && !adjusting;

  // One canvas pixel per screen pixel, so the stripes are exactly one pixel each.
  useEffect(() => {
    const el = canvas.current!, ratio = window.devicePixelRatio || 1;
    const width = Math.round(size.width * ratio), height = Math.round(size.height * ratio);
    el.width = width;
    el.height = height;
    const context = el.getContext("2d")!;
    const px = (css: number) => Math.round(css * ratio);
    const cx = Math.round(width / 2), cy = Math.round(height / 2);
    const rect = (gray: number, x: number, y: number, w: number, h: number) => {
      context.fillStyle = hexOf(gray);
      context.fillRect(x, y, w, h);
    };
    /** The pill-shaped fill, in the middle. */
    const pill = (gray: number, label?: number) => {
      const w = px(fill.width), h = px(fill.height);
      context.fillStyle = hexOf(gray);
      context.beginPath();
      context.roundRect(cx - Math.round(w / 2), cy - Math.round(h / 2), w, h, h / 2);
      context.fill();
      if (label === undefined) return;
      context.fillStyle = hexOf(label);
      context.font = `600 ${px(14)}px system-ui, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("Music", cx, cy);
    };
    rect(whitePage ? 255 : 0, 0, 0, width, height);
    if (trial.key === "shadow") {
      const side = px(140);
      const top = cy - Math.round(side / 2);
      for (let y = 0; y < side; y += 2) rect(fixed.stripes, cx - side, top + y, side, 1);
      rect(value, cx, top, side, side);
    } else if (trial.key === "pages" || trial.key === "labels") {
      const labelled = trial.key === "labels";
      if (adjusting) pill(value, labelled ? 0xe4 : undefined);
      else pill(fixed.onWhite, labelled ? 0x1b : undefined);
    } else if (trial.key === "card") {
      if (adjusting) {
        rect(0, cx - Math.round(px(card.width) / 2), cy - Math.round(px(card.height) / 2), px(card.width), px(card.height));
        pill(value);
      } else pill(fixed.onBlack);
    } else {
      // Side by side, or one above the other where the screen is too narrow for that.
      const tall = size.width < 2 * aside + block.width + 32;
      const off = px(tall ? 130 : aside);
      const [bx, by] = tall ? [cx, cy - off] : [cx - off, cy];
      const [dx, dy] = tall ? [cx, cy + off] : [cx + off, cy];
      rect(fixed.onBlack, bx - Math.round(px(block.width) / 2), by - Math.round(px(block.height) / 2), px(block.width), px(block.height));
      rect(value, dx - Math.round(px(dot.width) / 2), dy - Math.round(px(dot.height) / 2), px(dot.width), px(dot.height));
    }
  }, [size, trial, value, adjusting, whitePage]);

  const change = (by: number) => adjusting && setValue((v) => Math.max(0, Math.min(255, v + by)));
  const record = () => {
    (results.current[trial.key] ??= []).push(value);
    const next = index + 1;
    if (next >= total) return finish();
    const upcoming = trials[Math.floor(next / runsEach)];
    setIndex(next);
    setValue(upcoming.starts[next % runsEach]);
    setAdjusting(!upcoming.flips);
  };

  const ink = whitePage ? "#666" : "#4a4a4a";
  const button = { border: `1px solid ${ink}`, borderRadius: 6, padding: "6px 14px", background: "none", color: ink, cursor: "pointer", font: "inherit" };
  const names = pages[trial.key];
  return (
    <div
      ref={overlay}
      tabIndex={-1}
      role="dialog"
      aria-label="Matching test"
      // The gray isn't shown as a number on screen: knowing it would steer the match.
      data-value={value}
      onKeyDown={(event) => {
        const by = event.shiftKey ? 5 : 1;
        if (event.key === "ArrowUp" || event.key === "ArrowRight") change(by);
        else if (event.key === "ArrowDown" || event.key === "ArrowLeft") change(-by);
        else if (event.key === " " && trial.flips) setAdjusting((now) => !now);
        else if (event.key === "Enter") adjusting && record();
        else if (event.key === "Escape") finish();
        else return;
        event.preventDefault();
      }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: whitePage ? "#fff" : "#000", outline: "none", cursor: "default" }}
    >
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", imageRendering: "pixelated" }} />
      <div
        style={{
          position: "absolute",
          insetInline: 0,
          bottom: 16,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          padding: "0 16px",
          color: ink,
          font: "14px system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <span data-match-status style={{ maxWidth: "46rem" }}>
          {index + 1} of {total}. {asks[trial.key]}
          {names && ` This is the ${names[adjusting ? 1 : 0].toLowerCase()}${adjusting ? ", the one you change" : ": look, then press Space for the one you change"}.`}
        </span>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12 }}>
          {trial.flips && (
            <button type="button" style={button} onClick={() => setAdjusting((now) => !now)}>
              Space: {names?.[adjusting ? 0 : 1].toLowerCase()}
            </button>
          )}
          <button type="button" style={{ ...button, opacity: adjusting ? 1 : 0.4 }} disabled={!adjusting} onClick={() => change(-1)}>
            ↓ Darker
          </button>
          <button type="button" style={{ ...button, opacity: adjusting ? 1 : 0.4 }} disabled={!adjusting} onClick={() => change(1)}>
            ↑ Lighter
          </button>
          <button type="button" style={{ ...button, opacity: adjusting ? 1 : 0.4 }} disabled={!adjusting} onClick={record}>
            Enter: they match
          </button>
          <button type="button" style={button} onClick={finish}>
            Esc: stop
          </button>
        </div>
      </div>
    </div>
  );
}
