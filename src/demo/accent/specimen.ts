/*
  The same few pieces of a made-up product, drawn six ways, for judging what to
  do when a brand color is also a signal color. Each one puts the brand beside
  the signal it's easiest to mistake for: a primary button by a delete button,
  a link by an error, a selected row by a warning, a link in a success toast.
*/
import alert from "@tabler/icons/outline/alert-triangle.svg?raw";
import check from "@tabler/icons/outline/check.svg?raw";
import error from "@tabler/icons/outline/alert-circle.svg?raw";
import trash from "@tabler/icons/outline/trash.svg?raw";
import { withBrand, type Hue, type Theme } from "huet";

const icon = (svg: string, size: number, stroke = 2) =>
  svg.slice(svg.indexOf("<svg")).replace(/width="24"\s+height="24"/, `width="${size}" height="${size}" aria-hidden="true"`).replace(/stroke-width="2"/, `stroke-width="${stroke}"`);

export type Approach = "today" | "match" | "split" | "move" | "outline" | "neutral" | "pick";

export const approaches: Record<Approach, { title: string; note: string }> = {
  today: { title: "Today", note: "The brand takes over a signal's slot" },
  match: { title: "1. Let them match", note: "One color. Icons and outlines tell them apart" },
  move: { title: "2. Move the signal", note: "Brand exact, signal shifted until it's clear" },
  split: { title: "3. Split the roles", note: "Brand gets its own name, signals stay put" },
  outline: { title: "4. Outline the signal", note: "Split, with delete outlined when it's close" },
  neutral: { title: "5. Neutral main button", note: "Brand only on links and selection" },
  pick: { title: "Recommended", note: "2 + 3, with icons on signals and underlined links" },
};

/** The signal slot a brand color would have to take over today. */
const slotOf: Record<string, Hue> = { "#e5252a": "red", "#ff5a1f": "red", "#ffd60a": "yellow", "#1db954": "green" };

export function themeFor(approach: Approach, theme: Theme, brand: string): Theme {
  const colors = theme.colors;
  if (approach === "today" || approach === "match") return { ...theme, colors: { ...colors, [slotOf[brand] ?? "blue"]: brand } };
  if (approach === "move" || approach === "pick") return withBrand(theme, brand);
  return { ...theme, colors: { ...colors, brand } };
}

// Literal classes, so Tailwind finds them
const accent = {
  red: {
    fill: "huet-bg-red-100 hover:huet-bg-red-90", text: "huet-text-red-100", row: "huet-bg-red-10", bar: "huet-bg-red-100",
  },
  yellow: {
    fill: "huet-bg-yellow-100 hover:huet-bg-yellow-90", text: "huet-text-yellow-100", row: "huet-bg-yellow-10", bar: "huet-bg-yellow-100",
  },
  green: {
    fill: "huet-bg-green-100 hover:huet-bg-green-90", text: "huet-text-green-100", row: "huet-bg-green-10", bar: "huet-bg-green-100",
  },
  brand: {
    fill: "huet-bg-brand-100 hover:huet-bg-brand-90", text: "huet-text-brand-100", row: "huet-bg-brand-10", bar: "huet-bg-brand-100",
  },
} as const;
const button = "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap";
const filledDelete = "huet-bg-red-100 hover:huet-bg-red-90";
const outlinedDelete = "huet-border-red-60 huet-text-red-100 hover:huet-bg-red-10 border";

export function specimen(approach: Approach, brand: string, { closeToRed }: { closeToRed: boolean }): string {
  const slot = approach === "today" || approach === "match" ? (slotOf[brand] ?? "brand") : "brand";
  const a = accent[slot as keyof typeof accent];
  const cues = approach === "match" || approach === "pick";
  const outlined = approach === "match" || (approach === "outline" && closeToRed);
  const primary = approach === "neutral" ? "huet-bg-100 hover:huet-bg-90" : a.fill;
  const link = `${a.text} font-medium ${cues ? "underline underline-offset-3" : "no-underline"}`;
  return `
    <div class="flex flex-col gap-4 text-sm">
      <div>
        <p class="text-base font-semibold">Delete “Fernhill”?</p>
        <p class="huet-text-60 mt-0.5">Its 42 invoices go with it.</p>
        <div class="mt-3 flex gap-2">
          <button type="button" data-part="primary" class="${button} ${primary}">Keep it</button>
          <button type="button" data-part="delete" class="${button} ${outlined ? outlinedDelete : filledDelete}">${cues || outlined ? icon(trash, 16) : ""}Delete</button>
        </div>
      </div>
      <div>
        <div class="flex items-baseline justify-between"><span class="font-medium">Email</span><a href="#" data-part="link" class="${link}">Use a phone number</a></div>
        <div class="${cues ? "huet-border-red-100" : "huet-border-red-60"} mt-1.5 flex h-9 items-center rounded-lg border px-3">sam@fernhill</div>
        <p data-part="error" class="huet-text-red-100 mt-1.5 flex items-center gap-1.5">${cues ? icon(error, 16) : ""}Enter a full email address</p>
      </div>
      <div class="huet-border-10 overflow-hidden rounded-lg border">
        <div data-part="selected" class="${a.row} relative flex items-center justify-between py-2 pr-3 pl-4"><span class="${a.bar} absolute inset-y-0 left-0 w-1"></span><span class="font-medium">Orbitly</span><span class="huet-text-60">Selected</span></div>
        <div data-part="warning" class="huet-bg-yellow-10 flex items-center justify-between py-2 pr-3 pl-4"><span class="font-medium">Kettle &amp; Co.</span><span class="huet-text-yellow-100 flex items-center gap-1.5 font-medium">${icon(alert, 16)}Due today</span></div>
      </div>
      <div data-part="toast" class="huet-bg-green-10 huet-border-green-30 flex items-center gap-2.5 rounded-lg border px-3 py-2.5">
        <span class="huet-bg-green-100 grid size-5 shrink-0 place-items-center rounded-full">${icon(check, 13, 3)}</span>
        <span class="grow font-medium">Invoice sent</span><a href="#" class="${link}">View</a>
      </div>
    </div>`;
}
