import { i as e } from "./theme-BskoRHSA.js";
var t = Object.freeze([
	...[
		0,
		5,
		10,
		25,
		50,
		75,
		100
	].map((e) => `huet-surface-${e}`),
	...e.map((e) => `huet-surface-${e}`),
	"huet-text",
	"huet-muted",
	"huet-border",
	"huet-focus",
	...e.map((e) => `huet-text-${e}`)
]), n = [
	0,
	5,
	10,
	20,
	30,
	40,
	50,
	60,
	70,
	80,
	90,
	95,
	100
], r = [
	"gray",
	"red",
	"yellow",
	"green",
	"blue",
	"purple",
	"white"
], i = [
	"bg",
	"text",
	"border",
	"outline",
	"ring",
	"fill",
	"stroke"
], a = [...i, ...i.filter((e) => e !== "bg").map((e) => `bg/${e}`)], o = [
	0,
	5,
	10,
	15,
	20,
	25,
	30,
	35,
	40,
	45,
	50,
	55,
	60,
	65,
	70,
	75,
	80,
	85,
	90,
	95,
	100
];
function s(e) {
	let t = /^huet-(bg\/)?(bg|text|border|outline|ring|fill|stroke)-(?:(gray|red|yellow|green|blue|purple|white)-)?(0|[1-9]\d?|100)$/.exec(e);
	if (!(!t || t[1] && t[2] === "bg" || !n.includes(Number(t[4])))) return {
		property: t[2],
		ownBackground: !!t[1],
		ramp: t[3],
		amount: Number(t[4])
	};
}
function c({ ramp: e, amount: t }) {
	return (e ? r.indexOf(e) + 1 : 0) * 101 + t;
}
function l(e) {
	return "--" + e.replace("/", "-");
}
var u = [];
for (let e of a) for (let t of [void 0, ...r]) for (let r of n) u.push(`huet-${e}-${t ? t + "-" : ""}${r}`);
var d = ["huet-scrim", ...o.map((e) => `huet-scrim/${e}`)], f = Object.freeze([
	...t,
	...d,
	...u
]), p = new Set(f), m = new Set(t);
function h(e) {
	let t = 0, n = 0;
	for (let r = 0; r < e.length; r++) e[r] === "[" || e[r] === "(" ? t++ : e[r] === "]" || e[r] === ")" ? t-- : e[r] === ":" && !t && (n = r + 1);
	let r = e.slice(n), i = /^!|!$/.test(r);
	return i && (r = r.replace(/^!|!$/, "")), {
		variants: e.slice(0, n),
		base: r,
		important: i
	};
}
function g(e) {
	if (p.has(e)) return !0;
	let { variants: t, base: n, important: r } = h(e);
	return !r && !!t && !m.has(n) && p.has(n) && E(e) === void 0;
}
var _ = (e) => s(e)?.property ?? (p.has(e) ? e.startsWith("huet-surface-") || e.startsWith("huet-scrim") ? "bg" : e === "huet-border" ? "border" : e === "huet-focus" ? "outline" : "text" : void 0);
function v(e) {
	let t = [], n = 0, r = 0;
	for (let i = 0; i < e.length; i++) e[i] === "[" || e[i] === "(" ? n++ : e[i] === "]" || e[i] === ")" ? n-- : e[i] === ":" && !n && (t.push(e.slice(r, i)), r = i + 1);
	return t;
}
var y = /^(?:\*|\*\*|before|after|placeholder|file|marker|selection|first-line|first-letter|backdrop|details-content)$|^\[.*&(?:\s|_|>|\+|~|::)/, b = {
	"huet-text": "text-huet-fg",
	"huet-muted": "text-huet-muted",
	"huet-border": "border-huet-border",
	...Object.fromEntries(e.map((e) => [`huet-text-${e}`, `text-huet-${e}`]))
}, x = (e) => n.reduce((t, n) => Math.abs(n - e) < Math.abs(t - e) ? n : t), S = /^bg-(?:huet-([\w-]+?)|\((?:color:)?--huet-([\w-]+)\)|\[(?:color:)?var\(--huet-([\w-]+)\)\])(?:\/.*)?$/;
function C(e) {
	let t = /^(?:(\d+(?:\.\d+)?)|\[(\d*\.?\d+)(%?)\])$/.exec(e);
	if (!t) return;
	let n = t[1] === void 0 ? Number(t[2]) * (t[3] ? 1 : 100) : Number(t[1]);
	return n >= 0 && n <= 100 ? n : void 0;
}
var w = (e = 50) => `huet-scrim/${Math.round(e / 5) * 5}`, T = {
	bg: "huet-bg-10",
	text: "huet-text-60",
	border: "huet-border-30",
	outline: "huet-outline-100",
	ring: "huet-ring-30",
	fill: "huet-fill-60",
	stroke: "huet-stroke-60"
};
function E(t, r) {
	if (p.has(t)) return;
	let { variants: i, base: a } = h(t), o = S.exec(a);
	if (o) {
		let n = o[1] ?? o[2] ?? o[3];
		return `Tailwind background utilities paint colors Huet can't track, so colors inside would be solved against the wrong background: ${t}. Use a Huet background class, e.g. "${i}${e.includes(n) ? `huet-bg-${n}-20` : n === "fg" || n === "foreground" ? "huet-bg-100" : n === "background" ? "huet-bg-0" : "huet-bg-20"}".`;
	}
	let c = /^bg-black\/(.+)$/.exec(a);
	if (c) return `Translucent black backgrounds are overlays, and huet/tailwind.css removes Tailwind's palette, so ${t} paints nothing. Use "${w(C(c[1]))}" instead: the theme's darkest color at that opacity, without variants. Huet doesn't track a scrim as a background, so put the dialog or sheet beside it, not inside it.`;
	if (!/(?:^|:|!)huet-/.test(t)) return;
	if (/^huet-scrim(?:[/-]|$)/.test(a)) {
		let e = /^huet-scrim[/-](.+)$/.exec(a)?.[1], n = w(e === void 0 ? 50 : C(e));
		return p.has(a) ? i ? `Scrims take no Tailwind variants: ${t}. huet-scrim is plain CSS in styles.css, not a Tailwind utility, and it follows the theme in dark mode on its own. Use "${a}" without "${i}".` : void 0 : `Scrims are "huet-scrim" (50% opacity) or "huet-scrim/OPACITY", with OPACITY a multiple of 5 from 0 to 100: ${t}. Use "${n}".`;
	}
	let l = /^(.+)\/(\d+(?:\.\d+)?|\[[^\]]*\]|\([^)]*\))$/.exec(a);
	if (l && p.has(l[1])) {
		let e = `Huet classes don't take opacity modifiers: ${t}. A see-through color no longer has the contrast Huet chose for it.`, n = s(l[1]);
		if (!n) return `${e} Use an explicit amount instead, which takes no opacity either, e.g. "${i}${T[_(l[1])]}".`;
		let a = r?.(t);
		return a ? `${e} Use "${a}", the solid amount that looks most like it on light and dark page backgrounds.` : `${e} Huet can't read the opacity "${l[2]}", so it can't work out the matching solid amount. Write the opacity as a number to get one in this message, e.g. "${i}${l[1]}/50", or use a lower amount, e.g. "${i}${l[1].replace(/\d+$/, String(x(n.amount / 2)))}".`;
	}
	let u = /^(huet-(?:bg\/)?(?:bg|text|border|outline|ring|fill|stroke)-(?:[a-z]+-)?)(\d+)$/.exec(a);
	if (u && !p.has(a) && Number(u[2]) <= 100 && p.has(u[1] + x(Number(u[2])))) {
		let e = Number(u[2]), r = [...n].reverse().find((t) => t < e), a = n.find((t) => t > e);
		return `Huet amounts are ${n.join(", ")}: ${t}. Use "${i}${u[1]}${r}" or "${i}${u[1]}${a}".`;
	}
	if (!p.has(a)) return `Unknown Huet class: ${t}`;
	if (!i) return;
	if (v(i).some((e) => !e)) return `Empty Tailwind variant in ${t}`;
	if (a === "huet-focus") return `Use "huet-focus" alone: it already applies only on :focus-visible. For another outline with a variant, use "${i}huet-outline-100".`;
	if (a.startsWith("huet-surface-")) return `Tailwind variants work on huet-bg-AMOUNT classes, not huet-surface-*: ${t}. Use an amount, e.g. "${i}huet-bg-${/\d+$/.test(a) ? x(Number(a.slice(13))) : `${a.slice(13)}-20`}".`;
	if (m.has(a)) return `Tailwind variants work on explicit-amount classes, not ${a}: ${t}. Use "${i}huet-text-60" or the token utility "${i}${b[a]}".`;
	let d = v(i).find((e) => y.test(e));
	if (_(a) === "bg" && d) return `Background variants must style the element with the class: ${t}. "${d}:" styles a child or pseudo-element, whose background Huet can't track. Put "${a}" on that element instead.`;
}
function D(e, t) {
	let n = e.trim().split(/\s+/), r = n.map((e) => E(e, t)).filter((e) => e !== void 0), i = /* @__PURE__ */ new Map();
	for (let e of n) {
		let { variants: t, base: n } = h(e), a = _(n);
		if (!a) continue;
		let o = t + a, s = i.get(o), c = a === "bg" ? "background" : a;
		s ? r.push(t ? `Use one Huet ${c} class per variant: ${s} and ${e} both apply on "${t}"` : `Use one Huet ${c} class per element: ${s} and ${e} conflict`) : i.set(o, e);
	}
	return r;
}
export { i as a, h as c, r as d, o as f, f as i, s as l, D as n, g as o, c as p, l as r, C as s, n as t, _ as u };

//# sourceMappingURL=classes-Ce6vUlB1.js.map