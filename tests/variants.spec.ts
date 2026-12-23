import { test, expect, type Page } from "@playwright/test";
import { compile } from "@tailwindcss/node";
import { fileURLToPath } from "node:url";

// Real Tailwind v4 output for the classes below, from huet/tailwind.css.
const html = `<div id="root" style="padding: 8px">
  <div id="card" class="group huet-bg-10 hover:huet-bg-20 p-4">
    <p id="nested" class="huet-text-80">Nested amount</p>
    <p id="token" class="text-huet-blue">Token</p>
    <div id="inner" class="group-hover:huet-bg-blue-40 p-2">
      <p id="own" class="huet-bg-5 huet-bg/text-70">Two levels down</p>
    </div>
  </div>
  <button id="button" class="huet-outline-blue-80 focus-visible:outline-2 focus-visible:huet-outline-red-90">Focus</button>
  <a id="link" href="#" class="huet-text-60 hover:huet-text-100">Link</a>
  <div id="responsive" class="huet-bg-10 md:huet-bg-50 md:hover:huet-bg-70 p-4">Responsive</div>
  <div id="aria" aria-pressed="false" class="huet-bg-10 aria-pressed:huet-bg-60 p-4">Pressed</div>
  <div id="arbitrary" class="huet-bg-20 [&>svg]:huet-bg/text-red-90 p-4"><svg id="icon" width="10" height="10"></svg></div>
</div>`;

async function setup(page: Page, markup = html) {
  const compiler = await compile('@import "tailwindcss"; @import "./tailwind.css";', {
    base: fileURLToPath(new URL("../packages/huet/src/core/", import.meta.url)),
    onDependency: () => {},
  });
  const css = compiler.build([...new Set(markup.match(/class="([^"]*)"/g)!.flatMap((x) => x.slice(7, -1).split(/\s+/)))]);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/lab.html");
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body>${markup}</body></html>`);
  await page.evaluate(async () => {
    const { mountTheme } = await import("/packages/huet/src/core/index.ts" as string);
    (window as { mount?: unknown }).mount = mountTheme(document.getElementById("root")!, { neutral: ["#000000", "#ffffff"] });
  });
  return errors;
}

/** Computed colors next to what the solver gives for the same chain of backgrounds. */
function measure(page: Page, options = {}) {
  return page.evaluate(async (options) => {
    const { resolveTheme } = await import("/packages/huet/src/internal.ts" as string);
    // `options` describes a theme the old way: dark, light, background, contrast
    const { dark = "#000000", light = "#ffffff", background = 1, contrast } = options as Record<string, never>;
    const theme = resolveTheme({ neutral: [dark, light], ...(contrast === undefined ? {} : { contrast }) }, { background });
    const hex = (value: string) => {
      const srgb = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)/.exec(value);
      const channels = srgb ? srgb.slice(1).map((x) => Number(x) * 255) : value.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      return "#" + channels.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    };
    const style = (id: string) => getComputedStyle(document.getElementById(id)!);
    const matches = (id: string, selector: string) => document.getElementById(id)!.matches(selector);
    const md = matchMedia("(width >= 48rem)").matches;
    const { root, step } = theme;
    const card = step(root, matches("card", ":hover") ? 20 : 10);
    const inner = matches("card", ":hover") ? step(card, 40, "blue") : card;
    const own = step(inner, 5);
    const responsive = step(root, !md ? 10 : matches("responsive", ":hover") ? 70 : 50);
    const pressed = document.getElementById("aria")!.getAttribute("aria-pressed") === "true";
    const arbitrary = step(root, 20);
    const pairs: Record<string, [string, string]> = {
      "card background": [hex(style("card").backgroundColor), card.hex],
      "card text": [hex(style("card").color), step(card, 100).hex],
      "nested amount": [hex(style("nested").color), step(card, 80).hex],
      "inner background": [hex(style("inner").backgroundColor), matches("card", ":hover") ? inner.hex : card.hex],
      "inner token": [hex(style("token").color), theme.tokensOn(card, root).blue],
      "two levels down background": [hex(style("own").backgroundColor), own.hex],
      "two levels down own text": [hex(style("own").color), step(own, 70).hex],
      "outline color": [hex(style("button").outlineColor), step(root, matches("button", ":focus-visible") ? 90 : 80,
        matches("button", ":focus-visible") ? "red" : "blue").hex],
      "outline": [style("button").outlineStyle + " " + style("button").outlineWidth,
        matches("button", ":focus-visible") ? "solid 2px" : "none 3px"],
      "link": [hex(style("link").color), step(root, matches("link", ":hover") ? 100 : 60).hex],
      "responsive": [hex(style("responsive").backgroundColor), responsive.hex],
      "aria": [hex(style("aria").backgroundColor), step(root, pressed ? 60 : 10).hex],
      "arbitrary": [hex(style("icon").color), step(arbitrary, 90, "red").hex],
    };
    return pairs;
  }, options);
}

async function check(page: Page, label: string, options = {}) {
  for (const [name, [actual, expected]] of Object.entries(await measure(page, options)))
    expect(actual, `${label}: ${name}`).toBe(expected);
}

test("Tailwind variants on Huet classes, including colors nested under a changed background", async ({ page }) => {
  const errors = await setup(page);
  await page.mouse.move(1270, 1090);
  await check(page, "rest");
  const rest = await measure(page);
  /** Each step must change exactly these colors, so a variant that never applies fails. */
  const expectChanged = async (label: string, names: string[]) => {
    const now = await measure(page);
    const changed = Object.keys(now).filter((name) => now[name][0] !== rest[name][0]);
    expect(changed.sort(), label).toEqual(names.sort());
  };
  await page.hover("#nested");
  await check(page, "hover and group-hover");
  // Full-contrast card text is the same color on both card backgrounds.
  await expectChanged("hover and group-hover", ["card background", "nested amount", "inner background",
    "inner token", "two levels down background", "two levels down own text"]);
  await page.hover("#link");
  await check(page, "hover text");
  await expectChanged("hover text", ["link"]);
  await page.mouse.move(1270, 1090);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("button");
  await check(page, "focus-visible");
  await expectChanged("focus-visible", ["outline color", "outline"]);
  await page.evaluate(() => document.getElementById("aria")!.setAttribute("aria-pressed", "true"));
  await check(page, "aria");
  await expectChanged("aria", ["outline color", "outline", "aria"]);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await check(page, "md");
  await page.hover("#responsive");
  await check(page, "md:hover");
  await expectChanged("md:hover", ["aria", "responsive"]);
  await page.setViewportSize({ width: 600, height: 1100 });
  await page.hover("#responsive");
  await check(page, "below md");
  // The resting measurement was at md width: huet-bg-50, not huet-bg-10.
  await expectChanged("below md", ["aria", "responsive"]);
  expect(errors).toEqual([]);
});

test("colors follow theme updates while a variant is active", async ({ page }) => {
  await setup(page);
  await page.hover("#nested");
  for (const options of [{ background: 0 }, { contrast: 0.4 }, { dark: "#233b91", background: 0.3 }]) {
    await page.evaluate(async (options) => {
      const { dark = "#000000", light = "#ffffff", background = 1, contrast } = options as Record<string, never>;
      (window as unknown as { mount: { update(theme: unknown, options: unknown): void } }).mount.update(
        { neutral: [dark, light], ...(contrast === undefined ? {} : { contrast }) },
        { background },
      );
    }, options);
    await check(page, JSON.stringify(options), options);
  }
});

// Rings are Tailwind box-shadows: Huet sets the color, ring-N the width.
const ringHtml = `<div id="root" style="padding: 8px">
  <div id="card" class="huet-bg-20 p-4">
    <button id="ring" class="huet-bg-blue-30 ring-2 ring-offset-2 huet-ring-60 focus-visible:huet-ring-red-80">Ring</button>
    <div id="inset" class="huet-bg-10 ring-2 ring-inset huet-bg/ring-50 p-2">Inset</div>
    <span id="icon" class="huet-bg-blue-30 [&_svg]:huet-bg/fill-80 [&_svg]:huet-bg/stroke-40"><svg width="10" height="10"><path id="path" d="M0 0h10v10z"/></svg></span>
  </div>
  <div id="scrim" class="huet-scrim/50 h-4"></div>
</div>`;

function measureRings(page: Page, background: number) {
  return page.evaluate(async (background) => {
    const { resolveTheme } = await import("/packages/huet/src/internal.ts" as string);
    const theme = resolveTheme({ neutral: ["#000000", "#ffffff"] }, { background });
    const channels = (value: string) => {
      const srgb = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?/.exec(value);
      return srgb ? [...srgb.slice(1, 4).map((x) => Number(x) * 255), Number(srgb[4] ?? 1)]
        : [...value.match(/[\d.]+/g)!.slice(0, 3).map(Number), Number(value.match(/[\d.]+/g)![3] ?? 1)];
    };
    const hex = (value: string) => "#" + channels(value).slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
    const style = (id: string) => getComputedStyle(document.getElementById(id)!);
    /** Each painted box-shadow's color, by its spread. */
    const shadows = (id: string) => Object.fromEntries(
      [...style(id).boxShadow.matchAll(/((?:rgba?|color)\([^)]*\)) (?:inset )?0px 0px 0px (\d+)px/g)]
        .filter((x) => channels(x[1])[3] > 0).map((x) => [x[2], hex(x[1])]));
    const focused = document.getElementById("ring")!.matches(":focus-visible");
    const card = theme.step(theme.root, 20), button = theme.step(card, 30, "blue");
    const inset = theme.step(card, 10), icon = theme.step(card, 30, "blue");
    const scrim = channels(style("scrim").backgroundColor);
    return {
      // ring-offset-2 paints a 2px gap, then ring-2 draws out to 4px.
      "ring offset gap": [shadows("ring")["2"], card.hex],
      "ring": [shadows("ring")["4"], theme.step(card, focused ? 80 : 60, focused ? "red" : undefined).hex],
      "button background": [hex(style("ring").backgroundColor), button.hex],
      "inset ring": [shadows("inset")["2"], theme.step(inset, 50).hex],
      "svg fill": [hex(style("path").fill), theme.step(icon, 80).hex],
      "svg stroke": [hex(style("path").stroke), theme.step(icon, 40).hex],
      "scrim": [hex(style("scrim").backgroundColor) + " " + scrim[3], theme.dark + " 0.5"],
    } as Record<string, [string, string]>;
  }, background);
}

test("rings with offset gaps, SVG fills and strokes, and scrims, on light and dark pages", async ({ page }) => {
  const errors = await setup(page, ringHtml);
  for (const background of [1, 0]) {
    await page.evaluate((background) => (window as unknown as { mount: { update(theme: unknown, options: unknown): void } })
      .mount.update({ neutral: ["#000000", "#ffffff"] }, { background }), background);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    for (const [name, [actual, expected]] of Object.entries(await measureRings(page, background)))
      expect(actual, `background ${background}: ${name}`).toBe(expected);
    // Script focus without a prior click matches :focus-visible.
    await page.focus("#ring");
    expect(await page.evaluate(() => document.getElementById("ring")!.matches(":focus-visible"))).toBe(true);
    for (const [name, [actual, expected]] of Object.entries(await measureRings(page, background)))
      expect(actual, `background ${background}, focus-visible: ${name}`).toBe(expected);
  }
  // On a dark page, Tailwind's default offset color (#fff) would show as a white gap.
  const dark = await measureRings(page, 0);
  expect(dark["ring offset gap"][0]).not.toBe("#ffffff");
  expect(errors).toEqual([]);
});
