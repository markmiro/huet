import { _ as e, b as t, c as n, g as r, h as i, i as a, n as o, s, t as c, u as l, x as u, y as d } from "./theme-BskoRHSA.js";
import { a as f, c as p, d as m, f as h, i as g, l as _, n as v, o as y, p as b, r as ee, s as x, t as S } from "./classes-Ce6vUlB1.js";
// src/core/themes.ts
var C = {
	neutral: ["#000000", "#ffffff"],
	colorModel: "lab",
	colors: {
		red: "#d14457",
		yellow: "#9d6f00",
		green: "#298830",
		blue: "#0082dc",
		purple: "#a359b9"
	}
}, w = {
	Base: C,
	Radioactive: {
		neutral: ["#69707f", "#c1ff00"],
		colorModel: "lab",
		colors: {
			red: "#ff88a4",
			yellow: "#b1bd2d",
			green: "#59c866",
			blue: "#83beff",
			purple: "#d2a8ff"
		},
		signalLightness: {
			onLight: .46,
			onDark: .61
		}
	},
	Blueprint: {
		neutral: ["#384cd2", "#ffffff"],
		colorModel: "lrgb",
		colors: {
			red: "#ff0030",
			yellow: "#988753",
			green: "#009700",
			blue: "#00a3ff",
			purple: "#af60ff"
		},
		signalLightness: {
			onLight: .26,
			onDark: .47
		}
	},
	Terminal: {
		neutral: ["#0d171d", "#7fff8b"],
		colorModel: "lab",
		colors: {
			red: "#f54f75",
			yellow: "#b1bd2d",
			green: "#13a624",
			blue: "#558cff",
			purple: "#d75eff"
		},
		signalLightness: {
			onLight: .5,
			onDark: .63
		}
	},
	Paperback: {
		neutral: ["#3d3531", "#e2c1b1"],
		colorModel: "lab",
		colors: {
			red: "#e13639",
			yellow: "#c89455",
			green: "#238e5d",
			blue: "#366caa",
			purple: "#8e65bf"
		},
		signalLightness: {
			onLight: .36,
			onDark: .55
		}
	},
	"Deep Dive": {
		neutral: ["#001b4f", "#b6e8e8"],
		colorModel: "lab",
		colors: {
			red: "#ff6669",
			yellow: "#a09c5c",
			green: "#319647",
			blue: "#496eff",
			purple: "#af5bff"
		},
		signalLightness: {
			onLight: .44,
			onDark: .63
		}
	},
	"Royal Purple": {
		neutral: ["#37233b", "#f0c9e7"],
		colorModel: "lab",
		colors: {
			red: "#e13639",
			yellow: "#bd7f33",
			green: "#00878e",
			blue: "#3865da",
			purple: "#7630c8"
		},
		signalLightness: {
			onLight: .5,
			onDark: .5
		}
	},
	"Orange Boost": {
		neutral: ["#474b56", "#ff7c49"],
		colorModel: "lab",
		colors: {
			red: "#e32850",
			yellow: "#af7000",
			green: "#00974c",
			blue: "#2292cb",
			purple: "#d961d6"
		},
		signalLightness: {
			onLight: .27,
			onDark: .76
		}
	},
	"Faded Future": {
		neutral: ["#3c3d43", "#b2bdff"],
		colorModel: "lab",
		colors: {
			red: "#ff3200",
			yellow: "#987a1d",
			green: "#459700",
			blue: "#0073ff",
			purple: "#aa5dff"
		},
		signalLightness: {
			onLight: .36,
			onDark: .72
		}
	},
	"A Box of Macaroni": {
		neutral: ["#0d0086", "#ffc900"],
		colorModel: "lab",
		colors: {
			red: "#ff0034",
			yellow: "#8a6420",
			green: "#26b047",
			blue: "#6599ff",
			purple: "#d400ff"
		},
		contrast: 1.5,
		signalLightness: {
			onLight: .6,
			onDark: .6
		}
	},
	Sunset: {
		neutral: ["#242744", "#ffe173"],
		colorModel: "hcl",
		colors: {
			red: "#f20031",
			yellow: "#c16000",
			green: "#008d29",
			blue: "#12889d",
			purple: "#b555c8"
		},
		signalLightness: {
			onLight: .42,
			onDark: .58
		}
	},
	Astro: {
		neutral: [
			"#040816",
			"#ffb980",
			"#ffffff"
		],
		colorModel: "hcl",
		colors: {
			red: "#cb1c00",
			yellow: "#bd8f5a",
			green: "#02b984",
			blue: "#4f81a7",
			purple: "#b982d5"
		},
		signalLightness: {
			onLight: .42,
			onDark: .58
		}
	}
}, T = S;
function E(e, t) {
	return Object.fromEntries(T.map((n) => [`--huet-${n}`, e.step(t, n).hex]));
}
function D(e, { selector: t = ":root", ...r } = {}) {
	let i = s(e, r), a = {
		"color-scheme": d(i.background, i.dark, i.light) === i.light ? "dark" : "light",
		...n(i.tokensOn(i.root)),
		...E(i, i.root),
		"--huet-scrim": i.dark
	};
	return `${t} {\n${Object.entries(a).map(([e, t]) => `  ${e}: ${t};`).join("\n")}\n}\n`;
}
// src/core/solid.ts
var O = /* @__PURE__ */ new WeakMap();
function k(e, t) {
	let n = O.get(e);
	n || O.set(e, n = /* @__PURE__ */ new Map());
	let r = n.get(t);
	return r || n.set(t, r = s(e, { background: t })), r;
}
var A = (t, n, r) => {
	let i = e(t), a = e(n);
	return [
		0,
		1,
		2
	].map((e) => i[e] * r + a[e] * (1 - r));
}, te = (e, t) => Math.hypot(e[0] - t[0], e[1] - t[1], e[2] - t[2]);
function j(t, n, i, { theme: a = C, backgrounds: o = [1, 0] } = {}) {
	let s = o.map((e) => {
		let r = k(a, e);
		return {
			t: r,
			target: A(r.step(r.root, t, i).hex, r.root.hex, n / 100)
		};
	}), c = i === "white" ? void 0 : i, l = S[0], u = Infinity;
	for (let t of S) {
		let n = 0;
		for (let { t: i, target: a } of s) n += te(r(...e(i.step(i.root, t, c).hex)), r(...a));
		n < u - 1e-9 && ([l, u] = [t, n]);
	}
	return l;
}
function ne(e, t, n, r = {}) {
	if (!S.includes(e)) throw RangeError(`solidAmount: amount must be one of ${S.join(", ")}, got ${e}`);
	if (!(typeof t == "number" && t >= 0 && t <= 100)) throw RangeError(`solidAmount: opacity is a percentage from 0 to 100, as in huet-bg-20/50, got ${t}`);
	if (n !== void 0 && !m.includes(n)) throw RangeError(`solidAmount: ramp must be one of ${m.join(", ")} or undefined, got ${JSON.stringify(n)}`);
	if (r.backgrounds && !r.backgrounds.length) throw RangeError("solidAmount: backgrounds needs at least one background, such as [1, 0]");
	return j(e, t, n, r);
}
function M(e, t) {
	let { variants: n, base: r, important: i } = p(e), a = /^(.+)\/([^/]+)$/.exec(r), o = a && _(a[1]), s = a ? x(a[2]) : void 0;
	if (!o || s === void 0) return;
	if (t?.backgrounds && !t.backgrounds.length) throw RangeError("solidClass: backgrounds needs at least one background, such as [1, 0]");
	let c = j(o.amount, s, o.ramp, t), l = o.ramp && o.ramp !== "white" ? o.ramp + "-" : "";
	return `${n}huet-${(o.ownBackground ? "bg/" : "") + o.property}-${l}${c}${i ? "!" : ""}`;
}
function re(e, t) {
	let n = M(e, t);
	if (n === void 0) throw TypeError(`solidClass: expected a Huet color class with a numeric opacity modifier, such as "hover:huet-bg-20/50" or "huet-ring-red-60/[.4]", got ${JSON.stringify(e)}`);
	return n;
}
function N(e) {
	return v(e, M);
}
// src/core/dom.ts
var P = "[class*=\"huet-\"]", F = /* @__PURE__ */ new WeakSet(), I = /* @__PURE__ */ new WeakMap(), ie = [...f.map((e) => `data-huet-color-${e}`), "data-huet-state"], L = 256, R = (e, t, n) => e.step(t, n.amount, n.ramp), z = /* @__PURE__ */ new Map();
function ae(e) {
	let t = z.get(e);
	if (!t) {
		let n = [...new Set(e.split(/\s+/).filter(Boolean))].map(p), r = n.filter((e) => e.base.startsWith("huet-surface-") || _(e.base)?.property === "bg"), i = r.find((e) => !e.variants)?.base, a = [i, ...new Set(r.filter((e) => e.variants && e.base !== i && _(e.base)).map((e) => e.base))], o = process.env.NODE_ENV === "production" ? [] : N(e);
		t = {
			errors: o,
			surface: r.length > 0,
			states: a,
			keys: a.length > 1 && !o.length ? [-1, ...a.slice(1).map((e) => b(_(e)))] : void 0,
			colors: n.flatMap((e) => {
				let t = _(e.base);
				return t && t.property !== "bg" ? [{
					...e,
					spec: t
				}] : [];
			})
		}, z.size >= 4096 && z.clear(), z.set(e, t);
	}
	return t;
}
var oe = (e) => `max(0%, (1 - max(var(--huet-state) - ${e}, ${e} - var(--huet-state))) * 100%)`;
function se(e, t) {
	let n = t[0];
	for (let r = 1; r < t.length; r++) t[r] !== t[0] && (n = `color-mix(in srgb, ${t[r]} ${oe(e.keys[r])}, ${n})`);
	return n;
}
function ce(e, t, r = {}) {
	let i = r.background ?? 1, a = s(t, { background: i });
	if (F.has(e) || e.parentElement?.closest("[data-huet-root]") || e.querySelector("[data-huet-root]")) throw Error("Huet theme roots must be independent, non-overlapping trees");
	F.add(e);
	let o = e.getAttribute("data-huet-root");
	e.setAttribute("data-huet-root", "");
	let c = !1, l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new WeakMap(), f = (e, { values: t, markers: n }, r) => {
		let i = r ? d.get(e) : void 0;
		d.set(e, {
			values: t,
			markers: n
		});
		for (let t in i?.values) {
			e.style.getPropertyValue(t) !== i.values[t] && (i = void 0);
			break;
		}
		if (i) {
			let r = i.markers.size === n.size;
			if (r) {
				for (let e of n) if (!i.markers.has(e)) {
					r = !1;
					break;
				}
			}
			if (r) {
				let e = 0;
				for (let n in t) if (e++, !(n in i.values)) {
					r = !1;
					break;
				}
				if (r) {
					for (let t in i.values) if (e-- <= 0) {
						r = !1;
						break;
					}
				}
			}
			if (r) {
				for (let n in t) t[n] !== i.values[n] && e.style.setProperty(n, t[n]);
				return;
			}
		}
		let a = l.get(e);
		a || (I.get(e)?.(), a = /* @__PURE__ */ new Map(), l.set(e, a), I.set(e, () => p(e)));
		for (let [n, [r, i]] of a) n in t || (r ? e.style.setProperty(n, r, i) : e.style.removeProperty(n), a.delete(n));
		let o = u.get(e);
		o || u.set(e, o = /* @__PURE__ */ new Map());
		for (let t of ie) if (n.has(t)) o.has(t) || o.set(t, e.getAttribute(t)), e.setAttribute(t, "");
		else if (o.has(t)) {
			let n = o.get(t);
			n === null ? e.removeAttribute(t) : e.setAttribute(t, n), o.delete(t);
		}
		for (let [n, r] of Object.entries(t)) a.has(n) || a.set(n, [e.style.getPropertyValue(n), e.style.getPropertyPriority(n)]), e.style.getPropertyValue(n) !== r && e.style.setProperty(n, r);
	}, p = (e) => {
		if (l.has(e)) {
			for (let [t, [n, r]] of l.get(e) ?? []) n ? e.style.setProperty(t, n, r) : e.style.removeProperty(t);
			for (let [t, n] of u.get(e) ?? []) n === null ? e.removeAttribute(t) : e.setAttribute(t, n);
			u.delete(e), l.delete(e), I.delete(e), d.delete(e);
		}
	}, m = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), g, v = () => {
		m = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), g = void 0;
	}, y = (e, t) => {
		let n = m.get(e);
		n || m.set(e, n = /* @__PURE__ */ new Map());
		let r = n.get(t);
		return r || n.set(t, r = x(e, t)), r;
	}, b = (e, t, n) => {
		let r = h.get(e);
		r || h.set(e, r = /* @__PURE__ */ new Map());
		let i = r.get(t);
		return i === void 0 && r.set(t, i = R(a, e, n).hex), i;
	}, x = (e, t) => {
		let r = _(t), i = t.slice(13), o = r ? R(a, e, r) : a.derive(e, a.surface(e.full.hex, /^\d+$/.test(i) ? Number(i) : i)), s = {
			...n(a.tokensOn(o, e)),
			...E(a, o)
		};
		return {
			bg: o,
			tokens: r ? {
				...s,
				"--huet-foreground": a.step(o, 100).hex
			} : s
		};
	}, S = (t) => {
		throw e.setAttribute("data-huet-error", t), Error(t);
	}, C, w = () => {
		let t = [e, ...e.querySelectorAll(P)], n = t.map((e) => ae(e.getAttribute("class") ?? "")), r = [...new Set(n.flatMap((e) => e.errors))];
		r.length && S(r.join("\n"));
		let i = [], a = /* @__PURE__ */ new Map();
		return t.forEach((t, r) => {
			let o = n[r];
			if (t !== e && !o.surface && !o.colors.length) return;
			let s = t === e ? null : t.parentElement;
			for (; s && !a.has(s);) s = s.parentElement;
			(t === e || o.surface) && a.set(t, i.length), i.push({
				...o,
				el: t,
				parent: s ? a.get(s) : -1
			});
		}), i;
	}, T = (t = !1) => {
		if (c) return;
		t || (C = void 0);
		let r = C !== void 0, i = C ??= w(), o = /* @__PURE__ */ new Map(), s = (e) => {
			let t = o.get(e);
			return t || o.set(e, t = {
				values: {},
				markers: /* @__PURE__ */ new Set()
			}), t;
		}, u = 0, d = (e, t, n) => (e.forEach((r, i) => {
			let a = r.keys.length, o = t.length / a;
			t = Array.from({ length: o }, (c, l) => {
				let d = Array.from({ length: a }, (e, n) => t[n * o + l]), f = se(r, d);
				if (f === d[0] || r.el === n && i === e.length - 1) return f;
				let p = `--huet-s${u++}`;
				return s(r.el).values[p] = f, `var(${p})`;
			});
		}), t[0]), m = a.root;
		g ??= {
			...n(a.tokensOn(m)),
			...E(a, m)
		};
		let h = {
			dims: [],
			bg: [m],
			tokens: [g]
		}, _ = [];
		i.forEach(({ el: t, parent: n, surface: r, states: i, keys: a, colors: o }, c) => {
			let l = n < 0 ? h : _[n], u = l;
			if (t === e || r) {
				let e = a ? {
					el: t,
					keys: a
				} : void 0, n = [], r = [];
				l.bg.forEach((e, t) => {
					for (let a of i) {
						let i = a ? y(e, a) : {
							bg: e,
							tokens: l.tokens[t]
						};
						n.push(i.bg), r.push(i.tokens);
					}
				}), n.length > L && S(`Too many background states above "${t.getAttribute("class")}": ${n.length} combinations, at most ${L}. Each enclosing element with Tailwind variants on its Huet background multiplies them. Remove variants from some of those backgrounds.`), u = {
					dims: e ? [...l.dims, e] : l.dims,
					bg: n,
					tokens: r
				}, _[c] = u;
				let o = s(t);
				if (o.markers.add("data-huet-color-bg"), e && o.markers.add("data-huet-state"), !u.dims.length) Object.assign(o.values, r[0]);
				else for (let e of Object.keys(r[0])) o.values[e] = d(u.dims, r.map((t) => t[e]), t);
			}
			for (let { variants: e, base: n, spec: r } of o) {
				let i = s(t), a = r.ownBackground ? u : l, o = i.values[ee(n)] ??= a.dims.length ? d(a.dims, a.bg.map((e) => b(e, n, r)), t) : b(a.bg[0], n, r);
				r.property === "ring" && !r.ownBackground && (i.values["--huet-parent-background"] ??= d(l.dims, l.bg.map((e) => e.hex), t)), e || (i.values[`--huet-relative-${r.property}`] = o, r.property === "ring" && (i.values["--huet-relative-ring-offset"] = r.ownBackground ? "var(--huet-background)" : "var(--huet-parent-background)"), i.markers.add(`data-huet-color-${r.property}`));
			}
		}), s(e).values["--huet-scrim"] = a.dark, e.removeAttribute("data-huet-error");
		for (let [e, t] of o) f(e, t, r);
		for (let e of l.keys()) o.has(e) || p(e);
	}, D = (e) => !!e && e.includes("huet-"), O = (e) => {
		if (e.type === "attributes") return D(e.oldValue) || D(e.target.getAttribute("class"));
		for (let t of [e.addedNodes, e.removedNodes]) for (let e of t) if (e.nodeType === 1 && (e.matches(P) || e.querySelector(P))) return !0;
		return !1;
	}, k = e.ownerDocument.defaultView.MutationObserver, A = new k((e) => {
		e.some(O) && T();
	});
	try {
		T();
	} catch (t) {
		for (let e of l.keys()) p(e);
		throw e.removeAttribute("data-huet-error"), o === null ? e.removeAttribute("data-huet-root") : e.setAttribute("data-huet-root", o), F.delete(e), t;
	}
	return A.observe(e, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeFilter: ["class"],
		attributeOldValue: !0
	}), {
		update(e, t = {}) {
			if (c) throw Error("Cannot update a destroyed Huet mount");
			let n = t.background ?? i;
			a = s(e, { background: n }), i = n, v(), A.takeRecords().some(O) && (C = void 0), T(!0);
		},
		destroy() {
			if (!c) {
				c = !0, A.disconnect();
				for (let e of l.keys()) p(e);
				e.removeAttribute("data-huet-error"), o === null ? e.removeAttribute("data-huet-root") : e.setAttribute("data-huet-root", o), F.delete(e);
			}
		}
	};
}
// src/core/shiki.ts
var B = {
	foreground: "var(--huet-foreground)",
	background: "var(--huet-background)",
	comment: "var(--huet-muted)",
	keyword: "var(--huet-red)",
	function: "var(--huet-purple)",
	constant: "var(--huet-blue)",
	string: "color-mix(in oklab, var(--huet-blue) 55%, var(--huet-foreground))",
	variable: "var(--huet-yellow)",
	tag: "var(--huet-green)",
	punctuation: "var(--huet-muted)",
	invalid: "var(--huet-red)",
	inserted: "var(--huet-green)",
	deleted: "var(--huet-red)",
	changed: "var(--huet-yellow)"
}, V = (e) => `var(--huet-code-${e}, ${B[e]})`, H = {
	black: "var(--huet-muted)",
	red: "var(--huet-red)",
	green: "var(--huet-green)",
	yellow: "var(--huet-yellow)",
	blue: "var(--huet-blue)",
	magenta: "var(--huet-purple)",
	cyan: "color-mix(in oklab, var(--huet-blue), var(--huet-green))",
	white: "var(--huet-foreground)"
}, U = Object.keys(H).flatMap((e) => {
	let t = e[0].toUpperCase() + e.slice(1);
	return [`terminal.ansi${t}`, `terminal.ansiBright${t}`];
});
function W(e) {
	let t = {}, n = {};
	return U.forEach((r, i) => {
		let a = r.replace(/^terminal\.ansi(Bright)?/, "").toLowerCase(), o = `#ffff${(i + 1).toString(16).padStart(4, "0")}`;
		n[o] = e(r, a), t[r] = o;
	}), {
		colors: t,
		colorReplacements: n
	};
}
var G = (e) => `var(--huet-code-ansi-${e}, ${H[e]})`, le = [
	[[
		"comment",
		"punctuation.definition.comment",
		"string.comment"
	], "comment"],
	[[
		"constant",
		"entity.name.constant",
		"variable.other.constant",
		"variable.other.enummember",
		"variable.language"
	], "constant"],
	[["entity", "entity.name"], "function"],
	[["variable.parameter.function"], "foreground"],
	[["entity.name.tag"], "tag"],
	[[
		"keyword",
		"storage",
		"storage.type"
	], "keyword"],
	[[
		"storage.modifier.package",
		"storage.modifier.import",
		"storage.type.java"
	], "foreground"],
	[[
		"string",
		"punctuation.definition.string",
		"string punctuation.section.embedded source"
	], "string"],
	[["support", "meta.property-name"], "constant"],
	[["variable"], "variable"],
	[["variable.other"], "foreground"],
	[
		[
			"invalid.broken",
			"invalid.deprecated",
			"invalid.illegal",
			"invalid.unimplemented"
		],
		"invalid",
		"italic"
	],
	[["message.error"], "invalid"],
	[["string variable"], "constant"],
	[[
		"source.regexp",
		"string.regexp",
		"string.regexp.character-class",
		"string.regexp constant.character.escape",
		"string.regexp source.ruby.embedded",
		"string.regexp string.regexp.arbitrary-repitition"
	], "string"],
	[
		["string.regexp constant.character.escape"],
		"tag",
		"bold"
	],
	[[
		"support.constant",
		"support.variable",
		"meta.module-reference"
	], "constant"],
	[["punctuation.definition.list.begin.markdown"], "variable"],
	[
		["markup.heading", "markup.heading entity.name"],
		"constant",
		"bold"
	],
	[["markup.quote"], "tag"],
	[
		["markup.italic"],
		"foreground",
		"italic"
	],
	[
		["markup.bold"],
		"foreground",
		"bold"
	],
	[
		["markup.underline"],
		void 0,
		"underline"
	],
	[
		["markup.strikethrough"],
		void 0,
		"strikethrough"
	],
	[["markup.inline.raw"], "constant"],
	[[
		"markup.deleted",
		"meta.diff.header.from-file",
		"punctuation.definition.deleted"
	], "deleted"],
	[[
		"markup.inserted",
		"meta.diff.header.to-file",
		"punctuation.definition.inserted"
	], "inserted"],
	[["markup.changed", "punctuation.definition.changed"], "changed"],
	[["markup.ignored", "markup.untracked"], "comment"],
	[
		["meta.diff.range"],
		"function",
		"bold"
	],
	[["meta.diff.header"], "constant"],
	[
		["meta.separator"],
		"constant",
		"bold"
	],
	[["meta.output"], "constant"],
	[[
		"brackethighlighter.tag",
		"brackethighlighter.curly",
		"brackethighlighter.round",
		"brackethighlighter.square",
		"brackethighlighter.angle",
		"brackethighlighter.quote"
	], "punctuation"],
	[["brackethighlighter.unmatched"], "invalid"],
	[
		["constant.other.reference.link", "string.other.link"],
		"string",
		"underline"
	]
];
function ue({ name: e, from: t } = {}) {
	let n = W(t ? (e, n) => {
		let r = t.colors?.[e];
		return r ? X(r, t, `colors["${e}"]`) : G(n);
	} : (e, t) => G(t));
	return {
		name: e ?? t?.name ?? "huet",
		type: t?.type === "dark" ? "dark" : "light",
		fg: V("foreground"),
		bg: V("background"),
		colors: {
			"editor.foreground": V("foreground"),
			"editor.background": V("background"),
			...n.colors
		},
		colorReplacements: n.colorReplacements,
		tokenColors: t ? (t.tokenColors ?? t.settings ?? []).map(({ settings: e = {}, ...n }, r) => ({
			...n,
			settings: {
				...e,
				...e.foreground && { foreground: X(e.foreground, t, `tokenColors[${r}].foreground`) },
				...e.background && { background: _e(e.background, t, `tokenColors[${r}].background`) }
			}
		})) : le.map(([e, t, n]) => ({
			scope: e,
			settings: {
				...t && { foreground: V(t) },
				...n && { fontStyle: n }
			}
		}))
	};
}
var de = .03;
function K(e, n) {
	let r = /^#(?:([\da-f]{3})([\da-f])?|([\da-f]{6})([\da-f]{2})?)$/i.exec(e);
	if (!r) throw TypeError(`huetShikiTheme: from.${n} is "${e}"; only hex colors (#rgb, #rgba, #rrggbb, #rrggbbaa) can keep their hue`);
	let i = `#${r[1] ?? r[3]}`, [, a, o] = u(i), [, s, c] = t(i), l = r[2] ? r[2] + r[2] : r[4], d = l ? parseInt(l, 16) / 255 : 1;
	return {
		hex: i,
		gray: Math.hypot(a, o) < de,
		C: s,
		H: c,
		alpha: d
	};
}
var q = ({ C: e, H: t, alpha: n }) => `${he(e, t)} ${+t.toFixed(2)}${n < 1 ? ` / ${+n.toFixed(3)}` : ""}`, fe = [15, 85], pe = [
	15,
	30,
	45,
	60,
	75,
	90
], J = /* @__PURE__ */ new Map();
function me(e) {
	let t = Math.round(e * 100), n = J.get(t);
	if (n) return n;
	let r = 50, a = 0;
	for (let t = 1; t < 100; t++) {
		let n = i(t, e);
		n > a && ([r, a] = [t, n]);
	}
	let o = [.../* @__PURE__ */ new Set([
		0,
		...pe,
		r,
		100
	])].sort((e, t) => e - t).map((t) => [t, t === 0 || t === 100 ? 0 : i(t, e)]);
	return n = o.slice(1).map(([e, t], n) => {
		let [r, i] = o[n], a = (t - i) / (e - r);
		return [+a.toFixed(3), +(i - a * r).toFixed(2)];
	}), J.set(t, n), n;
}
function he(e, t) {
	let n = +e.toFixed(2), r = me(t).filter(([e, t]) => fe.some((r) => e * r + t < n));
	return r.length ? `min(${n}, ${r.map(([e, t]) => `l * ${e} ${t < 0 ? "-" : "+"} ${Math.abs(t)}`).join(", ")})` : `${n}`;
}
var Y = /^(?:inherit|initial|unset|currentcolor|transparent|var\(.+\))$/i;
function X(e, t, n) {
	if (Y.test(e)) return e;
	let r = K(e, n);
	if (!r.gray) return `lch(from var(--huet-code-lightness, var(--huet-muted)) l ${q(r)})`;
	let { fg: i, bg: a } = ge(t), o = K(a, "editor.background").hex;
	return l(o, r.hex) >= .8 * l(o, K(i, "editor.foreground").hex) ? V("foreground") : V("comment");
}
function ge(e) {
	let t = (e.tokenColors ?? e.settings ?? []).find((e) => !e.scope && !e.name)?.settings, n = e.type === "light";
	return {
		fg: e.fg ?? t?.foreground ?? e.colors?.["editor.foreground"] ?? (n ? "#333333" : "#bbbbbb"),
		bg: e.bg ?? t?.background ?? e.colors?.["editor.background"] ?? (n ? "#fffffe" : "#1e1e1e")
	};
}
function _e(e, t, n) {
	return Y.test(e) ? e : `lch(from ${V("background")} l ${q(K(e, n))})`;
}
var Z = {
	add: "huet-bg-green-20",
	remove: "huet-bg-red-20"
}, Q = (e) => {
	let t = e.properties?.class;
	return Array.isArray(t) ? t.map(String) : typeof t == "string" ? t.split(/\s+/).filter(Boolean) : [];
};
function $(e, t) {
	if (_(t)?.property !== "bg") throw TypeError(`huetShikiTransformer: ${e} must be a plain Huet background class like "huet-bg-5" or "huet-bg-green-10", got "${t}"`);
}
function ve({ surface: e = "huet-bg-5", lines: t = {} } = {}) {
	$("surface", e);
	let n = t === !1 ? {} : {
		...Z,
		...t
	};
	for (let [e, t] of Object.entries(n)) $(`lines.${e}`, t);
	let r = (e) => {
		let t = Q(e);
		if (t.includes("line")) {
			let r = [...new Set(t.flatMap((e) => n[e] ? [n[e]] : []))];
			if (r.length > 1) throw Error(`huetShikiTransformer: a line has classes for more than one row background (${r.join(", ")}); remove one notation`);
			r.length && (e.properties.class = [...t, r[0]].join(" "));
		} else e.children?.forEach(r);
	};
	return {
		name: "huet",
		pre(t) {
			t.properties.class = [...Q(t), e].join(" ");
		},
		root(e) {
			Object.keys(n).length && r(e);
		}
	};
}
export { S as amounts, H as ansiColors, c as checkTheme, g as classes, B as codeRoles, o as colorModels, Z as defaultLineSurfaces, a as hues, ue as huetShikiTheme, ve as huetShikiTransformer, y as isHuetClass, ce as mountTheme, h as scrimOpacities, ne as solidAmount, re as solidClass, D as themeCss, w as themes, N as validateClasses };

//# sourceMappingURL=index.js.map