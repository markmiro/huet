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

// docs/viewing-light.md quotes these: on a dark page that shows a bright video, the video is the stray light.
test("the YouTube demo's dark pills sit under the video's stray light, in a pitch black room", async ({ page }) => {
  await page.setViewportSize({ width: 1728, height: 1117 });
  /** The stray light on two fills and how strong they look, on the page as it's drawn with this background. */
  const read = async (background: number) => {
    await page.goto("/youtube");
    await page.locator("#page[data-huet-root]").waitFor();
    await page.evaluate(async (value) => {
      const store = await import("/src/demo/components/themeStore.ts" as string);
      store.setDemoTheme({ background: value });
    }, background);
    await page.reload();
    await page.locator("#page[data-huet-root]").waitFor();
    await page.waitForLoadState("networkidle");
    const png = (await page.screenshot()).toString("base64");
    return page.evaluate(async (shot) => {
      const v = await import("/packages/huet/src/viewing/index.ts" as string);
      const image = new Image();
      image.src = `data:image/png;base64,${shot}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height);
      const shown = v.pageOfPixels(pixels, Math.round(image.width / 3));
      const model = v.viewing({ display: { ...v.macBookPro16, white: v.autoBrightness(0) }, room: v.rooms["pitch black"], viewer: v.typicalViewer, page: shown });
      const hexAt = (x: number, y: number) => {
        const i = (Math.round(y) * pixels.width + Math.round(x)) * 4;
        return "#" + [0, 1, 2].map((k) => pixels.data[i + k].toString(16).padStart(2, "0")).join("");
      };
      const measure = (label: string) => {
        const box = [...document.querySelectorAll("button")].find((button) => button.textContent!.trim() === label)!.getBoundingClientRect();
        // A spot in the fill, clear of its label, and the page just outside it
        const x = box.left + 7, y = box.top + box.height / 2;
        const seen = model.visibility({ color: hexAt(x, y), background: hexAt(box.left - 6, y), width: box.width, height: box.height, x: x / innerWidth, y: y / innerHeight });
        return { stray: seen.light.flare, strength: seen.strength, intended: seen.intended };
      };
      return { mean: v.meanLight(shown), share: measure("Share"), chip: measure("Insects") };
    }, png);
  };
  const light = await read(1), dark = await read(0);
  // The dark page is a tenth to a fifth as bright as white overall: the video and the thumbnails.
  expect(dark.mean).toBeGreaterThan(0.08);
  expect(dark.mean).toBeLessThan(0.25);
  // A flat black page would have none. The fill under the video has about 1% of white over it, and the chip beside the thumbnails 2%.
  expect(dark.share.stray).toBeGreaterThan(0.006);
  expect(dark.share.stray).toBeLessThan(0.015);
  expect(dark.chip.stray).toBeGreaterThan(0.015);
  expect(dark.chip.stray).toBeLessThan(0.032);
  // So the same fills look about half as strong as they do in light mode.
  expect(dark.share.strength / light.share.strength).toBeGreaterThan(0.45);
  expect(dark.share.strength / light.share.strength).toBeLessThan(0.7);
  expect(dark.chip.strength / light.chip.strength).toBeGreaterThan(0.3);
  expect(dark.chip.strength / light.chip.strength).toBeLessThan(0.5);
});
