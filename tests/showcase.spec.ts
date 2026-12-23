import { test, expect, type Page } from "@playwright/test";

import { contrast, lightness } from "../packages/huet/src/core/color";
import { themes } from "../packages/huet/src/core/themes";
import type { Theme } from "../packages/huet/src/core/theme";

/** Loads `path` with `theme` saved, once Huet's shadcn adapter has painted it. */
async function open(page: Page, path: string, theme: Theme, background: number) {
  await page.goto(path);
  await page.evaluate(
    ([theme, background]) => localStorage.setItem("huet-demo:theme", JSON.stringify({ theme, background })),
    [theme, background] as const,
  );
  await page.reload();
  await page.waitForFunction(
    () => document.getElementById("huet-charts") && document.getElementById("page")?.hasAttribute("data-huet-root"),
  );
}

/** An element's computed color property as #rrggbb, through a canvas so oklab() and color-mix() resolve. */
const hexOf = (page: Page, selector: string, property: "backgroundColor" | "color" | "fill") =>
  page
    .locator(selector)
    .first()
    .evaluate((el, property) => {
      const context = document.createElement("canvas").getContext("2d")!;
      context.fillStyle = getComputedStyle(el)[property];
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
    }, property);

for (const [name, background, grays] of [
  ["Base", 1, { card: "#ffffff", muted: "#f4f4f4", sidebar: "#f9f9f9", "muted-foreground": "#737373" }],
  ["Base", 0, { card: "#181818", muted: "#272727", sidebar: "#181818", "muted-foreground": "#a1a1a1" }],
  // Flare only spreads colors near black, so amounts tuned for it on Base left this page's cards hard to see.
  ["Radioactive", 0, { card: "#737b7b", sidebar: "#737b7b", "muted-foreground": "#b2df41" }],
] as const) {
  test(`the default flare leaves shadcn's grays where they were picked (${name}, ${background ? "light" : "dark"})`, async ({ page }) => {
    await open(page, "/", themes[name], background);
    const painted = await page.evaluate(
      (names) => names.map((name) => [name, document.documentElement.style.getPropertyValue(`--${name}`)]),
      Object.keys(grays),
    );
    expect(Object.fromEntries(painted)).toEqual(grays);
  });
}

test("the home page fits every lead card on a 14-inch laptop screen", async ({ page }) => {
  // A 14-inch MacBook Pro's browser window, inside the menu bar and toolbar
  await page.setViewportSize({ width: 1512, height: 860 });
  await open(page, "/", themes.Base, 1);
  for (const title of ["Design team", "Design review", "Spending", "Issues", "Build failed"]) {
    const box = await page.getByText(title, { exact: true }).first().boundingBox();
    expect(box, title).not.toBeNull();
    expect(box!.y + box!.height, title).toBeLessThan(860);
  }
  // The gallery, the chart and the code diff are whole
  for (const selector of ['[aria-label="Next photo"]', "[data-slot=chart] svg", "pre.has-diff"]) {
    const box = (await page.locator(selector).first().boundingBox())!;
    expect(box.y + box.height, selector).toBeLessThan(860);
  }
});

for (const [name, background, least] of [["Radioactive", 1, 0.035], ["Radioactive", 0, 0.05], ["Paperback", 1, 0.035], ["Blueprint", 0, 0.065]] as const) {
  test(`muted fills show on the card on narrow themes (${name}, ${background ? "light" : "dark"})`, async ({ page }) => {
    await open(page, "/", themes[name], background);
    const [card, muted] = await page.evaluate(() =>
      ["--card", "--muted"].map((name) => document.documentElement.style.getPropertyValue(name)));
    expect(Math.abs(lightness(card) - lightness(muted)), `${muted} on ${card}`).toBeGreaterThan(least);
  });
}

test("the side nav moves between the overview and the shadcn integration", async ({ page }) => {
  await open(page, "/", themes.Base, 1);
  const nav = page.getByRole("navigation", { name: "Showcase" });
  await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "shadcn integration" }).click();
  await expect(page).toHaveURL(/\/shadcn$/);
  await expect(nav.getByRole("link", { name: "shadcn integration" })).toHaveAttribute("aria-current", "page");
  const ids = await page.locator("section[id]").evaluateAll((sections) => sections.map((section) => section.id));
  expect(ids).toEqual(["forms", "badges", "charts", "themes", "code"]);
  // It marks the section you're reading
  const marked = () => nav.locator('[aria-current="location"]');
  await expect(marked()).toHaveText("Form states");
  for (const [id, label] of [["badges", "Badges"], ["charts", "Charts"], ["themes", "Themes"]]) {
    await page.locator(`#${id}`).evaluate((section) => section.scrollIntoView());
    await expect(marked()).toHaveText(label);
  }
  // It stays on screen while the page scrolls, just below the sticky header
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const header = (await page.locator("header").first().boundingBox())!;
  await expect.poll(async () => (await nav.boundingBox())?.y).toBe(header.y + header.height);
  await expect(marked()).toHaveText("Code");
});

test("photos and avatars are recolored into the theme", async ({ page }) => {
  await open(page, "/", themes.Sunset, 0);
  const images = page.locator("img");
  for (const img of await images.all()) await expect(img).toHaveAttribute("data-huet-recolor", "");
  // Huet recolors an image as it nears the viewport, so flip through the gallery.
  for (let i = 1; i < (await page.locator("[data-slot=carousel-item]").count()); i++)
    await page.getByRole("button", { name: "Next photo" }).click();
  await expect.poll(() => page.locator("img[data-huet-recolored]").count()).toBe(await images.count());
});

test("Tailwind's colors in charts and badges follow the theme", async ({ page }) => {
  const paints = {
    bar: () => hexOf(page, "[data-slot=chart] .recharts-bar-rectangle path", "fill"),
    label: () => hexOf(page, "[data-slot=badge]:text-is('bug')", "backgroundColor"),
    tick: () => hexOf(page, ".recharts-cartesian-axis-tick-value", "fill"),
  };
  await open(page, "/", themes.Base, 1);
  const base: Record<string, string> = {};
  for (const [key, paint] of Object.entries(paints)) base[key] = await paint();
  await open(page, "/", themes.Sunset, 1);
  // Charts draw after hydrating, so wait for each paint rather than reading it once.
  for (const [key, paint] of Object.entries(paints)) await expect.poll(paint, { message: key }).not.toBe(base[key]);
});

for (const [mode, background] of [["light", 1], ["dark", 0]] as const) {
  test(`contrast 0 leaves only the page background (${mode})`, async ({ page }) => {
    await open(page, "/", { ...themes.Base, contrast: 0 }, background);
    const pageColor = await hexOf(page, "html", "backgroundColor");
    // shadcn's roles, Tailwind's palette, charts and the code block all fade to the page.
    const paints = {
      card: () => hexOf(page, "[data-slot=card]", "backgroundColor"),
      title: () => hexOf(page, "[data-slot=card-title]", "color"),
      badge: () => hexOf(page, "[data-slot=badge]:text-is('bug')", "backgroundColor"),
      badgeText: () => hexOf(page, "[data-slot=badge]:text-is('bug')", "color"),
      alert: () => hexOf(page, "[data-slot=alert]:has-text('2 warnings')", "backgroundColor"),
      bar: () => hexOf(page, "[data-slot=chart] .recharts-bar-rectangle path", "fill"),
      code: () => hexOf(page, "pre.has-diff", "backgroundColor"),
    };
    for (const [key, paint] of Object.entries(paints)) await expect.poll(paint, { message: key }).toBe(pageColor);
    // Tailwind's black shadows fade too.
    const shadow = await page.locator("[data-slot=card]").first().evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadow).not.toMatch(/rgba\(0, 0, 0, 0\.\d+\)/);
    // So do the recolored photos and avatars.
    await expect.poll(() => page.locator("img[data-huet-recolored]").count()).toBeGreaterThan(0);
    const opaque = await page.locator("canvas").evaluateAll((canvases) =>
      (canvases as HTMLCanvasElement[]).filter((canvas) => {
        const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
        return data.some((value, i) => i % 4 === 3 && value > 0);
      }).length,
    );
    expect(opaque).toBe(0);
  });
}

for (const [mode, background] of [["light", 1], ["dark", 0]] as const) {
  test(`shadcn's accent classes keep their primary readable (${mode})`, async ({ page }) => {
    await open(page, "/shadcn", themes.Sunset, background);
    // `.theme-yellow .theme-container` sets --primary to var(--color-yellow-400),
    // which on its own lands wherever Huet puts that swatch.
    for (const accent of ["yellow", "amber", "green", "red", "purple"]) {
      const button = `.theme-${accent} .theme-container [data-slot=button]:text-is("Primary")`;
      await expect
        .poll(async () => contrast(await hexOf(page, button, "backgroundColor"), await hexOf(page, button, "color")), {
          message: `theme-${accent}`,
        })
        .toBeGreaterThan(60);
    }
  });
}

for (const [mode, background] of [["light", 1], ["dark", 0]] as const) {
  test(`every hue's solid badge is readable (${mode})`, async ({ page }) => {
    await open(page, "/shadcn", themes.Base, background);
    // Tailwind puts dark text on its bright yellows (bg-yellow-400 text-yellow-950),
    // but Huet gives every hue the same lightness, so each takes light text on its 600.
    const solids = page.locator('h3:text-is("Every hue: solid, soft, outline, dot") + div > div > [data-slot=badge]:first-child');
    await expect(solids).toHaveCount(18);
    for (const badge of await solids.all()) {
      const name = (await badge.textContent())!;
      const [fill, text] = await badge.evaluate((el) => {
        // Badges fade between colors, so a slow load can catch one partway from shadcn's own.
        for (const animation of el.getAnimations()) animation.finish();
        const context = document.createElement("canvas").getContext("2d")!;
        return [getComputedStyle(el).backgroundColor, getComputedStyle(el).color].map((value) => {
          context.fillStyle = value;
          context.fillRect(0, 0, 1, 1);
          const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
          return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
        });
      });
      expect(contrast(fill, text), name).toBeGreaterThan(60);
    }
  });
}

test("the destructive alert is filled like the other colored alerts", async ({ page }) => {
  // shadcn's destructive alert is bg-card with red text, so the demo gives it a red box.
  const fillOf = (title: string) =>
    hexOf(page, `[data-slot=alert]:has([data-slot=alert-title]:text-is("${title}"))`, "backgroundColor");
  await open(page, "/shadcn", themes.Sunset, 0);
  const plain = await fillOf("Heads up");
  for (const title of ["Payment failed", "Storage almost full", "Saved", "New version"])
    expect(await fillOf(title), title).not.toBe(plain);
  await open(page, "/", themes.Sunset, 0);
  const card = await hexOf(page, "[data-slot=card]", "backgroundColor");
  for (const title of ["Build failed", "2 warnings", "Deployed"]) expect(await fillOf(title), title).not.toBe(card);
});
