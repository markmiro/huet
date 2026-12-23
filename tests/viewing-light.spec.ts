import { test, expect, type Page } from "@playwright/test";
import { lightness } from "../packages/huet/src/core/color";

const designed = (page: Page) => page.getByRole("img", { name: "The page with the theme's colors" });
const adjusted = (page: Page) => page.getByRole("img", { name: "The page with colors adjusted for the viewing conditions" });
const colorOf = (mock: ReturnType<typeof designed>, detail: string) => mock.locator(`[data-detail="${detail}"]`).getAttribute("data-color");
/** Opens the page with these settings saved, as the page saves them. */
const open = async (page: Page, settings: Record<string, unknown>) => {
  await page.addInitScript((saved) => {
    for (const [key, value] of Object.entries(saved)) localStorage.setItem(`huet:demo:viewing:${key}`, JSON.stringify(value));
  }, settings);
  await page.goto("/viewing-light");
  await expect(designed(page)).toBeVisible();
};

test("a dark page outdoors is adjusted, and the same page in the dark isn't", async ({ page }) => {
  await open(page, { background: 0, block: false, detail: "pill", lux: 10000, behind: 1 });
  const detail = page.getByRole("region", { name: "The selected detail" });
  await expect(detail).toContainText("Pill fill");
  // The pill is lifted away from the black page it's on.
  await expect.poll(async () => lightness((await colorOf(adjusted(page), "pill"))!) - lightness((await colorOf(designed(page), "pill"))!)).toBeGreaterThan(0.05);
  await expect(page.getByRole("table", { name: "The detail in every room" }).getByRole("row").filter({ hasText: "Outside, sun" })).toContainText("invisible");

  await page.getByRole("button", { name: "Pitch black" }).click();
  await expect.poll(async () => colorOf(adjusted(page), "pill")).toBe(await colorOf(designed(page), "pill"));
  await expect(detail).toContainText("no change needed");
});

test("clicking a detail in the page measures it", async ({ page }) => {
  await open(page, {});
  await designed(page).locator('[data-detail="card"]').click();
  await expect(page.getByRole("region", { name: "The selected detail" })).toContainText("Card fill");
  await expect(page.getByLabel("Measure (or click one in the page)")).toHaveValue("card");
});

test("pageOfElement reads the mock: a light page with a dark block", async ({ page }) => {
  await open(page, { background: 1, block: true, media: false });
  const read = await designed(page).evaluate(async (mock) => {
    const { pageOfElement, meanLight } = await import("/packages/huet/src/viewing/index.ts" as string);
    const shown = pageOfElement(mock as HTMLElement);
    const block = mock.querySelector('[data-detail="inset"]')!.parentElement!.parentElement!.getBoundingClientRect();
    const frame = mock.getBoundingClientRect();
    const column = Math.floor(((block.left + block.width / 2 - frame.left) / frame.width) * shown.columns);
    const row = Math.floor(((block.top + block.height * 0.85 - frame.top) / frame.height) * shown.rows);
    return { mean: meanLight(shown), inBlock: shown.light[row * shown.columns + column], corner: shown.light[shown.light.length - 1] };
  });
  expect(read.mean).toBeGreaterThan(0.6);
  expect(read.corner).toBeGreaterThan(0.9);
  expect(read.inBlock).toBeLessThan(0.1);
});

test("the eye check fits the model to what's reported", async ({ page }) => {
  await open(page, {});
  await page.getByRole("button", { name: /Start the check/ }).click();
  const check = page.getByRole("dialog", { name: "Eye check" });
  for (let run = 0; run < 8; run++) {
    await expect(check).toContainText(run === 6 ? "eyes settle" : `${run + 1} of 8`);
    if (run === 6) await page.keyboard.press("Space");
    // Each run starts at 1/6 or 1/3.2 of what the model expects, so these stop near 1.6 times it.
    for (let press = 0; press < (run % 2 ? 17 : 24); press++) await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Space");
  }
  await expect(check).toBeHidden();
  const results = page.getByRole("region", { name: "Eye check" });
  await expect(results).toContainText(/threshold × 1\.[56]\d · scatter × (0\.9|1\.0)\d · 1[3-6]\d lux in the room/);
  await results.getByRole("button", { name: "Use these" }).click();
  await expect(page.getByLabel("Threshold")).toHaveValue(/^1\.[56]/);
});

test("the matching test fits the floor to what's matched", async ({ page }) => {
  await open(page, {});
  await page.getByRole("button", { name: /Start the matching test/ }).click();
  const check = page.getByRole("dialog", { name: "Matching test" });
  // Stripes as sRGB says, then fills that need to be lighter on black than the model expects.
  const matches = [17, 17, 25, 25, 25, 25, 52, 52, 36, 36];
  for (let run = 0; run < matches.length; run++) {
    await expect(check).toContainText(`${run + 1} of 10`);
    // The matches between two pages start on the fixed one, which the arrows leave alone.
    const before = await check.getAttribute("data-value");
    await page.keyboard.press("ArrowUp");
    if ((await check.getAttribute("data-value")) === before) await page.keyboard.press("Space");
    for (let value = Number(await check.getAttribute("data-value")); value !== matches[run]; value = Number(await check.getAttribute("data-value"))) {
      await page.keyboard.press(matches[run] > value ? "ArrowUp" : "ArrowDown");
    }
    await page.keyboard.press("Enter");
  }
  await expect(check).toBeHidden();
  const results = page.getByRole("region", { name: "Matching test" });
  await expect(results.getByLabel("Results to send back")).toContainText(/pages: #191919 .*\n?.*fit: floor [12]\.\d+%/s);
  await expect(results.getByLabel("Results to send back")).toContainText("darkest grays: as sRGB says");
  await results.getByRole("button", { name: "Use this" }).click();
  await expect(page.getByLabel("Floor: light the eye adds over everything")).toHaveValue(/^[12]\./);
});
