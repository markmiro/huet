# Contrast levels

> **Partly implemented.** Step 1 below, extending the ramp, works today. Steps 2 and 3 are still a proposal, and the pictures show all three. [Overview](README.md)

`contrast` is one number on the theme: 1 is your design as written, values below 1 fade it, and values above 1 strengthen it.

```ts
createTheme({ dark: "#1b2233", background: 1, contrast: 2 });
```

| `contrast: 0.9` (less) | `contrast: 1` | `contrast: 2` (more) |
| --- | --- | --- |
| ![Less contrast](images/mode-less.png) | ![Normal](images/mode-normal.png) | ![More contrast](images/mode-more.png) |

| Dark theme, `contrast: 1` | Dark theme, `contrast: 2` |
| --- | --- |
| ![Dark, normal](images/mode-normal-dark.png) | ![Dark, more contrast](images/mode-more-dark.png) |

## Above 1

Raising `contrast` above 1 does three things, all in proportion:

1. **Extends the ramp** (implemented). Both ends of the neutral ramp grow toward black and white, and reach them at 2. See [How the ramp extends](#how-the-ramp-extends).
2. **Fades region fills.** Fills whose only job is marking off an area, such as panels, cards and zebra rows, fade toward their parent. At 2 they're at half their amount. State, control and data fills don't fade. See [Roles](roles.md).
3. **Requires every boundary to be visible.** Each boundary between two fills must reach Lc `30 × (contrast − 1)` by APCA, which is the border role's Lc 30 at 2. Where a fill doesn't reach that, Huet draws a **1px** line whose color is solved against both sides. Lines never get thicker. Only their color changes.

## How the ramp extends

The theme's colors stay on the ramp, between the new ends. Everything below grows evenly from `contrast` 1 to 2, and nothing changes at 1.

- **Text** (`huet-text`, `huet-text-100`) goes all the way to black or white.
- **Both ends grow**, not only the one page text uses. Orange Boost's dark button on its light page only reaches Lc 53 when the dark end alone goes to black. With both ends it's over 100.
- **The page background stays put unless it can't work.** On a mid-tone, neither black nor white reads well: on Orange Boost's `#ff7c49` both stop at about Lc 55. The page then slides along the ramp, away from its text, until text reaches Lc 90. That leaves about Lc 75 for text on a `huet-bg-10` card.
- **Fills keep their amounts.** Doubling them, as `contrast: 2` used to, darkened cards under their text: Base went from Lc 89 to 73 on `huet-bg-10`.
- **Quieter text and lines get stronger without running together.** An amount `a` becomes `1 − (1 − a)^contrast`, so 60 becomes 84 at contrast 2, and stays below 80's 96. None is fainter than Lc 30, or a third of what the surface allows.
- **Roles aim one level higher**: muted 60 → 75, border 30 → 45, disabled 40 → 50, disabled lines 15 → 22.5.
- **Hue text** aims for Lc 75 on light surfaces and 60 on dark ones. At Lc 75 on a dark surface, red loses about half its chroma and reads as white. Hue fills keep their color, and their text gets the new ends.

APCA Lc on the page:

| Theme | `huet-text-100` | `huet-text-60` | Page |
| --- | --- | --- | --- |
| Default (`#1b2233`–`#ffffff`), light | 103 → 106 | 74 → 102 | Unchanged |
| Soft paper (`#4a4f5c`–`#f4f1ea`), light | 80 → 98 | 53 → 94 | Unchanged |
| Sunset, dark | 86 → 104 | 39 → 80 | Unchanged |
| Orange Boost, dark | 39 → 94 | 21 → 74 | Unchanged |
| Orange Boost, light | 39 → 90 | 25 → 86 | `#ff7c49` → `#ffddce` |

## Below 1

Below 1 is today's `contrast` option, unchanged. It fades every color toward its background. APCA Lc on the default theme's light background:

| `contrast` | 1 | 0.95 | 0.9 | 0.8 | 0.6 |
| --- | --- | --- | --- | --- | --- |
| Body text | 102.8 | 91.0 | 81.8 | 67.3 | 45.2 |
| Muted text | 68.6 | 63.5 | 58.6 | 50.0 | 34.5 |

Use **0.9** for `prefers-contrast: less`. Anything lower takes body text under Lc 75, APCA's minimum for body text.

## Choosing the value

Huet doesn't read the system preference itself. Map it in the place where you already create the theme (see [Quick start](README.md#quick-start)).

| System preference | `contrast` |
| --- | --- |
| none | 1 |
| `prefers-contrast: less` | 0.9 |
| `prefers-contrast: more` | 2 |
| `forced-colors: active` | Any value. The OS palette replaces the colors |

You can also expose `contrast` as an in-app slider, the same way apps expose zoom.
