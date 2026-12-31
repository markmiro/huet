import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { IconCheck, IconPencil } from "@tabler/icons-react";
import React, { useState } from "react";
import { hues, type Theme } from "huet";
import { defaultColors, resolveTheme } from "huet/internal";

import { useThemeConfigurator } from "../context";
import cx from "./cx";

/*
  The themes as a printer's color deck: a cover and one blade per theme, fanned
  around a rivet. All sizes are in em, so the popup's font size scales the deck.
*/
const width = 5.75;
/** From the rivet to a blade's tip, and to its other end. */
const reach = 17;
const tail = 2.25;
/** How far a blade slides out when it's picked or pointed at. */
const pull = 1;
const coverAngle = -8;

/**
 * Degrees between blades. The presets open to about a right angle, like a deck
 * held in one hand. Longer lists open wider, up to a half turn, before their
 * blades get narrower.
 */
function stepFor(count: number) {
  return Math.min(16, Math.max(113 / count, Math.min(7.5, 180 / count)));
}

/** The box around the fanned deck, and where the rivet sits in it. */
function deckBox(count: number) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= count; i++) {
    const angle = ((coverAngle + i * stepFor(count)) * Math.PI) / 180;
    for (const x of [-width / 2, width / 2])
      for (const y of [-reach - pull, tail]) {
        xs.push(x * Math.cos(angle) - y * Math.sin(angle));
        ys.push(x * Math.sin(angle) + y * Math.cos(angle));
      }
  }
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { width: Math.max(...xs) - left, height: Math.max(...ys) - top, x: -left, y: -top };
}

/** Heights of a chip and of the paper around it. */
const chip = 2.25;
const paper = 0.125;

/** A blade's chips, from its tip: the page's background, the theme's hues, and its text color. */
function chipColors(theme: Theme, background: number) {
  const { root, step } = resolveTheme(theme, { background });
  return [root.hex, ...hues.map((hue) => theme.colors?.[hue] ?? defaultColors[hue]), step(root, 100).hex];
}

const sheet = "hc:absolute hc:rounded-[.375em] hc:pointer-events-auto";
/** An outline, then a shadow on the next blade only. All around, they'd pile up into a dark halo on the page. */
const sheetShadow =
  "hc:shadow-[0_0_0_.5px_rgb(0_0_0/.25),0_1px_4px_rgb(0_0_0/.3),.5em_0_.3em_-.35em_rgb(0_0_0/.6),.8em_0_.8em_-.4em_rgb(0_0_0/.75)]";

/** The listed themes. An edited theme stands in for the one it came from. */
function useDeckThemes() {
  const { theme, themes, name, editedFrom } = useThemeConfigurator();
  if (name !== undefined) return { entries: Object.entries(themes), picked: name };
  if (editedFrom === undefined) return { entries: [["Custom", theme] as const, ...Object.entries(themes)], picked: "Custom" };
  return {
    entries: Object.entries(themes).map(([key, listed]) => [key, key === editedFrom ? theme : listed] as const),
    picked: editedFrom,
  };
}

/**
 * Pick a theme from the fanned deck. The cover names the picked theme, or the
 * one under the pointer.
 */
export default function ThemeDeck({ onEdit }: { onEdit: () => void }) {
  const { resolved, background, setTheme, name } = useThemeConfigurator();
  const { entries, picked } = useDeckThemes();
  const [pointed, setPointed] = useState<string>();
  const step = stepFor(entries.length);
  const box = deckBox(entries.length);
  const cover = resolved.step(resolved.root, 100);
  const shown = pointed ?? picked;
  const place: React.CSSProperties = {
    left: `${box.x - width / 2}em`,
    top: `${box.y - reach}em`,
    width: `${width}em`,
    height: `${reach + tail}em`,
    transformOrigin: `50% ${reach}em`,
  };

  return (
    <div
      className="hc:relative"
      style={{
        // Smaller where the window can't fit it
        fontSize: `min(.875rem, var(--available-width) / ${box.width}, var(--available-height) / ${box.height})`,
        width: `${box.width}em`,
        height: `${box.height}em`,
      }}
    >
      <RadioGroup
        aria-label="Theme"
        value={picked}
        onValueChange={(next) => {
          const theme = entries.find(([key]) => key === next)?.[1];
          if (theme) setTheme(theme);
        }}
      >
        {entries.map(([key, theme], i) => {
          return (
            <Radio.Root
              key={key}
              value={key}
              aria-label={key}
              onPointerEnter={() => setPointed(key)}
              onPointerLeave={() => setPointed(undefined)}
              className={cx(
                sheet,
                sheetShadow,
                "hc:flex hc:flex-col hc:cursor-pointer hc:bg-[#fff]",
                "hc:transition-[transform,box-shadow] hc:duration-300 hc:ease-out hc:motion-reduce:transition-none",
                // Each blade opens from behind the cover, where their shadows would pile up
                "hc:transform-[rotate(var(--angle))_translateY(var(--pull))]",
                "hc:group-data-starting-style:transform-[rotate(var(--closed))] hc:group-data-ending-style:transform-[rotate(var(--closed))]",
                "hc:group-data-starting-style:shadow-none hc:group-data-ending-style:shadow-none",
                "hc:[--pull:0em] hc:hover:[--pull:-.5em] hc:data-checked:[--pull:var(--picked)]",
              )}
              style={
                {
                  ...place,
                  gap: `${paper}em`,
                  padding: `${paper}em`,
                  zIndex: entries.length - i,
                  "--angle": `${coverAngle + (i + 1) * step}deg`,
                  "--picked": `${-pull}em`,
                  "--closed": `${coverAngle}deg`,
                } as React.CSSProperties
              }
            >
              {chipColors(theme, background).map((color, index) => (
                <span
                  key={index}
                  className="hc:shrink-0 hc:first:rounded-t-[.25em]"
                  style={{ height: `${chip}em`, backgroundColor: color }}
                />
              ))}
            </Radio.Root>
          );
        })}
      </RadioGroup>
      <div
        className={cx(sheet, sheetShadow, "hc:flex hc:flex-col hc:px-[.5em] hc:pt-[.75em]")}
        style={{
          ...place,
          zIndex: entries.length + 1,
          transform: `rotate(${coverAngle}deg)`,
          backgroundColor: cover.hex,
          color: resolved.step(cover, 100).hex,
        }}
      >
        <span className="hc:text-[.8125em] hc:leading-[1.25] hc:font-semibold hc:line-clamp-4 hc:wrap-anywhere">{shown}</span>
        <span className="hc:mt-[.25em] hc:flex hc:items-center hc:gap-[.25em] hc:text-[.75em]">
          {shown === picked && (name === undefined ? "Edited" : <IconCheck size="1.25em" stroke={2.5} />)}
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="hc:absolute hc:inset-x-[.5em] hc:bottom-[4.75em] hc:flex hc:items-center hc:justify-center hc:gap-[.375em] hc:h-[2.25em] hc:rounded-md hc:cursor-pointer hc:tint-hover hc:text-[.8125em]"
        >
          <IconPencil size="1.125em" stroke={2} />
          Edit
        </button>
        <span
          aria-hidden
          className="hc:absolute hc:rounded-full hc:size-[1.5em] hc:bg-[radial-gradient(circle_at_35%_30%,#f3dc9b,#c99b45_70%,#a87c2e)] hc:shadow-[0_0_0_.5px_rgb(0_0_0/.4),0_1px_2px_rgb(0_0_0/.4)]"
          style={{ left: `${width / 2 - 0.75}em`, top: `${reach - 0.75}em` }}
        />
      </div>
    </div>
  );
}

const miniShape = { x: -width / 2, y: -reach, width, height: reach + tail, rx: 0.6 };

/** A blade or the cover, with its shadow on the next blade. */
function MiniSheet({ fill }: { fill: string }) {
  return (
    <>
      <rect {...miniShape} x={miniShape.x + 0.55} fillOpacity={0.55} />
      <rect {...miniShape} fill={fill} stroke="#000" strokeOpacity={0.35} strokeWidth={0.12} />
    </>
  );
}

/** Memoized: the button renders with every edit, which changes one blade at most. */
const MiniBlade = React.memo(function MiniBlade({
  theme,
  background,
  angle,
  isPicked,
}: {
  theme: Theme;
  background: number;
  angle: number;
  isPicked: boolean;
}) {
  return (
    <g transform={`rotate(${angle}) translate(0 ${isPicked ? -pull : 0})`}>
      <MiniSheet fill="#fff" />
      {chipColors(theme, background).map((color, index) => (
        <rect
          key={index}
          x={paper - width / 2}
          y={paper - reach + index * (chip + paper)}
          width={width - 2 * paper}
          height={chip}
          fill={color}
        />
      ))}
    </g>
  );
});

/**
 * The fanned deck in miniature, for the button. Its cover takes the button's
 * text color, and `rivet` is the surface behind it.
 */
export function MiniDeck({ rivet }: { rivet: string }) {
  const { background } = useThemeConfigurator();
  const { entries, picked } = useDeckThemes();
  const box = deckBox(entries.length);
  const step = stepFor(entries.length);
  return (
    <svg
      aria-hidden
      viewBox={`${-box.x} ${-box.y} ${box.width} ${box.height}`}
      className="hc:block hc:shrink-0 hc:size-[1.875em]"
    >
      {/* Last blade first, as each lies over the next */}
      {entries
        .map(([key, theme], i) => (
          <MiniBlade
            key={key}
            theme={theme}
            background={background}
            angle={coverAngle + (i + 1) * step}
            isPicked={key === picked}
          />
        ))
        .reverse()}
      <g transform={`rotate(${coverAngle})`}>
        <MiniSheet fill="currentColor" />
        <circle r={1.1} fill={rivet} />
      </g>
    </svg>
  );
}
