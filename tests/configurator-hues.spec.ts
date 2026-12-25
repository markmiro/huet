import { test, expect, type Page } from "@playwright/test";

import { contrast } from "../packages/huet/src/core/color";
import { themes } from "../packages/huet/src/core/themes";
import { openConfigurator } from "./helpers/configurator";

/** The saved theme's hueRamp, as the demo stores it. */
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("huet-demo:theme") ?? "{}").theme?.hueRamp);

/** An element's computed color property as #rrggbb. */
const hexOf = (page: Page, selector: string, property: "backgroundColor" | "color") =>
  page.locator(selector).first().evaluate((el, property) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = getComputedStyle(el)[property];
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }, property);

async function setLc(page: Page, field: string, value: number) {
  const input = page.getByRole("dialog", { name: "Theme Configurator" }).getByRole("textbox", { name: field, exact: true });
  await input.fill(String(value));
  await input.press("Enter");
}

test("punchy hues show each hue's own color, and its settings edit the theme", async ({ page }) => {
  await page.goto("/basic");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const dialog = await openConfigurator(page, "Edit Theme");
  const toggle = dialog.getByRole("switch", { name: "Punchy hues", exact: true });
  const yellow = "#page .huet-bg-yellow-100";

  // Off: the theme has no hueRamp, and yellow is the signal-lightness mustard
  await expect(toggle).not.toBeChecked();
  expect(await saved(page)).toBeUndefined();
  await expect(dialog.getByRole("button", { name: /^Signal lightness/ })).toBeVisible();
  const before = await hexOf(page, yellow, "backgroundColor");

  // On, with the defaults: fills are the hues as the theme gives them
  await toggle.check();
  expect(await saved(page)).toEqual({});
  await expect.poll(() => hexOf(page, yellow, "backgroundColor")).toBe(themes.Base.colors.yellow);
  // Signal lightness no longer applies, so its settings go
  await expect(dialog.getByRole("button", { name: /^Signal lightness/ })).toHaveCount(0);

  // Hue text reads at the Lc picked
  const link = "#page a.huet-text-blue-100";
  await setLc(page, "Hue text and borders read at (Lc)", 75);
  await expect.poll(async () => contrast("#ffffff", await hexOf(page, link, "color"))).toBeGreaterThanOrEqual(74.5);
  // Text starts from the fill: Base's blue already passes Lc 45 on white, so the link is that blue
  await setLc(page, "Hue text and borders read at (Lc)", 45);
  await expect
    .poll(async () => contrast("#ffffff", await hexOf(page, link, "color")))
    .toBeCloseTo(contrast("#ffffff", themes.Base.colors.blue), 0);

  await setLc(page, "Fills stand off their background by (Lc)", 30);
  await dialog.getByRole("switch", { name: "Keep hues between the base colors", exact: true }).check();
  expect(await saved(page)).toEqual({ textContrast: 45, standOff: 30, withinNeutral: true });

  // The settings survive a reload
  await page.reload();
  const restored = await openConfigurator(page, "Edit Theme");
  await expect(restored.getByRole("switch", { name: "Punchy hues", exact: true })).toBeChecked();
  await expect(restored.getByRole("textbox", { name: "Fills stand off their background by (Lc)", exact: true })).toHaveValue("30");

  // Off again: the field is gone and the page is as it was
  await restored.getByRole("switch", { name: "Punchy hues", exact: true }).uncheck();
  expect(await saved(page)).toBeUndefined();
  await expect.poll(() => hexOf(page, yellow, "backgroundColor")).toBe(before);
});

test("with punchy hues, a hue's editor sets its lightness too", async ({ page }) => {
  await page.goto("/basic");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const dialog = await openConfigurator(page, "Edit Theme");
  const yellow = "#page .huet-bg-yellow-100";
  await dialog.getByRole("button", { name: /^Edit yellow/ }).click();
  const lightness = dialog.getByRole("textbox", { name: "Yellow lightness", exact: true });

  // Signal lightness picks where a hue lands, so its editor has no lightness of its own
  await expect(lightness).toHaveCount(0);

  await dialog.getByRole("switch", { name: "Punchy hues", exact: true }).check();
  await expect(lightness).toHaveValue("57");
  // Base's yellow is as saturated as its lightness allows: a mustard. Lighter, it's a bright yellow
  await lightness.fill("90");
  await lightness.press("Enter");
  const hue = dialog.getByRole("textbox", { name: "Yellow hue", exact: true });
  await hue.fill("100");
  await hue.press("Enter");
  await expect
    .poll(async () => {
      const [r, g, b] = (await hexOf(page, yellow, "backgroundColor")).match(/\w\w/g)!.map((v) => parseInt(v, 16));
      return r > 230 && g > 200 && b < 80;
    })
    .toBe(true);

  // A typed hex is shown exactly
  const hex = dialog.getByRole("textbox", { name: "Yellow hex", exact: true });
  await hex.fill("#ffd60a");
  await hex.press("Enter");
  await expect.poll(() => hexOf(page, yellow, "backgroundColor")).toBe("#ffd60a");
});

test("spreading hues sets red text apart from green and leaves the theme's tints", async ({ page }) => {
  await page.goto("/basic");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const dialog = await openConfigurator(page, "Edit Theme");
  const toggle = dialog.getByRole("switch", { name: "Spread hues", exact: true });
  const spread = () => page.evaluate(() => JSON.parse(localStorage.getItem("huet-demo:theme") ?? "{}").theme?.hueSpread);
  const yellow = "#page .huet-bg-yellow-100";
  const before = await hexOf(page, yellow, "backgroundColor");
  await expect(toggle).not.toBeChecked();

  await toggle.check();
  expect(await spread()).toBe(16);
  // Yellow turns from mustard to yellow: lighter on a white page
  await expect.poll(async () => contrast("#ffffff", await hexOf(page, yellow, "backgroundColor")))
    .toBeLessThan(contrast("#ffffff", before) - 15);

  await setLc(page, "Red and green differ by (L*)", 20);
  expect(await spread()).toBe(20);
  await toggle.uncheck();
  expect(await spread()).toBeUndefined();
  await expect.poll(() => hexOf(page, yellow, "backgroundColor")).toBe(before);
});
