import { expect, type Page } from "@playwright/test";

/** The configurator popover, opened from the header's theme button. */
export const configurator = (page: Page) =>
  page.getByRole("dialog", { name: "Theme Configurator" });

/** The fanned deck of themes the header's theme button opens. */
export const deck = (page: Page) => page.getByRole("dialog", { name: "Themes", exact: true });

/** Fans out the deck and clicks a theme's blade where it shows between its neighbors. */
export async function pickFromDeck(page: Page, name: string) {
  if (!(await deck(page).isVisible())) await page.getByRole("button", { name: /^Theme:/ }).click();
  const point = await deck(page)
    .getByRole("radio", { name, exact: true })
    .evaluate(async (blade) => {
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
      const { left, right, top, bottom } = blade.getBoundingClientRect();
      const visible: { x: number; y: number }[] = [];
      for (let y = top; y < bottom; y += 4)
        for (let x = left; x < right; x += 4)
          if (blade.contains(document.elementFromPoint(x, y))) visible.push({ x, y });
      return visible[visible.length >> 1];
    });
  await page.mouse.click(point.x, point.y);
}

/** Opens the configurator popover, if it isn't already, on `tab`. */
export async function openConfigurator(
  page: Page,
  tab: "Themes" | "Edit Theme" = "Themes",
) {
  const dialog = configurator(page);
  if (!(await dialog.isVisible())) {
    await page.getByRole("button", { name: /^Theme:/ }).click();
    await deck(page).getByRole("button", { name: "Edit", exact: true }).click();
  }
  await dialog.getByRole("tab", { name: tab, exact: true }).click();
  // The tab being left stays for a frame, with its own Reset and Save buttons.
  await expect(dialog.getByRole("tabpanel")).toHaveCount(1);
  return dialog;
}

/**
 * Opens one of the Edit Theme tab's "⋯" settings popovers, such as
 * "Blending and contrast", if it isn't already, and returns it.
 */
export async function openSettings(page: Page, label: string) {
  const popover = page.getByRole("dialog", { name: label, exact: true });
  if (!(await popover.isVisible()))
    await configurator(page).getByRole("button", { name: new RegExp(`^${label}`) }).click();
  return popover;
}

/** Types `percent` into a settings number field, such as Contrast. */
export async function setPercent(page: Page, popoverLabel: string, field: string, percent: number) {
  const popover = await openSettings(page, popoverLabel);
  const input = popover.getByRole("textbox", { name: field, exact: true });
  await input.fill(String(percent));
  await input.press("Enter");
}

/** Picks a saved theme from the configurator's Themes tab. */
export async function pickTheme(page: Page, name: string) {
  const dialog = await openConfigurator(page);
  await dialog.getByRole("button", { name, exact: true }).click();
}
