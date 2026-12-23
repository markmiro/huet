import chroma from "chroma-js";
import React, { memo, useState } from "react";
import { hues, themes as presets, type Hue, type Theme } from "huet";

import { ColorEditor, SwatchRow } from "./ColorSwatches";

// Huet's default hues, for themes that leave some out
export const defaultColors = presets.Base.colors as Record<Hue, string>;

const label = (hue: Hue) => hue[0].toUpperCase() + hue.slice(1);

/**
 * The theme's signal hues as a row of swatches. Clicking one opens its hue
 * and saturation sliders under the row. A theme with `hueRamp` shows each hue
 * as given, so its editor has a lightness slider too.
 */
export default memo(function Hues({
  colors,
  onChange,
  withLightness = false,
}: {
  colors: Theme["colors"];
  onChange: (colors: Theme["colors"]) => void;
  /** Show a lightness slider too, for themes with `hueRamp` */
  withLightness?: boolean;
}) {
  const [selected, setSelected] = useState<Hue | null>(null);
  const colorOf = (hue: Hue) => colors?.[hue] ?? defaultColors[hue];
  const isDefault = (hue: Hue) => chroma(colorOf(hue)).hex() === chroma(defaultColors[hue]).hex();
  return (
    <SwatchRow
      swatches={hues.map((hue) => ({ key: hue, label: label(hue), fill: colorOf(hue), description: colorOf(hue) }))}
      selected={selected}
      onSelect={(key) => setSelected(key as Hue | null)}
      editor={
        selected && (
          <ColorEditor
            key={selected}
            name={label(selected)}
            color={colorOf(selected)}
            onChange={(color) => onChange({ ...colors, [selected]: color })}
            onReset={isDefault(selected) ? undefined : () => onChange({ ...colors, [selected]: defaultColors[selected] })}
            onClose={() => setSelected(null)}
            withLightness={withLightness}
          />
        )
      }
    />
  );
});
