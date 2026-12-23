<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/huet-logo-dark.svg" />
    <img src="docs/logo/huet-logo.svg" alt="Huet logo" width="96" height="96" />
  </picture>
</p>

# Huet

Relative UI colors and themed images from one theme. Choose a theme, then give each element a ramp and a contrast amount in its class name, such as `huet-bg-blue-20`. Huet works out the actual colors from the element's parent background, and recolors images to match.

[Demo](https://markmiro.github.io/huet/) · [shadcn site themed with Huet](https://shadcn-huet.vercel.app)

| Package | What it is |
| --- | --- |
| [`huet`](packages/huet) | The theming library, for any framework: one JSON `Theme` format, preset `themes`, `mountTheme`, `themeCss`, Huet classes, Tailwind v4 bridge, themed images, SVGs, videos and iframes (`huet/media`, `huet/images`) and form controls (`huet/forms.css`) |
| [`huet-react`](packages/huet-react) | `<ThemeConfigurator>`, a floating React panel for picking and editing themes |
| [`huet-emoji`](packages/huet-emoji) | `mountFonts`, which themes color emoji and other color fonts as live text. You bring the font. |

## Quick start

```sh
pnpm add huet               # theming, any framework
pnpm add huet-react         # optional: the React theme configurator
pnpm add huet-emoji         # optional: themed emoji
```

Until they are on npm, every push to `master` builds the packages and commits them to the [`dist`](https://github.com/markmiro/huet/tree/dist), [`dist-react`](https://github.com/markmiro/huet/tree/dist-react) and [`dist-emoji`](https://github.com/markmiro/huet/tree/dist-emoji) branches, so you can install them from GitHub without building anything:

```sh
pnpm add github:markmiro/huet#dist
pnpm add github:markmiro/huet#dist-react    # optional
pnpm add github:markmiro/huet#dist-emoji    # optional
# or: npm install …, bun add …
```

Your lockfile pins the exact commit; each commit message names the `master` commit it was built from. Run `pnpm update huet huet-react huet-emoji` (or your package manager's equivalent) to pick up newer builds.

```ts
import { mountTheme, themes, type Theme } from "huet";
import { recolorMedia } from "huet/media";
import "huet/styles.css";

const theme: Theme = { neutral: ["#233b91", "#ffffff"] };
const root = document.querySelector<HTMLElement>("#app")!;
const colors = mountTheme(root, theme);
recolorMedia(root, theme); // recolors <img>, <svg>, <video> and <iframe> marked data-huet-recolor

// Later: dark mode, then another theme, without rerendering
colors.update(theme, { background: 0 });
colors.update(themes.Paperback);
recolorMedia(root, themes.Paperback);
```

```html
<div id="app">
  <section class="huet-bg-20">
    <p class="huet-text-60">Manage your profile.</p>
    <button class="huet-bg-blue-20">Save changes</button>
    <img data-huet-recolor src="/photo.jpg" alt="" />
  </section>
</div>
```

```tsx
import { ThemeConfigurator } from "huet-react";

<ThemeConfigurator value={theme} onChange={setTheme} />;
```

The [`huet` README](packages/huet/README.md) covers class syntax, Tailwind, multi-hue ramps and themed media. The [`huet-react` README](packages/huet-react/README.md) covers the configurator's props and wiring it to your page. The [`huet-emoji` README](packages/huet-emoji/README.md) covers themed emoji and other color fonts. Lifecycle examples for React, Vue, Svelte and Astro are in [framework integration](docs/frameworks.md).

## Repository layout

| Path | Contents |
| --- | --- |
| `packages/huet` | The `huet` package |
| `packages/huet-react` | The `huet-react` package |
| `packages/huet-emoji` | The `huet-emoji` package |
| `src/demo` | The demo site, built with Astro, Tailwind and Huet classes. It imports the packages like an app would. Its home page is a showcase of shadcn components on Huet themes (`src/demo/shadcn`). |
| `tests` | Browser tests (Playwright) against the demo site |
| `docs` | Design notes and screenshots |
| `vendor/shadcn-ui`, `scripts/shadcn-huet` | The shadcn site themed with Huet: setup, dev and deploy instructions in [its README](scripts/shadcn-huet/README.md) |

In the workspace, each package's `exports` point at its TypeScript source, so the demo and tests run without a build. `publishConfig` swaps in the built `dist/` files when a package is packed or published.

## Development and checks

```sh
pnpm install
pnpm dev                     # demo site
pnpm typecheck
pnpm test                    # unit tests for the packages
pnpm exec playwright install chromium
pnpm test:browser
pnpm build:packages          # builds packages/*/dist
pnpm build                   # builds the demo site into dist-demo
```

## Publishing

The packages are versioned together. Use pnpm, which applies `publishConfig` and replaces `workspace:^` with the real version.

```sh
pnpm login
# Bump "version" in each packages/*/package.json
pnpm -r publish --dry-run    # builds each package and lists its files
pnpm -r publish              # pnpm asks for your 2FA code
```

## License

MIT
