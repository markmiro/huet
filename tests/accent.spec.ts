import { test, expect, type Page } from "@playwright/test";

const card = (page: Page, approach: string) => page.locator(`[data-approach="${approach}"]`);
/** A part's background as #rrggbb. Elements with hover states compute to `color(srgb …)`. */
const fill = (page: Page, approach: string, part: string) =>
  card(page, approach).locator(`[data-part="${part}"]`).evaluate((el) => {
    const context = document.createElement("canvas").getContext("2d")!;
    context.fillStyle = getComputedStyle(el).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return "#" + [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("");
  });

test("a red brand leaves delete looking like the main button, until the signal moves", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/accent");
  for (const name of ["Base light", "Base dark", "Paperback", "Terminal"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(await fill(page, "today", "primary")).toBe("#e5252a");
    expect(await fill(page, "today", "delete")).toBe("#e5252a");
    expect(await fill(page, "pick", "primary")).toBe("#e5252a");
    expect(await fill(page, "pick", "delete")).not.toBe("#e5252a");
  }
  expect(errors).toEqual([]);
});

test("a green brand stays exact beside the theme's own success color", async ({ page }) => {
  await page.goto("/accent");
  await page.getByRole("button", { name: "Green", exact: true }).click();
  expect(await fill(page, "pick", "primary")).toBe("#1db954");
  const toast = (approach: string) => fill(page, approach, "toast");
  expect(await toast("pick")).not.toBe(await toast("today"));
});
