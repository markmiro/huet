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

const themeHues = (theme: Theme) => hues.map((hue) => theme.colors?.[hue] ?? defaultColors[hue]);

const sheet = "hc:absolute hc:rounded-[.375em] hc:pointer-events-auto";
const sheetShadow = "hc:shadow-[0_0_0_.5px_rgb(0_0_0/.25),0_1px_4px_rgb(0_0_0/.3)]";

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
 * Pick a theme from the fanned deck. Each blade shows, from its tip: the page's
 * background in that theme, the theme's hues, and its text color. The cover
 * names the picked theme, or the one under the pointer.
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
          const { root, step: stepFrom } = resolveTheme(theme, { background });
          const colors = [root.hex, ...themeHues(theme), stepFrom(root, 100).hex];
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
                "hc:flex hc:flex-col hc:gap-[.125em] hc:p-[.125em] hc:cursor-pointer hc:bg-[#fff]",
                "hc:transition-transform hc:duration-300 hc:ease-out hc:motion-reduce:transition-none",
                // Each blade opens from behind the cover
                "hc:transform-[rotate(var(--angle))_translateY(var(--pull))]",
                "hc:group-data-starting-style:transform-[rotate(var(--closed))] hc:group-data-ending-style:transform-[rotate(var(--closed))]",
                "hc:[--pull:0em] hc:hover:[--pull:-.5em] hc:data-checked:[--pull:-1em]",
              )}
              style={
                {
                  ...place,
                  zIndex: entries.length - i,
                  "--angle": `${coverAngle + (i + 1) * step}deg`,
                  "--closed": `${coverAngle}deg`,
                } as React.CSSProperties
              }
            >
              {colors.map((color, chip) => (
                <span key={chip} className="hc:h-[2.25em] hc:shrink-0 hc:first:rounded-t-[.25em]" style={{ backgroundColor: color }} />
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

const miniAngles = [12, 34, 56, 78, 100];

/** A small deck for the button: the cover, and a blade for each of the theme's hues. */
export function MiniDeck({ theme, rivet }: { theme: Theme; rivet: string }) {
  return (
    <svg aria-hidden viewBox="0 0 28 28" className="hc:block hc:shrink-0 hc:size-[1.75em]">
      {themeHues(theme)
        .map((color, i) => (
          <rect key={i} x="3.5" y="1" width="8" height="23" rx="1.5" fill={color} transform={`rotate(${miniAngles[i]} 7.5 20)`} />
        ))
        .reverse()}
      <rect x="3.5" y="1" width="8" height="23" rx="1.5" fill="currentColor" transform="rotate(-8 7.5 20)" />
      <circle cx="7.5" cy="20" r="1.5" fill={rivet} />
    </svg>
  );
}
