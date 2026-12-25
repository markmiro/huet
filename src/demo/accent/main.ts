import { mountTheme, themes, type Theme } from "huet";
import { colorGaps, resolveTheme, signalGap, type StepRamp } from "huet/internal";
import { approaches, specimen, themeFor, type Approach } from "./specimen";

export const brands = { Red: "#e5252a", Orange: "#ff5a1f", Yellow: "#ffd60a", Green: "#1db954" } as const;
export const pages = {
  "Base light": { theme: themes.Base as Theme, background: 1 },
  "Base dark": { theme: themes.Base as Theme, background: 0 },
  Paperback: { theme: themes.Paperback as Theme, background: 1 },
  Terminal: { theme: themes.Terminal as Theme, background: 0 },
} as const;
export type PageName = keyof typeof pages;

/** One card: a caption, and the specimen on its own page. */
export function card(approach: Approach, page: PageName, brand: string, punchy: boolean, title: string, note: string): HTMLElement {
  const { theme: preset, background } = pages[page];
  const base: Theme = punchy ? { ...preset, hueRamp: {} } : preset;
  const theme = themeFor(approach, base, brand);
  const fill = (from: Theme, ramp: StepRamp) => {
    const t = resolveTheme(from, { background });
    return t.step(t.root, 100, ramp).hex;
  };
  const split = themeFor("split", base, brand);
  const closeToRed = colorGaps(fill(split, "brand"), fill(split, "red"))[0] < signalGap;
  const el = document.createElement("section");
  el.className = "accent-card";
  el.dataset.approach = approach;
  el.innerHTML = `<h3>${title}</h3><p>${note}</p><div class="accent-page">${specimen(approach, brand, { closeToRed })}</div>`;
  mountTheme(el.querySelector<HTMLElement>(".accent-page")!, theme, { background });
  return el;
}

const state = { brand: brands.Red as string, page: "Base light" as PageName, vision: "none", punchy: true };

function render(host: HTMLElement) {
  const grid = host.querySelector<HTMLElement>("[data-grid]")!;
  grid.style.filter = state.vision === "none" ? "" : `url(#${state.vision})`;
  grid.replaceChildren(...(["today", "pick", "match", "move", "split", "outline", "neutral"] as const).map((x) =>
    card(x, state.page, state.brand, state.punchy, approaches[x].title, approaches[x].note)));
  for (const button of host.querySelectorAll<HTMLButtonElement>("[data-set]"))
    button.setAttribute("aria-pressed", String(String(state[button.dataset.set as keyof typeof state]) === button.value));
}

export function start(host: HTMLElement) {
  const group = (label: string, set: keyof typeof state, options: [string, string][]) =>
    `<div role="group" aria-label="${label}"><span>${label}</span>${options.map(([name, value]) =>
      `<button type="button" data-set="${set}" value="${value}">${set === "brand" ? `<i style="background:${value}"></i>` : ""}${name}</button>`).join("")}</div>`;
  host.innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <filter id="protan"><feColorMatrix values="0.152286 1.052583 -0.204868 0 0  0.114503 0.786281 0.099216 0 0  -0.003882 -0.048116 1.051998 0 0  0 0 0 1 0"/></filter>
      <filter id="deutan"><feColorMatrix values="0.367322 0.860646 -0.227968 0 0  0.280085 0.672501 0.047413 0 0  -0.01182 0.04294 0.968881 0 0  0 0 0 1 0"/></filter>
    </svg>
    <div class="accent-controls">
      ${group("Brand", "brand", Object.entries(brands))}
      ${group("Page", "page", Object.keys(pages).map((x) => [x, x]))}
      ${group("Seen with", "vision", [["Full color vision", "none"], ["Protanopia", "protan"], ["Deuteranopia", "deutan"]])}
      ${group("Punchy hues", "punchy", [["On", "true"], ["Off", "false"]])}
    </div>
    <div data-grid class="accent-grid"></div>`;
  host.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target.closest("a")) event.preventDefault();
    const button = target.closest<HTMLButtonElement>("[data-set]");
    if (!button) return;
    const { set } = button.dataset;
    Object.assign(state, { [set!]: set === "punchy" ? button.value === "true" : button.value });
    render(host);
  });
  render(host);
}
