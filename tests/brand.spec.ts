import { test, expect, type Page } from "@playwright/test";

import { themes } from "../packages/huet/src/core/themes";
import { configurator, openConfigurator, pickTheme } from "./helpers/configurator";

/** The theme the demo saved. */
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("huet-demo:theme") ?? "{}").theme);

/** Opens /brand with `theme` on `background` (1 light, 0 dark). */
async function open(page: Page, theme: object, background = 1) {
  await page.goto("/brand");
  await page.evaluate((state) => localStorage.setItem("huet-demo:theme", state), JSON.stringify({ theme, background }));
  await page.reload();
  await expect(page.locator("#page[data-huet-root]")).toBeAttached();
}

/** An element's computed color property as #rrggbb. */
const hexOf = (page: Page, selector: string, property: "backgroundColor" | "color") =>
  page.locator(selector).first().evaluate((el, property) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = getComputedStyle(el)[property];
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }, property);

const strip = (page: Page) => page.locator("[data-brand-strip]");
const brand = (page: Page) => strip(page).getByRole("group", { name: "Brand", exact: true });

for (const [name, background] of [["Base", 1], ["Base", 0], ["Sunset", 0], ["Paperback", 1], ["Radioactive", 0]] as const) {
  for (const punchy of [false, true]) {
    test(`Northwind renders on ${name} ${background ? "light" : "dark"}, punchy hues ${punchy ? "on" : "off"}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await open(page, punchy ? { ...themes[name], hueRamp: {} } : themes[name], background);
      await expect(page.getByRole("heading", { name: /Send invoices in minutes/ })).toBeVisible();
      await expect(page.locator("#page")).not.toHaveAttribute("data-huet-error");
      expect(errors).toEqual([]);
    });
  }
}

test("a brand preset writes the saved theme's blue, and Theme's own puts it back", async ({ page }) => {
  await open(page, themes.Base);
  const orange = brand(page).getByRole("button", { name: "#ff5a1f" });
  const own = brand(page).getByRole("button", { name: "Theme's own" });
  await expect(own).toHaveAttribute("aria-pressed", "true");

  await orange.click();
  expect((await saved(page)).colors.blue).toBe("#ff5a1f");
  await expect(orange).toHaveAttribute("aria-pressed", "true");
  await expect(own).toHaveAttribute("aria-pressed", "false");
  // The second brand is left alone
  expect((await saved(page)).colors.purple).toBe(themes.Base.colors.purple);

  await own.click();
  expect(await saved(page)).toEqual(themes.Base);
  await expect(own).toHaveAttribute("aria-pressed", "true");
});

test("with punchy hues on, the primary button is the picked brand color", async ({ page }) => {
  await open(page, themes.Paperback);
  const toggle = strip(page).getByRole("switch", { name: "Punchy hues" });
  await toggle.check();
  expect((await saved(page)).hueRamp).toEqual({});

  for (const color of ["#ffd60a", "#2563eb"]) {
    await brand(page).getByRole("button", { name: color }).click();
    await expect.poll(() => hexOf(page, "[data-primary-cta]", "backgroundColor")).toBe(color);
  }

  await toggle.uncheck();
  expect(await saved(page)).not.toHaveProperty("hueRamp");
  // Off, blue aims at the theme's signal lightness instead
  await expect.poll(() => hexOf(page, "[data-primary-cta]", "backgroundColor")).not.toBe("#2563eb");
});

test("the strip follows changes made in the configurator", async ({ page }) => {
  await open(page, themes.Base);
  await brand(page).getByRole("button", { name: "#a3e635" }).click();
  await expect(strip(page).locator('[data-current="blue"]')).toHaveText("#a3e635");

  // Picking a theme brings back its own blue
  await pickTheme(page, "Sunset");
  await expect(strip(page).locator('[data-current="blue"]')).toHaveText(themes.Sunset.colors.blue);
  await expect(brand(page).getByRole("button", { name: "Theme's own" })).toHaveAttribute("aria-pressed", "true");

  // Punchy hues turned on in the configurator turns on the strip's switch
  const stripToggle = strip(page).getByRole("switch", { name: "Punchy hues" });
  await expect(stripToggle).not.toBeChecked();
  const dialog = await openConfigurator(page, "Edit Theme");
  await dialog.getByRole("switch", { name: "Punchy hues", exact: true }).check();
  await expect(stripToggle).toBeChecked();
  await dialog.getByRole("switch", { name: "Punchy hues", exact: true }).uncheck();
  await expect(stripToggle).not.toBeChecked();
  await expect(configurator(page)).toBeVisible();
});
