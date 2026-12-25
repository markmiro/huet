import { mountTheme, themes, type Theme } from "huet";

/*
  Compares ways to make the hues lean toward a theme's tint (`Theme.lean`), on
  the same UI. Every option but "Hand-tuned" starts from Huet's default hues.
  /lean?theme=Sunset&bg=0&show=today,keep,relate picks what's shown.
*/

const options: Record<string, { label: string; lean?: Theme["lean"]; tuned?: boolean }> = {
  today: { label: "Today" },
  keep: { label: "No lean", lean: { style: "keep" } },
  add25: { label: "Add tint 25%", lean: { style: "add", amount: 0.25 } },
  add50: { label: "Add tint 50%", lean: { style: "add", amount: 0.5 } },
  add100: { label: "Add tint 100%", lean: { style: "add", amount: 1 } },
  rotate15: { label: "Turn 15°", lean: { style: "rotate", amount: 0.5 } },
  rotate30: { label: "Turn 30°", lean: { style: "rotate", amount: 1 } },
  chroma: { label: "Match chroma", lean: { style: "chroma", amount: 0.5 } },
  position: { label: "By amount", lean: { style: "position", amount: 1 } },
  relate: { label: "Relate", lean: { style: "relate" } },
  relate100: { label: "Relate, double", lean: { style: "relate", amount: 1 } },
  tuned: { label: "Hand-tuned", tuned: true },
  tunedKeep: { label: "Hand-tuned, no blend", tuned: true, lean: { style: "keep" } },
};
const themeNames = ["Paperback", "Sunset", "Terminal", "Royal Purple", "Orange Boost", "Base"] as const;

const alerts = [
  ["red", "Payment failed", "Your card was declined."],
  ["yellow", "Storage almost full", "You've used 92% of 10 GB."],
  ["green", "Saved", "Your changes are live."],
  ["blue", "New version", "Reload to get it."],
] as const;
const hues = ["red", "yellow", "green", "blue", "purple"] as const;
const badgeNames = { red: "Failed", yellow: "Pending", green: "Paid", blue: "Sent", purple: "Draft" };
const series = [[34, 22, 40, 28, 18], [28, 30, 34, 38, 22], [40, 18, 46, 32, 30], [24, 26, 52, 44, 26]];

const chart = () => {
  let bars = "";
  series.forEach((values, group) => {
    values.forEach((value, i) => {
      bars += `<rect class="huet-fill-${hues[i]}-100" x="${group * 59 + i * 11}" y="${60 - value}" width="9" height="${value}" rx="1.5"/>`;
    });
  });
  const line = [44, 30, 36, 14, 22, 8].map((y, i) => `${i * 46.4},${y}`).join(" ");
  return `<svg viewBox="0 0 232 62" class="block w-full" role="img" aria-label="Payments by status">
    <path class="huet-stroke-20" d="M0 60.5H232M0 40.5H232M0 20.5H232" fill="none"/>${bars}
    <polyline class="huet-stroke-100" points="${line}" fill="none" stroke-width="1.5"/></svg>`;
};

const panel = (label: string) => `
  <p class="huet-text-60 mb-2 text-[11px] font-semibold tracking-wide uppercase">${label}</p>
  <h2 class="huet-text-100 text-base font-semibold">Payments</h2>
  <p class="huet-text-70 mb-3 text-[13px]">3 need a look. <a href="#" class="huet-text-blue underline">Review them</a> or
    <a href="#" class="huet-text-purple underline">see the log</a>.</p>
  <div class="mb-3 flex flex-col gap-1.5">${alerts.map(([hue, title, text]) => `
    <div class="huet-bg-${hue}-10 huet-bg/border-${hue}-30 rounded-md border px-2.5 py-1.5 text-[12px] leading-snug">
      <p class="huet-text-${hue}-100 font-semibold">${title}</p><p class="huet-text-80">${text}</p></div>`).join("")}</div>
  <div class="mb-1.5 flex flex-wrap gap-1">${hues.map((hue) => `<span class="huet-bg-${hue}-100 rounded-full px-2 py-0.5 text-[11px] font-medium"><span class="huet-text-100">${badgeNames[hue]}</span></span>`).join("")}</div>
  <div class="mb-3 flex flex-wrap gap-1">${hues.map((hue) => `<span class="huet-bg-${hue}-20 rounded-full px-2 py-0.5 text-[11px] font-medium"><span class="huet-text-100">${badgeNames[hue]}</span></span>`).join("")}</div>
  <div class="mb-3 flex gap-1.5 text-[12px] font-medium">
    <button class="huet-bg-blue-100 rounded-md px-2.5 py-1"><span class="huet-text-100">Retry</span></button>
    <button class="huet-bg-red-100 rounded-md px-2.5 py-1"><span class="huet-text-100">Delete</span></button>
    <button class="huet-border-red-60 rounded-md border px-2.5 py-1"><span class="huet-text-red">Refund</span></button>
    <button class="huet-bg-10 rounded-md px-2.5 py-1"><span class="huet-text-100">Skip</span></button></div>
  <div class="huet-bg-5 rounded-md p-2.5">${chart()}</div>
  <p class="mt-2 text-[12px]"><span class="huet-text-red">Declined</span> · <span class="huet-text-yellow">Expiring</span> ·
    <span class="huet-text-green">Settled</span> · <span class="huet-text-100">Total $4,210</span></p>`;

const params = new URLSearchParams(location.search);
const list = (key: string, fallback: readonly string[]) => params.get(key)?.split(",") ?? fallback;
const shown = list("show", Object.keys(options));
const backgrounds = list("bg", ["1", "0"]).map(Number);
const names = list("theme", ["Paperback"]) as (typeof themeNames)[number][];

const board = document.querySelector<HTMLElement>("#board")!;
const nav = document.querySelector<HTMLElement>("#themes")!;
nav.innerHTML = themeNames.map((name) => `<a class="underline" href="?theme=${encodeURIComponent(name)}">${name}</a>`).join(" · ");
for (const name of names)
  for (const background of backgrounds) {
    const row = document.createElement("div");
    row.className = "flex";
    row.dataset.row = `${name}-${background ? "light" : "dark"}`;
    board.append(row);
    for (const key of shown) {
      const { label, lean, tuned } = options[key];
      // Everything but the hues stays as the preset has it
      const { colors, ...rest }: Theme = themes[name];
      const theme: Theme = { ...rest, ...(tuned && { colors }), ...(lean && { lean }) };
      const el = document.createElement("section");
      el.className = "huet-text-100 w-[330px] shrink-0 p-4";
      el.innerHTML = panel(label);
      row.append(el);
      mountTheme(el, theme, { background });
    }
  }
document.documentElement.dataset.ready = "";
