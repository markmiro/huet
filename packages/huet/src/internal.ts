/*
  Not public API: shared with huet-react, and free to change in any release.
  `resolveTheme` gives the solver behind a theme on one background: `root` is
  the background, and `step(surface, amount, ramp)` is the color a class such
  as `huet-bg-blue-25` gets on that surface. The configurator's previews draw
  with it, since previews of themes that aren't mounted can't use classes.
  `rampThrough` and `contrast` (the solver's APCA Lc) are for pages that
  place their own colors on a theme, such as the shadcn demo's accent and
  chart palette. `fade` is how a theme's contrast below 1 fades a color
  toward the page, for colors such pages work out at full contrast.
  `defaultFlare` is the flare a theme without one uses. `colorGaps` measures
  how far apart two colors look, as `withBrand` does.
*/
export { resolveTheme, themeVariables } from "./core/theme";
export { rampThrough } from "./core/ramp";
export type { RampThrough } from "./core/ramp";
export { contrast, defaultFlare } from "./core/color";
export { defaultHueRamp } from "./core/hueRamp";
export type { ResolvedTheme } from "./core/theme";
export { fade } from "./core/steps";
export type { StepRamp, Surface } from "./core/steps";
/** CIE L*, 0 to 1. */
export { lightness } from "./core/color";
export { colorGaps, signalGap } from "./core/brand";
