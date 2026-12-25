# huet

Relative UI colors and themed images from one theme, for any framework. Choose a theme, then give each element a ramp and a contrast amount in its class name, such as `huet-bg-blue-20`. Huet works out the actual colors from the element's parent background, and recolors images to match. Layout stays with your framework or Tailwind.

For a React theme editor that drives these themes, see [`huet-react`](https://www.npmjs.com/package/huet-react). For emoji and other color fonts in the theme, see [`huet-emoji`](https://www.npmjs.com/package/huet-emoji).

## Install

```sh
pnpm add huet   # or: npm install huet
```

| Entry point | Contents |
| --- | --- |
| `huet` | The `Theme` type, preset `themes`, `mountTheme`, `themeCss`, `checkTheme`, class validation |
| `huet/media` | `recolorMedia`, one call that recolors a page's images, SVGs, videos and iframes. Small: each kind's recoloring code loads when a theme first changes it and the page has one |
| `huet/media.css` | Hides media before first paint, until `recolorMedia` takes them over |
| `huet/images` | `mountImages`, `mountSvgs`, `mountVideos`, `mountIframes`, `recolorImage`, `changesNothing`, and the lower-level recoloring functions |
| `huet/styles.css` | Huet's class styles |
| `huet/tailwind.css` | The same styles as a Tailwind v4 bridge |
| `huet/forms.css` | Optional minimal styles for native form controls, drawn from the theme |
| `huet/tailwind-merge` | `twMerge` and `withHuet`, so `cn()` helpers drop overridden Huet classes ([tailwind-merge](#tailwind-merge-and-cn)) |

`huet/core` is an alias of `huet`. Huet doesn't depend on React or any other framework. `huet/internal` is shared with `huet-react` and isn't public API.

## Minimal setup

```ts
import { mountTheme, themes, type Theme } from "huet";
import "huet/styles.css";

const theme: Theme = { neutral: ["#233b91", "#ffffff"] };
const colors = mountTheme(document.querySelector<HTMLElement>("#app")!, theme);

// Dark mode is the same theme on the dark end of its ramp. Updates set CSS
// variables without rerendering framework components.
colors.update(theme, { background: 0 });
// Or switch to a preset
colors.update(themes.Sunset);
// On unmount:
// colors.destroy();
```

```html
<div id="app">
  <section class="huet-bg-gray-20">
    <h2>Workspace</h2>
    <p class="huet-text-60">Manage your profile.</p>
    <input class="huet-bg-10 huet-bg/border-60" aria-label="Email" />
    <p class="huet-text-red-100">Invalid email address</p>
    <button class="huet-bg-blue-20">Save changes</button>
  </section>
</div>
```

Huet supplies colors. Add padding, border widths/styles, focus behavior, radii, and layout yourself. Mount after the root exists. Ordinary wrapper elements do not break background inheritance. Newly inserted, removed, reparented, or reclassified elements update automatically. One mount per independent DOM tree; dispose on unmount.

## Class syntax

`huet-PROPERTY-[RAMP-]AMOUNT`

| Part | Values |
| --- | --- |
| Property | `bg`, `text`, `border`, `outline`, `ring`, `fill`, `stroke` |
| Ramp (optional) | `gray`, `red`, `yellow`, `green`, `blue`, `purple`, `brand`, `white`, and `lift` for `bg` |
| Amount | `0`, `5`, `10`, `20`, `30`, `40`, `50`, `60`, `70`, `80`, `90`, `95`, `100` |

Examples: `huet-bg-blue-20`, `huet-text-100`, `huet-border-red-60`, `huet-outline-blue-80`, `huet-ring-60`, `huet-fill-blue-80`.

`huet-bg-lift-N` (experimental) steps the other way from `huet-bg-N`: back toward the page's end of the ramp, such as a white card in a gray panel. Its amounts are shares of the whole ramp, so `huet-bg-lift-5` about undoes `huet-bg-5`. It stops at the end of the ramp, so on a white or black page it does nothing. Give a lifted card a border from Huet (`huet-bg/border-10`), since a see-through one can land on the panel's own color.

`ring` colors Tailwind's [rings](#rings) and needs Tailwind for the ring itself. `fill` and `stroke` are for SVG: put them on the shape, or on a wrapper with a variant, such as `[&_svg]:huet-bg/fill-80`.

Amounts use the original 0–100 relative contrast scale, not Tailwind shades, opacity, or contrast ratios. The 13 amounts are Tailwind's 11 steps (50, 100, 200 … 900, 950 become 5, 10, 20 … 90, 95) plus both ends, but they measure distance from the parent's background, not a fixed lightness: on a dark parent, `huet-bg-10` is lighter than the parent. Zero matches the reference background; 100 requests the full available ramp strength. Equal steps in amount are equal steps in CIE L* lightness as seen on a real screen (with the theme's `flare` added), toward whichever end of the ramp text reads better against (measured with [APCA](https://github.com/Myndex/apca-w3)). Omitting the ramp uses the theme's neutral ramp. On a colored parent, neutral steps keep the parent's color: `huet-bg-20` on a blue card is a deeper or paler blue, blending into the neutral ramp only near 100. Hue classes such as `huet-text-red-100` aim for each hue's signal lightness (see [Themes](#themes)). The `white` ramp chooses a discrete color from the background, ignoring the local amount.

The classes use the solver from Huet's original React API, including its neutral and hue ramp corrections and the contrast fade.

### What colors are relative to

By default, every explicit property is relative to the nearest parent background. Setting a background automatically supplies foreground contrast 100 against that new background. An explicit text class overrides that automatic foreground.

```html
<!-- Text and border explicitly reference the parent background. -->
<button class="huet-bg-blue-20 huet-text-100 huet-border-red-60">Save</button>

<!-- Text and border explicitly reference this button's own background. -->
<button class="huet-bg-blue-20 huet-bg/text-100 huet-bg/border-red-60">Save</button>
```

`bg/text`, `bg/border`, `bg/outline`, `bg/ring`, `bg/fill`, and `bg/stroke` measure against the element's own background. The first three preserve the original `bg/fg`, `bg/b`, and `bg/o` reference semantics. Class ordering does not matter: the background is resolved first. Without an explicit background, the own-background and parent references are equivalent. Use one class per color property. Referencing other properties as a source is not supported in this first class API.

### Static checking

Use literal class names. Every amount and built-in ramp is statically recognized, with or without [Tailwind variants](#tailwind-variants):

```ts
import { validateClasses, type HuetClass } from "huet";
const background = "huet-bg-blue-20" satisfies HuetClass;
const hover = "hover:huet-bg-blue-30" satisfies HuetClass;
validateClasses("p-4 huet-text-blu-100"); // Unknown Huet class
validateClasses("huet-text-60 huet-bg/text-100"); // Conflicting text classes
validateClasses("huet-bg-10 hover:huet-bg-20"); // Fine: one background per variant
validateClasses("huet-bg-25"); // Not an amount; suggests huet-bg-20 or huet-bg-30
validateClasses("hover:huet-bg-20/50"); // Opacity modifiers aren't supported; suggests the matching solid amount, hover:huet-bg-10
validateClasses("bg-huet-blue"); // A background Huet can't track; suggests huet-bg-blue-20
```

```sh
npx huet check src/App.vue src/Card.svelte src/Page.tsx
```

The CLI checks literal tokens, including comments/strings, and exits nonzero for unknown classes. It is a lexical checker, not a framework parser. Pass explicit files or shell-expanded globs. `validateClasses()` also detects conflicting properties: one class per property for each variant chain, so `hover:huet-text-60 hover:huet-bg/text-80` conflict but `huet-text-60 hover:huet-text-100` don't. Dynamically constructed names and arbitrary ramp names are not supported yet.

These are errors, and each message says what to write instead:

- Amounts other than the 13 above, such as `huet-bg-25`. The message names the two closest amounts.
- Opacity modifiers, such as `huet-bg-20/50`. A see-through color no longer has the contrast Huet chose for it. The message names the solid amount that looks most like it, worked out with the solver (see [Opacity](#opacity)).
- Scrim opacities that aren't a multiple of 5, and variants on scrims, such as `huet-scrim/37` or `dark:huet-scrim/80` (see [Scrims](#scrims)).
- `bg-black/N`, which `huet/tailwind.css` leaves without a color. Use `huet-scrim/N`.
- Background variants that style another element or a pseudo-element, such as `*:huet-bg-10`, `[&>li]:huet-bg-10` or `before:huet-bg-10`. Put the class on that element instead.
- Variants on the first-pass classes (`huet-surface-*`, `huet-text`, `huet-muted`, `huet-border`, `huet-focus`, `huet-text-HUE`). Use an explicit amount (`hover:huet-bg-20`) or a [token utility](#tailwind-v4) (`hover:text-huet-muted`).

### Opacity

Huet classes don't take Tailwind's opacity modifiers, because a see-through color doesn't keep the contrast Huet chose for it. Write the solid amount that looks the same instead. `solidClass()` and `solidAmount()` work it out with the solver: they composite the translucent color over the page background as a browser would, then pick the amount closest to it in OKLab. They're for codemods that migrate translucent Tailwind colors, and the error messages use them too.

```ts
import { solidAmount, solidClass, themes } from "huet";
solidClass("hover:huet-bg-20/50"); // "hover:huet-bg-10"
solidClass("aria-invalid:huet-ring-red-60/[.2]"); // "aria-invalid:huet-ring-red-10"
solidAmount(100, 50); // 50: amount 100 at 50% opacity
solidAmount(20, 50, "blue", { theme: themes.Sunset, backgrounds: [0] }); // on a dark Sunset page only
```

By default, colors are matched in the Base theme on light and dark pages together (`backgrounds: [1, 0]`). Pass `theme` and `backgrounds` to match on yours. The result is about amount × opacity, since amounts are equal steps in L*, but not exactly: compositing in sRGB isn't linear in L*. A codemod maps each Tailwind color to a Huet class first, then keeps its opacity: `bg-muted/50` → `huet-bg-20/50` → `huet-bg-10`. The `white` ramp has one color per background, so its match is a neutral amount. `solidClass()` writes it without a ramp.

In development, `mountTheme()` checks every class in the tree before writing any colors. An invalid class at mount throws and leaves the tree unchanged. An invalid class added later is reported as an uncaught error, colors stay as they were, and the root gets a `data-huet-error` attribute with the messages until the class is fixed.

Production builds skip these checks. Class names are source code, so development and `huet check` catch the mistakes, and leaving the checks and their messages out makes `mountTheme` about a fifth smaller. In production, a class Huet can't read paints nothing. Huet reads `process.env.NODE_ENV`, which Vite, Next.js, webpack and other bundlers set to `"production"` in a production build. Without a bundler, define `process.env.NODE_ENV` before loading Huet. Run `huet check` in CI so nothing invalid reaches production.

## Tailwind v4

Use this CSS entry instead of importing `huet/styles.css` separately:

```css
@import "tailwindcss";
@import "huet/tailwind.css";
```

```html
<section class="huet-bg-20 rounded-lg p-6">
  <p class="huet-text-60 mb-4">Manage your profile.</p>
  <input class="huet-bg-10 huet-bg/border-60 border rounded px-3 py-2" />
  <button class="huet-bg-blue-20 rounded px-4 py-2">Save</button>
</section>
```

This bridge clears Tailwind's color namespace and keeps layout/spacing utilities. Huet's CSS lives in the `components` layer, and every explicit-amount class is also a Tailwind utility. To retain Tailwind's default colors, import `huet/styles.css` instead; you then can't use variants on Huet classes. Backgrounds must be managed by Huet for its relative calculations to track them. Tailwind background utilities that paint a Huet color (`bg-huet-blue`, `bg-(--huet-background)`, `bg-[var(--huet-muted)]`) are errors in `validateClasses()`, `huet check` and `mountTheme()`, because colors nested inside would be solved against the wrong background. Use `huet-bg-*` instead. Other color utilities may use the tokens, with opacity too: `text-huet-blue/50` works, but the translucent color no longer has the contrast Huet chose for it. Arbitrary CSS backgrounds are not tracked.

### Tailwind variants

Explicit-amount classes take any Tailwind variant, including stacked, custom and arbitrary ones:

```html
<a class="huet-text-60 hover:huet-text-100">Docs</a>
<button class="huet-bg-blue-20 hover:huet-bg-blue-30 aria-pressed:huet-bg-blue-50 huet-outline-blue-80 focus-visible:outline-2">
  Save
</button>
<div class="group huet-bg-10 hover:huet-bg-20">
  <p class="huet-text-60">Recomputed for the card's hover background</p>
  <span class="group-hover:huet-bg-blue-40 [&>svg]:huet-bg/text-80"><svg>…</svg></span>
</div>
```

- A background variant changes everything the background affects. When the card above is hovered, its text color, the tokens inside it (`text-huet-muted`, `border-huet-border`, …) and every Huet class nested inside it switch to the colors for the hover background. `mountTheme()` computes each color for each background state in advance, and CSS picks the active one, so hovering runs no JavaScript.
- A variant changes when and where a class applies, not what it is relative to. A class resolves against the background of the element it's written on: the parent's background, or the element's own with `bg/`. For a child or pseudo-element drawn over the element's own background, use the `bg/` form: `[&>svg]:huet-bg/text-80`, `placeholder:huet-bg/text-50`.
- Important works in either position: `huet-bg-20!` or `!huet-bg-20`.
- Each color is computed for every combination of background states above it. More than 256 combinations for one element is an error. Variant backgrounds nested several deep multiply quickly.
- Variants need `huet/tailwind.css`. Tailwind emits only the utilities a project uses. Without Tailwind, use classes without variants.

### Rings

Tailwind draws rings as box-shadows. `ring-2` sets the width and `huet-ring-*` sets the color (`--tw-ring-color`). Like a border, `huet-ring-*` is measured against the background around the element, and `huet-bg/ring-*` against the element's own background, for `ring-inset`.

```html
<button class="huet-bg-blue-20 focus-visible:ring-[3px] focus-visible:huet-ring-blue-60 aria-invalid:huet-ring-red-30">Save</button>
<button class="huet-bg-20 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:huet-ring-100">Cancel</button>
<input class="huet-bg-10 ring-1 ring-inset huet-bg/ring-30" />
```

`ring-offset-N` paints a gap between the element and its ring in `--tw-ring-offset-color`, which is white unless something sets it. A Huet ring class sets it to the background the ring is measured against, so the gap blends into the surface on every theme, and you don't need `ring-offset-background`. Without Tailwind, `huet-ring-*` sets the same variables and draws nothing. Draw the ring yourself: `box-shadow: 0 0 0 2px var(--tw-ring-color)`.

### Scrims

A scrim is the see-through overlay behind a dialog, sheet or drawer, such as shadcn's `bg-black/50`. `huet-scrim` paints the theme's darkest color at 50% opacity, and `huet-scrim/N` at N%, for N a multiple of 5 from 0 to 100. `mountTheme()` and `themeCss()` write that color as `--huet-scrim`.

```html
<div class="fixed inset-0 z-50 huet-scrim/50"></div>
<div role="dialog" class="huet-bg-0 fixed top-1/2 left-1/2 …">…</div>
```

A scrim isn't a surface: Huet doesn't track it as a background, so colors inside it are solved against the background under it. Put the dialog beside the scrim, not inside it, as shadcn does. A scrim conflicts with a Huet background on the same element. It's plain CSS in `huet/styles.css`, so it takes no Tailwind variants, and it follows the theme in dark mode on its own. A portaled scrim needs `--huet-scrim` too: render the portal inside the mounted root, or put `themeCss()` on `:root`. `huet/tailwind.css` removes Tailwind's palette, so `bg-black/50` paints nothing, and `validateClasses()` and `huet check` report it with the `huet-scrim` to use instead.

### tailwind-merge and cn()

shadcn components, and many others, merge classes with `cn()`: clsx, then [tailwind-merge](https://github.com/dcastil/tailwind-merge), which drops a class when a later one overrides it, so `cn("p-2", className)` lets `className="p-4"` win. tailwind-merge doesn't know Huet classes, so `cn("huet-bg-20", "huet-bg-blue-20")` keeps both, and `mountTheme()` reports them as conflicting. `huet/tailwind-merge` puts each property's Huet classes in one conflict group per variant, as `validateClasses()` does:

```ts
// lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "huet/tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

cn("huet-bg-20 hover:huet-bg-30", "huet-bg-blue-20"); // "hover:huet-bg-30 huet-bg-blue-20"
cn("huet-text-60", "huet-bg/text-80"); // "huet-bg/text-80": both color text
cn("huet-text-60", "text-huet-fg"); // "text-huet-fg": the last text color wins
cn("huet-ring-60 ring-2", "huet-ring-red-60"); // "ring-2 huet-ring-red-60"
```

Each Huet property also conflicts with Tailwind's utility for that color (`bg-*`, `text-*`, `border-*`, `outline-*`, `ring-*`, `fill-*`, `stroke-*` colors), so the last one wins. Widths and sizes such as `border-2`, `ring-2` and `text-sm` don't conflict, and a side's color such as `border-t-huet-border` refines a Huet border instead of replacing it. If you already extend tailwind-merge, add `withHuet`: `extendTailwindMerge(yourExtension, withHuet)`. tailwind-merge 3 is an optional peer dependency: install it to use this entry.

## Form controls

Native form controls ignore page colors in places: checkboxes, slider tracks, progress bars and date pickers keep the browser's light or dark look whatever your theme is. `huet/forms.css` gives them a minimal style drawn from the nearest Huet surface. Import it, then add `data-huet-forms` to any container:

```css
@import "huet/forms.css"; /* after tailwindcss and huet/tailwind.css, if you use them */
```

```html
<form data-huet-forms>
  <input type="text" placeholder="Name" />
  <input type="range" />
  <label><input type="checkbox" role="switch" /> Notifications</label>
  <button type="submit">Save</button>
</form>
```

It styles every part of each control, not just the outer box:

| Control | Parts |
| --- | --- |
| Text fields, textareas, selects | Border, placeholder, autofill colors, select chevron, multi-select highlight, and in Chromium the dropdown list (`appearance: base-select`) |
| Number, search, date and time inputs | Spin buttons, clear button, calendar and clock icons, datalist arrow, the highlighted part of a date |
| Checkboxes, radios, switches | Box, check, indeterminate dash, dot; `<input type="checkbox" role="switch">` (or Safari's `switch` attribute) gets a track and thumb |
| Range sliders | Track, filled part of the track, thumb, in Chromium, Safari and Firefox |
| Progress bars, meters | Track and value, an animated indeterminate state, and meters' good, fair and poor values in the theme's green, yellow and red |
| Color and file inputs, buttons, fieldsets | Swatch and frame, the file button, a filled submit button, the fieldset border |

Lines (borders and unfilled tracks) use the surface's border color, or the control's `huet-border-*` class. Fills (checks, thumbs, filled tracks, switches, the submit button) use the text color, so `huet-text-blue-100` on a control or its label makes it blue. Progress and meter tracks use a softer version of the line color. Disabled controls and their labels use the surface's `--huet-disabled` text and `--huet-disabled-border` line colors, which aim for Lc 40 and for half the border's Lc on light and dark surfaces alike, so a disabled slider's fill stays stronger than its track. Disabled fields keep that faded outline, and disabled buttons get a flat fill (`--huet-5`) instead of a border; invalid fields (`:user-invalid` or `aria-invalid="true"`) get the theme's red border. The rules are in the `base` cascade layer with zero-specificity selectors inside the scope, so Huet classes and Tailwind utilities on a control still win.

Popups the browser draws itself, such as the date picker, the color picker and datalist suggestions, follow the page's `color-scheme`, not the theme. Set `color-scheme: dark` on dark themes so they match.

The example demos' [Forms page](https://markmiro.github.io/huet/forms.html) shows every control with the styles on and off.

## Themes

A theme is plain JSON, so presets, saved themes, exported files and the [`huet-react`](https://www.npmjs.com/package/huet-react) configurator all use the same shape. Everything that takes a theme (`mountTheme`, `themeCss`, `mountImages`, `mountSvgs`, `mountVideos`, `mountIframes`, `recolorImage`) takes this one.

| Field | Default | |
| --- | --- | --- |
| `neutral` | required | The neutral ramp: two or more colors, darkest first |
| `colorModel` | `"oklab"` | How the neutral ramp blends between its colors. See [multi-hue ramps](#multi-hue-ramps) |
| `colors` | Huet's hues | Anchors for `red`, `yellow`, `green`, `blue` and `purple`. Missing hues use the defaults. Also `brand`, the product's own color, which falls back to blue. See [brand colors](#brand-colors) |
| `contrast` | `1` | From 0 to 2. Below 1, every color fades toward the page background, roles (`huet-text`, `huet-muted`, …) included, for dimmed or disabled UI, and so do the images and SVGs that `mountImages` and `mountSvgs` recolor (but not videos or iframes); 0 is the background alone. Above 1, explicit amounts such as `huet-text-60` reach full contrast sooner (at 2, at half the amount) |
| `signalLightness` | `{ onLight: 0.49, onDark: 0.49 }` | Where hue classes such as `huet-text-red-100` aim at full strength, as a position on each hue's dark → hue → light ramp, on light and on dark backgrounds. Role colors such as `huet-text-red` are chosen for readability instead |
| `hueRamp` | off | Experimental. When set, each hue keeps its own color as a fill, and its text and borders start from that fill, in place of `signalLightness`. `standOff` (Lc 0 to 45, default 0) is how far a full-strength fill such as `huet-bg-red-100` must stand off its background before it moves; at 0 it's the hue exactly as given. `textContrast` (Lc 30 to 90, default 60) is what hue text, borders and outlines read at. `withinNeutral` (default `false`) keeps hues between the neutral ramp's ends. `{}` turns it on with the defaults |
| `flare` | `0.022` | From 0 to 1: the light a screen adds to every color, as a fraction of white's luminance, which explicit amounts are spaced for. It hides small steps near black, so more flare makes `huet-bg-5` and the like step further on dark backgrounds. 0 spaces amounts in plain CIE L*. Role colors aren't affected |
| `images` | `{ strength: 1, tint: 1 }` | How `mountImages`, `mountSvgs`, `mountVideos`, `mountIframes` and `recolorImage` apply the theme. `strength` 0 keeps the originals; `tint` is how much a tinted neutral ramp also tints saturated colors |

Where the page background sits isn't part of a theme. Pass `background`, a position from 0 (the dark end of the neutral ramp) to 1 (the light end, the default), when you render one. A site's light/dark switch sets it, and every theme works on either end.

```ts
import { checkTheme, mountTheme, themes, type Theme } from "huet";

const theme: Theme = {
  neutral: ["#233b91", "#ffffff"],
  colors: { red: "#d14457" },
  contrast: 1,
};
const dark = matchMedia("(prefers-color-scheme: dark)").matches;
const colors = mountTheme(document.body, theme, { background: dark ? 0 : 1 });

// Dim everything toward the background, keeping each color's light/dark side
colors.update({ ...theme, contrast: 0.5 });

// Validate a saved theme before using it. Throws an error that says what's wrong.
const saved: unknown = JSON.parse(localStorage.getItem("theme") ?? "null");
checkTheme(saved);
colors.update(saved);
```

Every function that takes a theme checks it the same way, so a typo or a field from an older format fails loudly instead of being ignored. `themes` has Huet's presets by name: Base, Radioactive, Blueprint, Terminal, Paperback, Deep Dive, Royal Purple, Orange Boost, Faded Future, A Box of Macaroni, Sunset and Astro.

Read the mounted colors with `getComputedStyle()` when a chart needs them. Editing the variables directly doesn't rerun the solver; use `update()`.

### Brand colors

Set `colors.brand` and use the `brand` classes for the product's own color. A full-strength fill, `huet-bg-brand-100`, is the color exactly as given. Text and borders move only as far as they need to be readable. Themes without a brand use blue, so a component written with `brand` classes works in every theme.

A red, yellow or green brand can look like a signal: a red main button beside a red delete button. `withBrand` sets the brand and moves any of those three that's too close to it:

```ts
import { mountTheme, themes, withBrand } from "huet";

const theme = withBrand({ ...themes.Base, hueRamp: {} }, "#e5252a");
// theme.colors.red went from #d14457 to a deeper red; everything else stayed
mountTheme(document.body, theme);
```

"Too close" is less than 0.08 apart in OKLab, comparing full-strength fills. The closest two hues in any preset are about that far apart. A signal that moves also has to clear the brand as seen with protanopia and deuteranopia. It gets darker first, and turns its hue only when that isn't enough. Without `hueRamp`, Huet sets the lightness of fills itself, so only the hue can turn and red goes toward rose. The result is a plain theme you can check, change or save.

Text needs more than color. Every hue aims for the same contrast, so a red link and a red error look nearly the same on a dark page whatever the theme does. Underline links, and put an icon beside errors and warnings.

### Without JavaScript

`themeCss(theme, { background, selector })` returns a CSS rule with a theme's colors on one background, for pages that render on the server or at build time, or that should show the right colors before any script runs. It sets `color-scheme`, the role colors (`--huet-background`, `--huet-foreground`, `--huet-muted`, `--huet-border`, `--huet-disabled`, `--huet-disabled-border` and one per hue, which `huet/styles.css`, `huet/tailwind.css` and the Shiki theme read) and the neutral contrast steps `--huet-0`, `--huet-5`, … `--huet-100`. `mountTheme` writes the same variables on the root and on each nested surface, so `--huet-60` always means 60% contrast from the nearest background. In Tailwind, the steps are the `huet-0` … `huet-100` colors, such as `text-huet-60`.

```ts
const css =
  themeCss(themes.Sunset, { background: 1 }) +
  themeCss(themes.Sunset, { background: 0, selector: ".dark" });
```

Nested `huet-bg-*` surfaces still need `mountTheme`, which works out each one against its parent.

## Multi-hue ramps

By default, a neutral ramp is a straight line in OKLab. A theme like Sunset (navy to yellow) loses its in-between hues on that line, and its midtones turn muddy. `colorModel` sets how to blend between the ramp's colors, and hue-based models such as `hcl` travel around the hue wheel. Middle colors bend the ramp through them:

```ts
import { mountTheme, type Theme } from "huet";
import "huet/styles.css";

// Sunset: navy → purple → pink → orange → yellow
const sunset: Theme = { neutral: ["#242744", "#ffe173"], colorModel: "hcl" };

// Astro: near-black → mauve → peach → white
const astro: Theme = { neutral: ["#040816", "#ffb980", "#ffffff"], colorModel: "hcl" };

const colors = mountTheme(document.querySelector<HTMLElement>("#app")!, sunset, { background: 0 });
colors.update(astro); // switch themes later without rerendering
```

```html
<div id="app">
  <section class="huet-bg-30">
    <h2>Mauve panel</h2>
    <p class="huet-text-60">Secondary text is tinted along the same ramp.</p>
    <aside class="huet-bg-50">A warmer callout, relative to the panel</aside>
  </section>
</div>
```

You keep using the same classes. Only the theme changes. The ramp affects:

- the root `background` position
- every neutral class (no ramp name, or `gray`): `huet-bg-30`, `huet-text-60`, `huet-bg/border-40`, …
- the preset `foreground`, `muted`, and `border` tokens, plus `huet-surface-N` surfaces that start on the ramp

Inside a colored surface, neutral classes keep that surface's color: gray on a blue card is a deeper or paler blue, blending into the ramp's own color only near full strength. Semantic ramps (`red`, `blue`, …) keep their own hue.

| `colorModel` | Path between stops |
| --- | --- |
| `oklab` (default), `lab`, `lrgb`, `rgb` | Straight line. Hues blend through gray when they are far apart. |
| `hcl` / `lch`, `oklch`, `hsl`, `hsv`, `hsi` | Around the hue wheel, keeping colors saturated in the middle |

A two-color OKLab ramp is a plain mix of its ends. Sunset and Astro are also in `themes`. See [multi-hue ramps](https://github.com/markmiro/huet/blob/master/docs/color-models.md) for before/after screenshots. The [lab demo](https://markmiro.github.io/huet/lab.html) includes Sunset and Astro presets, a middle-stop control, and a color-model picker.

## Themed images

Huet recolors images into a theme. Each pixel is read as a position on Huet's default ramps (lightness along the neutral ramp, plus weights on the two nearest hue ramps) and written back at the same position in your theme. Grays follow your neutral ramp, and greens become your green. Inline SVGs, videos and iframes take on the theme the same way, as far as each allows.

### One call for all media

`recolorMedia` from `huet/media` recolors every kind at once. Call it again whenever the theme or the options change; the latest call wins, so there's no mount to keep or update to branch on:

```ts
import { mountTheme, themes, type Theme } from "huet";
import { recolorMedia } from "huet/media";

const colors = mountTheme(document.body, themes.Sunset);
recolorMedia(document.body, themes.Sunset); // <img>, <svg>, <video> and <iframe> marked data-huet-recolor

// Switch themes later. Images don't depend on the background.
const paper: Theme = { neutral: ["#302723", "#f1e4cd"] };
colors.update(paper);
recolorMedia(document.body, paper);
```

```html
<img data-huet-recolor src="/photo.jpg" alt="" />
<main data-huet-recolor>…every image, SVG, video and iframe inside…</main>
```

A theme that changes nothing for media, such as the default ramps (the `Base` preset) or `images: { strength: 0 }`, shows the originals, and the page stays watched for the next theme. `huet/media` itself is small, about 5 KB gzipped on top of Huet's core: it checks options and whether a theme changes anything. Each kind's recoloring code (mounts, lookup tables, WebGL) loads on its own, the first time a theme changes that kind and the page has one of its elements, from 1 KB gzipped for iframes to about 3 KB for videos or SVGs, plus about 5 KB they share. A page that starts on a theme that changes nothing downloads none of it, and a page without videos never downloads the video code. A kind still waiting watches the page for its first element, so a video added later still loads its code and is recolored.

| Option | Default | Effect |
| --- | --- | --- |
| `images`, `svgs`, `videos`, `iframes` | `true` | `false` turns that kind off and puts its originals back. An object turns it on with options of its own, which override the shared ones below |
| `hoverOriginal` | `true` | Show the original while the pointer is over an image, video or iframe, which is how a video's controls and an iframe's content are used. SVGs don't have it |
| `proxies` | None | `{ "/proxy/cdn": "https://cdn.example.com" }`: same-origin paths that serve hosts without CORS headers. Images and videos from those hosts are read through them |
| `readableUrl` | The URL itself | `(src) => string \| null`, for routing `proxies` can't express (see [Images](#images)). Pass one or the other |
| `invert`, `source` | `false`, black to white | As for each mount below |
| `lutSize`, `renderer` | `17`, `"gpu"` | As for images and videos below |

Each kind's options are the ones its mount takes, such as `images: { selector: ".post img" }`; `selector` defaults to `data-huet-recolor` on the element or a wrapper. Options are checked on every call, before anything on the page changes: an unknown name (`image: false`), an option a kind doesn't have (`svgs: { hoverOriginal: true }`), both `proxies` and `readableUrl`, or a root that overlaps another `recolorMedia` root throws. A kind whose options change starts over; the others carry on.

```ts
// A visitor's settings, one switch per kind.
const kinds = { images: true, svgs: true, videos: false, iframes: true };
recolorMedia(document.body, theme, { ...kinds, proxies: { "/proxy/s3": "https://my-bucket.s3.amazonaws.com" } });

const media = recolorMedia(document.body, theme);
await media.ready(); // code for the kinds on the page loaded, every image and video poster drawn
media.destroy(); // originals back; a later call starts over
```

Server-rendered pages paint media before any script runs. To hide them from the first paint, import `huet/media.css` and mark `<html>` in a `<head>` script when a theme will recolor them. The first `recolorMedia` call removes the mark once its mounts hide what they're still drawing:

```html
<link rel="stylesheet" href="huet/media.css" />
<script>
  if (localStorage.getItem("theme") !== "base") document.documentElement.setAttribute("data-huet-media-pending", "");
</script>
```

The rest of this section covers the mounts `recolorMedia` drives, from `huet/images`, for when you need one on its own.

### Images

```ts
import { mountImages } from "huet/images";

const images = mountImages(document.body, themes.Sunset, { hoverOriginal: true });
images.update(paper);
// On unmount: images.destroy() removes the canvases and shows the original images.
```

`mountImages` draws each matching image, recolored, into a `<canvas>` laid over its content box, like a video's (see [Videos](#videos)): inside its border and padding, with the same rounded corners, `object-fit`, `object-position`, `opacity` and `visibility`. The `<img>` stays in the page as it was, with its `src`, `srcset`, attributes and listeners, so galleries, lightboxes and screen readers still see the real image. It keeps its border, background and shadow too; only its own pixels move out of view (`object-position`). The canvas ignores the pointer and is hidden from assistive technology, so clicks, hovers and the image's `alt` belong to the `<img>`. Changes to the image's `class` carry over. Like a video's canvas, it follows the image's size and place, but not a `transform` on the image itself. `mountImages` picks up images that are added later or whose `src` changes, and it waits for `srcset` to choose a size first. A theme `contrast` below 1 fades the canvases toward what's behind them, through their alpha, so at 0 they're gone; `recolorImage` ignores it.

How strongly images take on the theme, and how much of its tint, are part of the theme: its `images` field (see [Themes](#themes)). Options:

| Option | Default | Effect |
| --- | --- | --- |
| `selector` | `img[data-huet-recolor], [data-huet-recolor] img` | Which images to recolor: marked images, and every image inside a marked element |
| `invert` | `false` | Flip lightness, for UI screenshots shown in an opposite-polarity theme |
| `source` | Black to white with Huet's hues | The theme the images are assumed to be in |
| `hoverOriginal` | `false` | Show the original while the pointer is over the image |
| `lutSize` | `17` | Size of the lookup table each theme is baked into |
| `renderer` | `"gpu"` | `"gpu"` renders with WebGL2 and falls back to the CPU without it; `"cpu"` always uses the CPU. `hasGpu()` tells you which one `"gpu"` gets |
| `readableUrl` | The URL itself | `(src) => string \| null`: where Huet can read an image's pixels, given its absolute URL. Return another URL, such as your own origin's proxy for a host without CORS headers, or `null` to keep the original. Another URL is fetched with `crossOrigin = "anonymous"`; the `<img>` keeps its `src` |

Images whose original hasn't been recolored yet are hidden (`visibility: hidden`, so layout doesn't shift) until the recolored copy is ready to paint, so the original never flashes. Theme updates redraw the canvases in place, at most once per frame, so a dragged slider doesn't queue work. Images more than a screen away from the viewport are redrawn when they scroll near it; `await images.ready()` draws them right away. Once an image is handled, it gets `data-huet-recolored`: empty when its recolored copy shows, and `"original"` when the original does, because it couldn't be read or the theme changes nothing. Such a theme (see `changesNothing(theme)`) draws no canvases; the mount keeps watching, and when an update brings a theme that changes something, each original keeps showing until its copy is ready. To hide images from the first paint while mounted, use `huet/media.css` (see [One call for all media](#one-call-for-all-media)) or add:

```css
img[data-huet-recolor]:not([data-huet-recolored]) { visibility: hidden; }
```

Rendering runs on the GPU (WebGL2) and falls back to the CPU. The browser must be able to read the pixels, so cross-origin images need CORS headers and a `crossorigin` attribute, or a `readableUrl` that routes them through your own origin. Images it can't read are shown as they are, without a canvas. `<picture>` sources are not recolored.

```ts
// Read images from a CDN without CORS headers through the site's /proxy/cdn rewrite.
const cdn = "https://cdn.example.com";
mountImages(document.body, sunset, {
  readableUrl: (src) => (src.startsWith(cdn + "/") ? "/proxy/cdn" + src.slice(cdn.length) : src),
});
```

#### CSS filters

A CSS `filter` paints after Huet, so `grayscale(1)` on an image, or on its wrapper, would turn the theme's tinted ramp back into plain gray. Both `mountImages` and `mountSvgs` therefore run the filter's color functions (`grayscale()`, `sepia()`, `saturate()`, `hue-rotate()`, `invert()`, `brightness()`, and `contrast()`) on each color before recoloring, then lift them from the element while it's recolored. An image's own filter paints over the `<img>`, not the canvas laid over it, so there's nothing to lift: the canvas just takes the filter's other functions. A grayscale logo lands on the theme's neutral ramp, and with strength 0 it looks as it did with the filter. `blur()`, `drop-shadow()`, `opacity()`, and `url()` filters stay where they are.

That covers filters on the image or SVG itself, and on ancestors whose only content is recolored images or SVGs, like an avatar's frame. A color filter on an ancestor that also shows other content, such as a card with a caption, can't be lifted without changing that content too, so Huet raises an error (through `reportError`, once per image) and recolors the image under it anyway. Move the filter onto the image, or onto a wrapper around only it. Filters are read whenever an image is drawn or an SVG is mapped, which includes every theme update.

### Inline SVGs

`mountSvgs` recolors inline SVGs with the same mapping, and keeps them as vectors:

```ts
import { mountSvgs } from "huet/images";

const svgs = mountSvgs(document.body, sunset); // recolors <svg data-huet-recolor>
svgs.update(paper);
```

Solid fills, strokes, and gradient stops are mapped, including the black that SVG paints by default. Their alpha is kept, as are `none`, paint servers (`url(#gradient)`), and `opacity`, `fill-opacity`, and `stop-opacity`. Paints that use `currentColor` or a CSS variable, whether declared on the element or inherited, are left alone, since the page's CSS already themes them. Mapped colors are written where the original came from: as presentation attributes (`fill="…"`) for attribute and default paints, so the page's CSS rules, `:hover` included, still outrank them, and as inline styles for paints set in CSS. They go on the SVG, on elements that declare their own paint, and on gradient stops; children that inherit a paint follow their parent. Each update maps the original paints, so switching themes never compounds. A theme that changes nothing for SVGs, at `svgs.strength` 0 or with the source's own ramps, leaves their paints alone. SVGs added later, or whose paints change, are recolored at the next frame, and removed or opted-out SVGs get their own styles back, as does every SVG on `destroy()`. `await svgs.ready()` applies pending changes right away. A theme `contrast` below 1 fades each recolored SVG as a whole, by scaling its `opacity`, so at 0 it's gone; an SVG inside another recolored one fades with it. Options are `selector` (default `svg[data-huet-recolor], [data-huet-recolor] svg`), `invert`, and `source`, as for images. Strength and tint come from the theme's `svgs`.

When the markup can't carry the attribute, as with SVGs from a CMS or `dangerouslySetInnerHTML`, mark a wrapper instead: `<div data-huet-recolor>` recolors every SVG inside it. Raster `<image>` elements inside a recolored SVG are recolored like images, with the theme's `svgs` settings: each one's `href` points to a recolored copy while it's mounted, and it stays hidden until the first copy is ready. On later updates it keeps the last copy until the new one is ready, so it doesn't flash. Rasters that can't be read (cross-origin without CORS) keep their colors, and Huet raises an error for each. See [CSS filters](#css-filters) for SVGs shown under a `filter`.

To find CSS-driven paints, `mountSvgs` reads the page's stylesheets, matching rules in document order with `!important` ones first; it doesn't compare specificity or cascade layers, and it can't read cross-origin stylesheets, whose paints count as solid colors. A change to an ancestor's `class` rescans the SVGs, but changes to ancestors' inline styles or to stylesheets are picked up at the next update.

### Videos

`mountVideos` recolors videos frame by frame, with the same mapping and lookup tables as images:

```ts
import { mountVideos } from "huet/images";

const videos = mountVideos(document.body, sunset, { hoverOriginal: true }); // recolors <video data-huet-recolor>
videos.update(paper);
```

A video has to keep playing, so instead of replacing it, `mountVideos` lays a `<canvas>` over its content box, inside its border and padding, with the same rounded corners, `object-fit` and `object-position`. The canvas ignores the pointer, so clicks and native controls still reach the video, and it keeps its sound. Each new frame (`requestVideoFrameCallback`) goes through the theme's lookup table on the GPU, at the size the video is shown at, never larger than the source. For a 640×360 video in Chrome on an M1 Pro, that's about 0.6 ms of main-thread time per frame, most of it the browser handing the frame to WebGL, with no dropped frames. Only videos within half a screen of the viewport draw. With `hoverOriginal`, nothing is drawn while the pointer is over a video, which shows the original and its controls. Otherwise the canvas covers the native controls, so a video with `controls` should use `hoverOriginal`, or its own controls. Paused videos are redrawn when they seek or the theme changes. The poster is recolored too, until the video plays or seeks, and the video is hidden until its recolored poster is ready, so the original doesn't flash.

The canvas is absolutely positioned, so it follows the video when the video or its positioned ancestor resizes, but not after a layout shift that resizes neither. A `transform` on the video itself isn't copied. A theme `contrast` below 1 doesn't fade videos, since the original is under the canvas.

Videos need WebGL2; without it they keep their colors, as do videos that fail to load. Like images, their pixels are only readable from another origin with CORS headers and a `crossorigin` attribute. For a video it can't read, Huet keeps the original and raises an error (through `reportError`) saying how to fix it. `readableUrl` works as for images, except that the video itself switches to the readable URL, at the same time and play state, and keeps it after `destroy()`, since switching back would load the video again. If that URL fails to load, the video goes back to its original source, unrecolored, and Huet raises an error. Once a video is handled it gets `data-huet-recolored`, set to `"original"` if it isn't recolored, as with a theme that changes nothing, which draws no canvases. Options are `selector` (default `video[data-huet-recolor], [data-huet-recolor] video`), `hoverOriginal`, `readableUrl`, `invert`, `source` and `lutSize`. `await videos.ready()` waits for posters and draws every video that has a frame or poster to show; it doesn't wait for a video's first frame to load.

### Iframes

A page can't read another site's iframe, so iframes can't go through the lookup table. Browsers won't run an SVG `url()` filter over one either: Chromium paints a cross-origin iframe unfiltered. `mountIframes` approximates the theme with two blend layers over the iframe instead, a `multiply` layer and then a `screen` layer, which together map each channel along a straight line:

```ts
import { mountIframes } from "huet/images";

const iframes = mountIframes(document.body, sunset, { hoverOriginal: true }); // <iframe data-huet-recolor>
iframes.update(paper);
```

Black and white land exactly where the theme puts them, so an embed's background, text and borders take on the theme's neutral ramp. Midtones are off by however much the theme's mapping curves, and saturated colors shift per channel instead of moving to the theme's hues: a red button stays red. A channel that the theme makes darker at white than at black can't be drawn this way, so it stays at its black value. The layers ignore the pointer, so the iframe stays usable; `hoverOriginal` hides them while the pointer is over it. They're placed like a video's canvas (see [Videos](#videos)), and they blend with whatever shows through the iframe, so an iframe with a transparent background also shifts the page behind it. A theme `contrast` below 1 doesn't fade iframes. A theme that changes nothing lays no layers, and marks each iframe `data-huet-recolored="original"`. Options are `selector` (default `iframe[data-huet-recolor], [data-huet-recolor] iframe`), `hoverOriginal` and `source`.

`blendLayers(theme)` returns the two colors, `{ multiply, screen }`, without touching the page. It's a pure function, so you can also call it at build time and paint the layers with CSS, which applies them before any script runs:

```ts
const { multiply, screen } = blendLayers(sunset);
const css = `.embed::before { background: ${multiply}; mix-blend-mode: multiply }
.embed::after { background: ${screen}; mix-blend-mode: screen }`;
```

### Lower-level functions

For canvases, video frames, or your own pipeline, use the lower-level functions:

- `recolorImage(source, theme, options?, canvas?)` draws a decoded image, a canvas, or a video's current frame into a recolored canvas.
- `recolorer(theme, options?)` returns the per-pixel `(r, g, b) => [r, g, b]` mapping.
- `buildLut` / `applyLut` bake that mapping into a 3D lookup table and apply it to `ImageData`.
- `toCube` exports the table as a `.cube` file for ffmpeg, Resolve, or Photoshop.
- `coordinatesOf` / `rampColor` read a pixel's ramp coordinates, or the color at a coordinate.

The [image recolor demo](https://markmiro.github.io/huet/recolor.html) compares renderers and themes. The example demos' [Images page](https://markmiro.github.io/huet/images.html) recolors a photo and screenshot gallery, a video and an iframe into whichever theme you pick in the theme configurator.

## Code blocks

`huetShikiTheme()` is a [Shiki](https://shiki.style) theme whose token colors are Huet variables instead of hex values, e.g. `var(--huet-code-keyword, var(--huet-red))`. Highlight once, at build time or on the server, and the mounted theme colors every block. `update()` re-themes them without re-highlighting. `huetShikiTransformer()` puts a Huet background class on each `<pre>` (`huet-bg-5` by default), so tokens are solved for readable contrast against the block itself. Use `huet-bg-0` to `huet-bg-20` for a block on the page's side of the ramp, or `huet-bg-80` to `huet-bg-100` for the opposite side, such as dark code on a light page.

```js
// astro.config.mjs: Markdown and MDX code blocks
import { huetShikiTheme, huetShikiTransformer } from "huet";

export default defineConfig({
  markdown: {
    shikiConfig: { theme: huetShikiTheme(), transformers: [huetShikiTransformer({ surface: "huet-bg-90" })] },
  },
});
```

Rows marked with Shiki's `// [!code ++]` and `// [!code --]` notation (from `@shikijs/transformers`) get green and red Huet backgrounds nested in the block, and their tokens are solved against the row. `// [!code highlight]` rows are left for a CSS highlighter tint; see the docs. Astro's `<Code>` component takes the same `theme` and `transformers` props. Shiki isn't a dependency of `huet`; the theme is a plain object. See [code blocks](https://github.com/markmiro/huet/blob/master/docs/code-blocks.md) for the token roles and overrides, and the example demos' [Code page](https://markmiro.github.io/huet/code.html).

React, Vue, Svelte, and Astro lifecycle examples are in [framework integration](https://github.com/markmiro/huet/blob/master/docs/frameworks.md). Portals and shadow roots require independent mounts. The DOM adapter runs only in a browser; SSR can write the page's colors with `themeCss` before mounting.

## Compatibility and limits

The first-pass `huet-surface-*`, `huet-muted`, `huet-focus`, and amount-free text/border classes remain supported so existing examples keep working. They use preset roles. They are not equivalent to the new explicit-amount classes. Prefer the new syntax for new projects; do not mix old and new classes for the same property. The [lab demo](https://markmiro.github.io/huet/lab.html) demonstrates those presets.

Preset roles aim for APCA lightness contrast (Lc) 90 (foreground), 60 (muted) and 30 (border). On a background that can't reach Lc 90, such as anywhere on a narrow ramp, they keep those proportions of the contrast that's available instead, so the three stay distinct. Muted and border step from the surface toward the text's endpoint along the neutral ramp's shape, so on a colored surface they start in its hue and pass through the ramp's hues. Explicit neutral classes such as `huet-text-60` stay on the base ramp there. Lc values are design targets, not an accessibility conformance claim: APCA is still a draft.

Relative contrast preserves the intended ramp and hue; it does not promise a fixed contrast at every strength/background. Explicitly low strengths and narrow endpoint ranges stay low contrast. The algorithm supports opaque backgrounds only; gradients, images, alpha compositing, arbitrary CSS backgrounds, and independent CSS color overrides are not tracked. Theme changes still require browser style/paint work.

See [Color Contrast findings](https://github.com/markmiro/huet/blob/master/docs/color-contrast.md) for algorithm decisions.

## License

MIT
