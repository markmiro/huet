import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { resolveTheme } from "huet/internal";
import {
  autoBrightness,
  compensator,
  macBookPro16,
  pageOfElement,
  rooms,
  studioDisplay,
  uniformPage,
  viewing,
  type Detail,
  type Display,
  type Light,
  type Page,
  type Room,
  type Scene,
  type Viewer,
} from "huet/viewing";
import usePersistentState, { asBoolean, asNumber, asOneOf } from "../../../../packages/huet-react/src/private/persistentState";
import { subscribeTheme, useDemoTheme } from "../themeStore";
import EyeCheck from "./EyeCheck";
import MatchCheck from "./MatchCheck";
import Mock, { detailNames, detailSizes, drawnDetails, type DetailKey, type Drawn } from "./Mock";

/*
  The viewing model, as a setup to tweak: a room, a screen, a page and an eye
  on one side, and on the other what they do to a detail of the page. The page
  is a mock that stands for a full-screen page on the chosen screen, drawn
  twice: with the theme's colors, and with the colors `resolveTheme`'s
  `viewing` option gives for this scene.
*/

type RoomName = keyof typeof rooms;
const roomNames = Object.keys(rooms) as RoomName[];

/** What the glass mirrors, as a multiple of a white surface under the room's light. */
const behinds = [
  { value: 0, name: "Something black" },
  { value: 0.5, name: "A wall" },
  { value: 1, name: "A white wall, or the sky" },
  { value: 5, name: "A window or a lamp" },
];

const panels = {
  miniLed: { name: "16-inch MacBook Pro, mini-LED (1,000,000:1)", screen: macBookPro16 },
  lcd: { name: "The same with an ordinary LCD (1,200:1)", screen: { ...macBookPro16, black: 1 / 1200 } },
  studio: { name: "27-inch Studio Display, LCD (1,050:1)", screen: studioDisplay },
} as const;
type PanelKey = keyof typeof panels;

/** Sizes to try a detail at, in CSS pixels on the full-size page. */
const sizes = {
  drawn: { name: "As drawn", size: null },
  hairline: { name: "Hairline, 1 × 200", size: [1, 200] },
  stroke: { name: "Letter stroke, 1.5 × 8", size: [1.5, 8] },
  icon: { name: "Icon, 16 × 16", size: [16, 16] },
  button: { name: "Button, 90 × 32", size: [90, 32] },
  card: { name: "Card, 400 × 200", size: [400, 200] },
} as const;
type SizeKey = keyof typeof sizes;

const pigments = [
  { value: 0, name: "Very dark" },
  { value: 0.5, name: "Brown" },
  { value: 1, name: "Blue or green" },
];

/**
 * Where the light at a spot comes from: the parts of `Light`, in the order
 * they're stacked. Neighbors in that order are hues that stay apart for
 * color-blind readers too: yellow and green side by side don't.
 */
const sources = [
  { key: "surface", name: "The surface's own light", swatch: "huet-bg-50" },
  { key: "pageGlare", name: "The rest of the page, scattered in the eye", swatch: "huet-bg-blue-100" },
  { key: "reflected", name: "The room, reflected off the glass", swatch: "huet-bg-yellow-100" },
  { key: "roomGlare", name: "The room, scattered in the eye", swatch: "huet-bg-purple-100" },
  { key: "leak", name: "The panel's leak", swatch: "huet-bg-green-100" },
] as const satisfies readonly { key: keyof Light; name: string; swatch: string }[];

/** The room rows' columns, from the width where they fit side by side. */
const roomColumns = "sm:grid-cols-[8.5rem_minmax(0,1fr)_5.5rem_8rem_10rem] sm:gap-x-3";

const fixed = (value: number, digits: number) => value.toFixed(digits).replace(/\.?0+$/, "");
/** A luminance in cd/m², to about three figures. */
const nits = (value: number) => {
  const size = Math.abs(value);
  return `${size >= 100 ? Math.round(value) : size >= 1 ? fixed(value, 1) : size >= 0.01 ? fixed(value, 3) : size === 0 ? "0" : value.toExponential(1)} cd/m²`;
};
const percent = (value: number) => {
  const shown = value * 100, size = Math.abs(shown);
  return `${size >= 10 ? Math.round(shown) : size >= 1 ? fixed(shown, 1) : fixed(shown, 2)}%`;
};
const steps = (value: number) => (value >= 10 ? Math.round(value).toString() : fixed(value, 1));
/** A strength in L* points. */
const points = (value: number) => (value >= 20 ? Math.round(value).toString() : value >= 2 ? fixed(value, 1) : fixed(value, 2));
const lux = (value: number) => `${value >= 1000 ? `${fixed(value / 1000, 1)}k` : Math.round(value)} lux`;

// The room light slider is logarithmic: 0 is darkness, and the rest runs from 1 to 100,000 lux.
const luxOfSlider = (at: number) => (at <= 0 ? 0 : Math.round(10 ** ((at / 100) * 5)));
const sliderOfLux = (value: number) => (value < 1 ? 0 : (Math.log10(value) / 5) * 100);

export default function ViewingLight() {
  const demo = useDemoTheme();
  const [illuminance, setIlluminance] = usePersistentState("demo:viewing:lux", 150, asNumber);
  const [behind, setBehind] = usePersistentState("demo:viewing:behind", 0.5, asNumber);
  const [auto, setAuto] = usePersistentState("demo:viewing:auto", true, asBoolean);
  const [manual, setManual] = usePersistentState("demo:viewing:nits", 250, asNumber);
  const [panel, setPanel] = usePersistentState<PanelKey>("demo:viewing:panel", "miniLed", asOneOf(Object.keys(panels) as PanelKey[]));
  const [background, setBackground] = usePersistentState("demo:viewing:background", 1, asNumber);
  const [media, setMedia] = usePersistentState("demo:viewing:media", false, asBoolean);
  const [block, setBlock] = usePersistentState("demo:viewing:block", true, asBoolean);
  const [picked, setPicked] = usePersistentState<DetailKey>("demo:viewing:detail", "inset", asOneOf(Object.keys(detailNames) as DetailKey[]));
  const [sizeKey, setSizeKey] = usePersistentState<SizeKey>("demo:viewing:size", "drawn", asOneOf(Object.keys(sizes) as SizeKey[]));
  const [distance, setDistance] = usePersistentState("demo:viewing:distance", 0.5, asNumber);
  const [age, setAge] = usePersistentState("demo:viewing:age", 35, asNumber);
  const [pigment, setPigment] = usePersistentState("demo:viewing:pigment", 0.5, asNumber);
  const [scatter, setScatter] = usePersistentState("demo:viewing:scatter", 1, asNumber);
  const [threshold, setThreshold] = usePersistentState("demo:viewing:threshold", 1, asNumber);
  const [floor, setFloor] = usePersistentState("demo:viewing:floor", 0.3, asNumber);
  const [flare, setFlare] = usePersistentState("demo:viewing:referenceFlare", 1, asNumber);
  const [retina, setRetina] = usePersistentState("demo:viewing:retina", false, asBoolean);

  const reset = () => {
    setIlluminance(150), setBehind(0.5), setAuto(true), setManual(250), setPanel("miniLed");
    setBackground(1), setMedia(false), setBlock(true), setPicked("inset"), setSizeKey("drawn");
    setDistance(0.5), setAge(35), setPigment(0.5), setScatter(1), setThreshold(1), setFloor(0.3), setFlare(1);
  };

  const screen = panels[panel].screen;
  const white = auto ? autoBrightness(illuminance, screen) : manual;
  // Sliders stay quick: the model follows a moment behind them.
  const settings = useDeferredValue(
    useMemo(
      () => ({
        display: { ...screen, white } as Display,
        room: { illuminance, surround: 0.3, behind } as Room,
        viewer: { distance, age, pigment, scatter, threshold, floor: floor / 100 } as Viewer,
        reference: { white: 80, flare: flare / 100 },
      }),
      [white, screen, illuminance, behind, distance, age, pigment, scatter, threshold, floor, flare],
    ),
  );
  const { display, room, viewer, reference } = settings;

  // The mock as designed, and what it puts on the screen
  const plain = useMemo(() => resolveTheme(demo.theme, { background }), [demo.theme, background]);
  const designed = useRef<HTMLDivElement>(null), adjustedMock = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<Page>(() => uniformPage(0));
  const [drawn, setDrawn] = useState<Partial<Record<DetailKey, Drawn>>>({});
  const [drawnAdjusted, setDrawnAdjusted] = useState<Partial<Record<DetailKey, Drawn>>>({});
  const [width, setWidth] = useState(0);
  // The demo's page is hidden until its own theme is mounted, and a hidden mock reads as blank.
  const [shown, setShown] = useState(0);
  useEffect(() => subscribeTheme(() => setShown((count) => count + 1)), []);
  useLayoutEffect(() => {
    const mock = designed.current!;
    setPage(pageOfElement(mock));
    setDrawn(drawnDetails(mock));
  }, [plain, media, block, width, shown]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(designed.current!);
    return () => observer.disconnect();
  }, []);

  const scene: Scene = useMemo(() => ({ display, room, viewer, page, reference }), [display, room, viewer, page, reference]);
  const model = useMemo(() => viewing(scene), [scene]);
  const adjusted = useMemo(() => resolveTheme(demo.theme, { background, viewing: compensator(scene) }), [demo.theme, background, scene]);
  useLayoutEffect(() => setDrawnAdjusted(drawnDetails(adjustedMock.current!)), [adjusted, media, block, width]);

  // The detail being measured
  const key = drawn[picked] ? picked : "pill";
  const at = drawn[key];
  const detail: Detail | null = useMemo(() => {
    if (!at) return null;
    const [w, h] = sizes[sizeKey].size ?? detailSizes[at.kind];
    return { color: at.color, background: at.background, width: w, height: h, x: at.x, y: at.y };
  }, [at, sizeKey]);
  const seen = useMemo(() => detail && model.visibility(detail), [model, detail]);
  const other = drawnAdjusted[key];
  const fixedUp = useMemo(
    () => detail && other && { color: other.color, background: other.background, ...model.visibility({ ...detail, color: other.color, background: other.background }) },
    [model, detail, other],
  );

  // The same detail in every room
  const roomName = roomNames.find((name) => rooms[name].illuminance === illuminance && rooms[name].behind === behind);
  const rows = useMemo(() => {
    if (!detail) return [];
    const list: { name: string; room: Room; white: number; current: boolean }[] = roomNames.map((name) => ({
      name,
      room: rooms[name],
      white: auto ? autoBrightness(rooms[name].illuminance, screen) : display.white,
      current: name === roomName,
    }));
    if (!roomName) list.unshift({ name: "as set", room, white: display.white, current: true });
    return list.map((row) => {
      const there = viewing({ ...scene, room: row.room, display: { ...display, white: row.white } });
      return { ...row, seen: there.visibility(detail), restored: there.compensate(detail) };
    });
  }, [detail, scene, display, screen, room, roomName, auto]);

  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const showTip = (event: { clientX: number; clientY: number }, text: string) => setTip({ x: event.clientX, y: event.clientY, text });

  // A picture of the stray light: what's added to every pixel, scaled so the brightest stays white
  const veil = Math.max(0, seen?.light.flare ?? 0);
  const filterId = useId().replace(/:/g, "");
  const filter = retina ? `url(#${filterId})` : undefined;

  return (
    <div className="mx-auto w-full max-w-[90rem] p-4">
      <h1 className="text-3xl font-bold">Viewing light</h1>
      <p className="huet-text-60 mt-1 max-w-[46rem]">
        A color on a screen never reaches your eye alone. The room reflects off the glass, and your eye scatters the rest of the page, and the room, over what you're looking
        at. That extra light lands on a detail and on what's around it alike, so the difference between them looks weaker. This page models how much, and what colors would
        undo it.
      </p>

      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <filter id={filterId} colorInterpolationFilters="linearRGB">
          <feComponentTransfer>
            {(["feFuncR", "feFuncG", "feFuncB"] as const).map((Channel) => (
              <Channel key={Channel} type="linear" slope={1 / (1 + veil)} intercept={veil / (1 + veil)} />
            ))}
          </feComponentTransfer>
        </filter>
      </svg>

      {/* Small screens: the room, then the page and its numbers, then the other controls. Large ones: every control in a column beside the page. */}
      <div className="mt-4 flex flex-col gap-4 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-6">
        <div data-huet-forms className="contents lg:sticky lg:top-16 lg:flex lg:max-h-[calc(100vh-5rem)] lg:flex-col lg:gap-3 lg:self-start lg:overflow-y-auto lg:pr-2">
          <Group title="Room" first>
            <div className="grid grid-cols-2 gap-1" role="group" aria-label="Room">
              {roomNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === roomName}
                  onClick={() => (setIlluminance(rooms[name].illuminance), setBehind(rooms[name].behind))}
                  className={`cursor-pointer rounded px-2 py-1.5 text-left text-sm first-letter:uppercase ${name === roomName ? "huet-bg-100 font-bold" : "huet-bg-10"}`}
                >
                  {name}
                </button>
              ))}
            </div>
            <Range label="Light on the screen" value={sliderOfLux(illuminance)} min={0} max={100} step={0.5} onChange={(v) => setIlluminance(luxOfSlider(v))} shown={lux(illuminance)} />
            <Choice label="Behind you, mirrored in the glass" value={String(behind)} onChange={(v) => setBehind(Number(v))} options={behinds.map((b) => [String(b.value), b.name])} />
          </Group>
          <Group title="Screen">
            <Choice label="Model" value={panel} onChange={(v) => setPanel(v as PanelKey)} options={Object.entries(panels).map(([k, p]) => [k, p.name])} />
            <Check label="Automatic brightness (a guess at Apple's curve)" checked={auto} onChange={setAuto} />
            <Range label="White" value={Math.round(white)} min={screen.dimmest} max={1000} step={1} onChange={(v) => (setAuto(false), setManual(v))} shown={nits(Math.round(white))} />
          </Group>
          <Group title="Page">
            <Range label="Background" value={background} min={0} max={1} step={0.01} onChange={setBackground} shown={background === 0 ? "dark end" : background === 1 ? "light end" : fixed(background, 2)} />
            <Check label="A bright picture" checked={media} onChange={setMedia} />
            <Check label="A block from the other end of the ramp" checked={block} onChange={setBlock} />
          </Group>
          <Group title="Detail">
            <Choice
              label="Measure (or click one in the page)"
              value={key}
              onChange={(v) => setPicked(v as DetailKey)}
              options={(Object.keys(detailNames) as DetailKey[]).filter((k) => drawn[k]).map((k) => [k, detailNames[k]])}
            />
            <Choice label="Size" value={sizeKey} onChange={(v) => setSizeKey(v as SizeKey)} options={Object.entries(sizes).map(([k, s]) => [k, s.name])} />
          </Group>
          <Group title="Eye">
            <Range label="Distance from the screen" value={distance} min={0.25} max={1} step={0.05} onChange={setDistance} shown={`${Math.round(distance * 100)} cm`} />
            <Range label="Age" value={age} min={20} max={75} step={1} onChange={setAge} shown={`${age}`} />
            <Choice label="Eye color" value={String(pigment)} onChange={(v) => setPigment(Number(v))} options={pigments.map((p) => [String(p.value), p.name])} />
            <Range label="Scatter in the eye" value={scatter} min={0.25} max={4} step={0.05} onChange={setScatter} shown={`× ${fixed(scatter, 2)}`} />
            <Range label="Threshold" value={threshold} min={0.25} max={4} step={0.05} onChange={setThreshold} shown={`× ${fixed(threshold, 2)}`} />
            <Range label="Floor: light the eye adds over everything" value={floor} min={0} max={4} step={0.05} onChange={setFloor} shown={`${fixed(floor, 2)}% of white`} />
          </Group>
          <Group title="Designed for">
            <Range label="Flare the colors were chosen under" value={flare} min={0} max={5} step={0.1} onChange={setFlare} shown={`${fixed(flare, 1)}% of 80 cd/m²`} />
          </Group>
          <button type="button" onClick={reset} className="huet-border-40 order-3 cursor-pointer self-start rounded border px-3 py-1.5 text-sm lg:order-none">
            Reset everything
          </button>
        </div>

        <div className="order-2 flex min-w-0 flex-col gap-8 lg:order-none">
          <section aria-label="The page, as designed and adjusted">
            <div className="grid gap-4 sm:grid-cols-2">
              <figure>
                <figcaption className="mb-1 text-sm font-bold">As designed</figcaption>
                <Mock ref={designed} theme={plain} media={media} block={block} selected={key} onSelect={setPicked} label="The page with the theme's colors" filter={filter} />
              </figure>
              <figure>
                <figcaption className="mb-1 text-sm font-bold">Adjusted for this light</figcaption>
                <Mock ref={adjustedMock} theme={adjusted} media={media} block={block} selected={key} onSelect={setPicked} label="The page with colors adjusted for the viewing conditions" filter={filter} />
              </figure>
            </div>
            <div data-huet-forms className="mt-2">
              <Check label="Add the stray light to both pictures" checked={retina} onChange={setRetina} />
            </div>
            <p className="huet-text-60 mt-1 max-w-[46rem] text-sm">
              {retina
                ? `Both pictures now have ${percent(veil)} of white added everywhere, the stray light at the selected detail, with white kept white. It's a sketch: your room and your eye add their own on top, and no picture can dim your screen or blind you a little.`
                : "These are the colors sent to the screen. The glare happens in the room and in your eye, so a picture can't show it: what you see here is these colors under your own light, not the room chosen in the controls. The numbers below are the model's. The two tests at the bottom check them against you."}
            </p>
          </section>

          {detail && seen && fixedUp && (
            <section aria-label="The selected detail" className="huet-bg-5 rounded-lg p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="text-lg font-bold">{detailNames[key]}</h2>
                <Pair color={detail.color} background={detail.background} />
                <span className="huet-text-60 text-sm">
                  {detail.width} × {detail.height} px, {fixed(seen.size, 1)}′ to the eye
                </span>
              </div>
              <p className="huet-text-60 mt-1 text-sm">
                How strong it looks against what it's on, in L* points as the eye gets them. White is 100 from black, and a subtle fill about 5.
              </p>
              <Bars
                rows={[
                  { name: "Meant to be", note: `on an ${reference.white} cd/m² screen with ${percent(reference.flare)} flare`, value: seen.intended, swatch: "huet-bg-40" },
                  { name: "Here", note: seen.steps < 1 ? "invisible" : percent(seen.strength / seen.intended) + " of that", value: seen.strength, swatch: "huet-bg-blue-100" },
                  {
                    name: "Here, adjusted",
                    note: fixedUp.color === detail.color && fixedUp.background === detail.background ? "no change needed" : `as ${fixedUp.color} on ${fixedUp.background}`,
                    value: fixedUp.strength,
                    swatch: "huet-bg-blue-100",
                  },
                ]}
              />
              {(fixedUp.color !== detail.color || fixedUp.background !== detail.background) && (
                <p className="huet-text-60 mt-2 text-sm">
                  The adjusted colors are the theme's, not this detail's alone: a theme doesn't know where its surfaces are, so it judges each background at a typical spot for
                  it. They can land over or under what was meant. Where the light is too strong for the screen to show everything, every color gets the same share.
                </p>
              )}
              <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-4">
                <Figure label="Stray light on this spot" value={percent(seen.light.flare)} note={`of white: ${nits(seen.light.total - seen.light.surface)}. This is the "flare" here.`} />
                <Figure
                  label="Can it be seen?"
                  value={seen.steps < 1 ? "No" : `${steps(seen.steps)} steps`}
                  note={seen.steps < 1 ? "It's under one detection threshold from what it's on." : "Detection thresholds between it and what it's on. Under 1 it's invisible."}
                />
                <Figure label="Light it keeps" value={percent(seen.kept)} note="The eye's optics spread the rest of what it adds onto what's around it." />
                <Figure label="White on this screen" value={nits(display.white)} note={auto ? "picked for the room" : "set by hand"} />
              </dl>
            </section>
          )}

          <section aria-label="The detail in every room">
            <h2 className="text-lg font-bold">Where the light comes from, room by room</h2>
            <p className="huet-text-60 mt-1 max-w-[46rem] text-sm">
              The light reaching your eye from the spot beside the detail, split by source. {auto ? "Each room is at the brightness the screen would pick for it." : `Every room is at ${nits(display.white)}.`}
            </p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {sources.map((source) => (
                <li key={source.key} className="flex items-center gap-1.5">
                  <span className={`${source.swatch} inline-block size-3 rounded-xs`} />
                  {source.name}
                </li>
              ))}
            </ul>
            <div role="table" aria-label="The detail in every room" className="mt-3 text-sm tabular-nums">
              <div role="row" className={`huet-text-60 hidden pr-1 pb-1 pl-3 sm:grid ${roomColumns}`}>
                <span role="columnheader">Room</span>
                <span role="columnheader">Light at the spot</span>
                <span role="columnheader" className="text-right">
                  Stray light
                </span>
                <span role="columnheader" className="text-right">
                  Strength (meant: {seen ? points(seen.intended) : ""})
                </span>
                <span role="columnheader">Color that restores it</span>
              </div>
              {/* The current room is marked with a bar, not a surface: a surface would shift the bars' colors away from the legend's. */}
              {rows.map((row) => (
                <div key={row.name} role="row" className={`huet-border-20 grid grid-cols-2 items-center gap-y-1 border-t py-1.5 pr-1 pl-3 ${roomColumns} ${row.current ? "font-bold shadow-[inset_3px_0_0_currentColor]" : ""}`}>
                  <div role="cell" className="col-span-2 sm:col-span-1">
                    <span className="inline-block first-letter:uppercase">{row.name}</span>
                    <span className="huet-text-60 font-normal sm:block">
                      <span className="sm:hidden"> · </span>
                      {lux(row.room.illuminance)}, {Math.round(row.white)} cd/m²
                    </span>
                  </div>
                  <div role="cell" className="col-span-2 sm:col-span-1">
                    <Shares light={row.seen.light} onTip={showTip} onLeave={() => setTip(null)} />
                  </div>
                  <div role="cell" className="sm:text-right">
                    <span className="huet-text-60 font-normal sm:hidden">Stray light </span>
                    {percent(row.seen.light.flare)}
                  </div>
                  <div role="cell" className="text-right">
                    {row.seen.steps < 1 ? "invisible" : points(row.seen.strength)}
                    <span className="huet-text-60 font-normal sm:hidden"> of {points(row.seen.intended)} L* points</span>
                    {row.seen.steps >= 1 && <span className="huet-text-60 hidden font-normal sm:inline"> · {percent(row.seen.strength / row.seen.intended)}</span>}
                  </div>
                  <div role="cell" className="col-span-2 font-normal sm:col-span-1">
                    {row.restored.color === detail?.color ? (
                      <span className="huet-text-60">
                        <span className="sm:hidden">Fine </span>as designed
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="huet-text-60 sm:hidden">Restored by</span>
                        <Pair color={row.restored.color} background={detail!.background} />
                        {row.restored.color}
                        {!row.restored.restored && <span className="huet-text-60">(not enough)</span>}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section aria-label="Stray light across the page">
            <h2 className="text-lg font-bold">Stray light across the page</h2>
            <p className="huet-text-60 mt-1 max-w-[46rem] text-sm">
              The light that lands on each spot from everywhere else, as a share of white. Bright parts of the page spill onto the dark parts next to them. Turn on the bright
              picture or the block to see it.
            </p>
            <StrayMap model={model} page={page} display={display} marker={at} onTip={showTip} onLeave={() => setTip(null)} />
          </section>

          <section aria-label="Check it with your own eyes">
            <h2 className="text-lg font-bold">Check it with your own eyes</h2>
            <p className="huet-text-60 mt-1 max-w-[46rem] text-sm">
              Two tests, about six minutes together. Sit where you usually do, and first set the screen, its white and the room above to match yours (turn automatic
              brightness off on the Mac so it holds still). Each test says what the model expected, and fits the model to what you saw.
            </p>
            <div className="mt-4 grid gap-8">
              <section aria-label="Matching test">
                <h3 className="font-bold">How strong a difference looks</h3>
                <p className="huet-text-60 mt-1 mb-3 max-w-[46rem] text-sm">
                  Five matches, twice each, about four minutes. You make a gray stand out from what it's on as much as another does: a fill on a black page against one on a
                  white page, the same with labels, a fill in a black card inside a white page, and a small square against a large block. The stripes come first and check the
                  screen itself. The fit sets the eye's floor.
                </p>
                <MatchCheck
                  display={display}
                  room={room}
                  viewer={viewer}
                  onUse={(found) => setFloor(Math.round(found.floor * 10000) / 100)}
                />
              </section>
              <section aria-label="Eye check">
                <h3 className="font-bold">What you can only just see</h3>
                <p className="huet-text-60 mt-1 mb-3 max-w-[46rem] text-sm">
                  Four screens, twice each, about two minutes. Each shows a square that you make stronger until you can only just see it. The fit sets the threshold, the eye's
                  scatter and the room's light.
                </p>
                <EyeCheck
                  display={display}
                  room={room}
                  viewer={viewer}
                  onUse={(found) => {
                    if (found.fitted.threshold) setThreshold(Math.round(found.threshold * 100) / 100);
                    if (found.fitted.scatter) setScatter(Math.round(found.scatter * 100) / 100);
                    if (found.fitted.illuminance) setIlluminance(Math.round(found.illuminance));
                  }}
                />
              </section>
            </div>
          </section>
        </div>
      </div>

      {tip && (
        <div role="tooltip" className="huet-bg-100 pointer-events-none fixed z-50 max-w-64 rounded px-2 py-1 text-sm shadow" style={{ left: Math.min(tip.x + 12, window.innerWidth - 270), top: tip.y + 16 }}>
          {tip.text}
        </div>
      )}
    </div>
  );
}

function Group({ title, first, children }: { title: string; first?: boolean; children: ReactNode }) {
  return (
    <fieldset className={`huet-border-20 flex min-w-0 flex-col gap-2.5 rounded-lg border px-3 pt-1 pb-3 lg:order-none ${first ? "order-1" : "order-3"}`}>
      <legend className="px-1 text-sm font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Range({ label, value, min, max, step, onChange, shown }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; shown: string }) {
  const id = useId();
  return (
    <div className="text-sm">
      <div className="flex justify-between gap-2">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="huet-text-60 shrink-0 tabular-nums">
          {shown}
        </output>
      </div>
      <input id={id} type="range" className="block w-full" value={value} min={min} max={max} step={step} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: (readonly [string, string])[] }) {
  const id = useId();
  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-0.5 block">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="huet-border-20 w-full rounded-xs py-1 pl-2">
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-0.5" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

/** A color on its background, as a swatch. */
function Pair({ color, background }: { color: string; background: string }) {
  return (
    <span className="huet-border-30 inline-grid size-6 shrink-0 place-items-center rounded-xs border" style={{ background }} title={`${color} on ${background}`}>
      <span className="size-3 rounded-full" style={{ background: color }} />
    </span>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="huet-text-60">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
      <dd className="huet-text-60">{note}</dd>
    </div>
  );
}

/** Horizontal bars on one scale, each labelled with its value. */
function Bars({ rows }: { rows: { name: string; note: string; value: number; swatch: string }[] }) {
  const most = Math.max(...rows.map((row) => row.value), 1e-9);
  return (
    <div className="mt-3 grid grid-cols-1 items-center gap-x-3 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
      {rows.map((row) => (
        <div key={row.name} className="grid grid-cols-subgrid items-center gap-y-1 sm:col-span-2">
          <div>
            <div className="font-bold">{row.name}</div>
            <div className="huet-text-60">{row.note}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`${row.swatch} h-3 rounded-r-sm`} style={{ width: `${(row.value / most) * 85}%`, minWidth: 2 }} />
            <span className="font-bold tabular-nums">{points(row.value)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

interface Tips {
  onTip: (event: { clientX: number; clientY: number }, text: string) => void;
  onLeave: () => void;
}

/** One spot's light as a bar split by source. Light the page takes away isn't a part of the bar: it's in the stray light column. */
function Shares({ light, onTip, onLeave }: { light: Light } & Tips) {
  const parts = sources.map((source) => ({ ...source, value: Math.max(0, light[source.key]) }));
  const sum = parts.reduce((total, part) => total + part.value, 0) || 1;
  return (
    <div className="flex h-5 w-full gap-0.5" role="img" aria-label={parts.map((part) => `${part.name}: ${percent(part.value / sum)}`).join(", ")}>
      {parts
        .filter((part) => part.value / sum >= 0.004)
        .map((part) => (
          <div
            key={part.key}
            className={`${part.swatch} grid min-w-0.5 place-items-center overflow-hidden rounded-xs text-xs font-normal`}
            style={{ flex: `${part.value / sum} 0 0` }}
            onPointerMove={(event) => onTip(event, `${part.name}: ${nits(light[part.key])}, ${percent(part.value / sum)} of the light here`)}
            onPointerLeave={onLeave}
          >
            {part.value / sum >= 0.14 && <span className="huet-text-100">{percent(part.value / sum)}</span>}
          </div>
        ))}
    </div>
  );
}

const cells = { columns: 40, rows: 26 };
/** 1, 2 or 5 times a power of ten, at or above `value`. */
const roundUp = (value: number) => {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= value * 0.999)!;
};
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Stray light over the page as a heat map: one hue, from the page's own color to its strongest blue. */
function StrayMap({ model, page, display, marker, onTip, onLeave }: { model: ReturnType<typeof viewing>; page: Page; display: Display; marker?: Drawn } & Tips) {
  const demo = useDemoTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const values = useMemo(() => {
    const list = new Float32Array(cells.columns * cells.rows);
    for (let row = 0; row < cells.rows; row++)
      for (let column = 0; column < cells.columns; column++) {
        const x = (column + 0.5) / cells.columns, y = (row + 0.5) / cells.rows;
        const own = page.light[Math.min(page.rows - 1, Math.floor(y * page.rows)) * page.columns + Math.min(page.columns - 1, Math.floor(x * page.columns))];
        list[row * cells.columns + column] = model.light(own, x, y).flare;
      }
    return list;
  }, [model, page]);
  // The scale stops at what 19 spots in 20 are under, so a few spots right beside something bright don't flatten the rest.
  const top = roundUp(Math.max(0.001, [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.95)]));
  // The scale's colors come from the theme, so the map reads on any background.
  const scale = useMemo(() => {
    const theme = resolveTheme(demo.theme, { background: demo.background });
    return [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((amount) => channels(theme.step(theme.root, amount, "blue").hex));
  }, [demo.theme, demo.background]);
  const colorAt = (share: number) => {
    const place = Math.max(0, Math.min(1, share)) * (scale.length - 1), low = Math.min(scale.length - 2, Math.floor(place));
    return scale[low].map((channel, i) => Math.round(channel + (scale[low + 1][i] - channel) * (place - low)));
  };
  useEffect(() => {
    const context = canvas.current!.getContext("2d")!;
    const image = context.createImageData(cells.columns, cells.rows);
    values.forEach((value, i) => {
      image.data.set([...colorAt(value / top), 255], i * 4);
    });
    context.putImageData(image, 0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, top, scale]);

  return (
    <div className="mt-3 max-w-[40rem]">
      <div
        className="huet-border-20 relative overflow-hidden rounded border"
        style={{ aspectRatio: "1728 / 1117" }}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const column = Math.min(cells.columns - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * cells.columns)));
          const row = Math.min(cells.rows - 1, Math.max(0, Math.floor(((event.clientY - box.top) / box.height) * cells.rows)));
          const value = values[row * cells.columns + column];
          onTip(event, `${percent(value)} of white (${nits(value * display.white)})${value < 0 ? ": this spot loses more light than it gains" : ""}`);
        }}
        onPointerLeave={onLeave}
      >
        <canvas ref={canvas} width={cells.columns} height={cells.rows} className="block size-full" role="img" aria-label={`Stray light across the page, from 0 to ${percent(top)} of white or more`} />
        {marker && <span className="huet-border-100 pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2" style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%` }} />}
      </div>
      <div className="mt-2 flex items-center gap-2 text-sm tabular-nums">
        0%
        <span className="h-2 flex-1 rounded-full" style={{ background: `linear-gradient(to right, ${scale.map((c) => `rgb(${c.join(" ")})`).join(", ")})` }} />
        {percent(top)} of white, or more
      </div>
      <p className="huet-text-60 mt-1 text-sm">The ring marks the selected detail. Spots brighter than their surroundings lose a little light instead, and show as 0.</p>
    </div>
  );
}
