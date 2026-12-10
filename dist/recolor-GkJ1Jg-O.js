import { S as e, d as t, g as n, i as r, t as i, v as a } from "./theme-BskoRHSA.js";
import { a as o, c as s, i as c, o as l, r as u, s as d } from "./selectors-BuFvPwLR.js";
// src/core/filters.ts
var f = (e) => Math.min(1, Math.max(0, e)), p = (e) => (t) => {
	let [n, r, i] = t;
	t[0] = f(e[0] * n + e[1] * r + e[2] * i), t[1] = f(e[3] * n + e[4] * r + e[5] * i), t[2] = f(e[6] * n + e[7] * r + e[8] * i);
}, m = (e, t) => (n) => {
	for (let r = 0; r < 3; r++) n[r] = f(e * n[r] + t);
}, h = (e) => [
	.213 + .787 * e,
	.715 - .715 * e,
	.072 - .072 * e,
	.213 - .213 * e,
	.715 + .285 * e,
	.072 - .072 * e,
	.213 - .213 * e,
	.715 - .715 * e,
	.072 + .928 * e
], g = {
	grayscale: (e) => {
		let t = 1 - Math.min(1, e);
		return p([
			.2126 + .7874 * t,
			.7152 - .7152 * t,
			.0722 - .0722 * t,
			.2126 - .2126 * t,
			.7152 + .2848 * t,
			.0722 - .0722 * t,
			.2126 - .2126 * t,
			.7152 - .7152 * t,
			.0722 + .9278 * t
		]);
	},
	sepia: (e) => {
		let t = 1 - Math.min(1, e);
		return p([
			.393 + .607 * t,
			.769 - .769 * t,
			.189 - .189 * t,
			.349 - .349 * t,
			.686 + .314 * t,
			.168 - .168 * t,
			.272 - .272 * t,
			.534 - .534 * t,
			.131 + .869 * t
		]);
	},
	saturate: (e) => p(h(e)),
	"hue-rotate": (e) => {
		let t = Math.cos(e * Math.PI / 180), n = Math.sin(e * Math.PI / 180);
		return p([
			.213 + t * .787 - n * .213,
			.715 - t * .715 - n * .715,
			.072 - t * .072 + n * .928,
			.213 - t * .213 + n * .143,
			.715 + t * .285 + n * .14,
			.072 - t * .072 - n * .283,
			.213 - t * .213 - n * .787,
			.715 - t * .715 + n * .715,
			.072 + t * .928 + n * .072
		]);
	},
	invert: (e) => m(1 - 2 * Math.min(1, e), Math.min(1, e)),
	brightness: (e) => m(e, 0),
	contrast: (e) => m(e, .5 - .5 * e)
};
function _(e) {
	let t = [], n = /([a-z-]+)\(/gi, r;
	for (; r = n.exec(e);) {
		let i = 1, a = n.lastIndex;
		for (; a < e.length && i; a++) e[a] === "(" ? i++ : e[a] === ")" && i--;
		t.push({
			name: r[1].toLowerCase(),
			args: e.slice(n.lastIndex, a - 1).trim(),
			text: e.slice(r.index, a)
		}), n.lastIndex = a;
	}
	return t;
}
function v(e, t) {
	let n = parseFloat(t);
	return e === "hue-rotate" ? t ? t.endsWith("grad") ? n * .9 : t.endsWith("rad") ? n * 180 / Math.PI : t.endsWith("turn") ? n * 360 : n : 0 : t ? t.endsWith("%") ? n / 100 : n : 1;
}
var y = (e) => _(e).some(({ name: e }) => e in g);
function b(e) {
	let t = [], n = [];
	for (let { name: r, args: i, text: a } of _(e)) {
		let e = g[r];
		e ? t.push(e(v(r, i))) : n.push(a);
	}
	return {
		apply: t.length ? (e, n, r) => {
			let i = [
				e,
				n,
				r
			];
			for (let e of t) e(i);
			return i;
		} : null,
		rest: n.join(" ") || "none"
	};
}
function x(e) {
	let t = w.get(e);
	if (!t) return getComputedStyle(e).filter;
	let { style: n } = e;
	n.setProperty("filter", t.value, t.priority);
	let r = getComputedStyle(e).filter;
	return n.setProperty("filter", t.written, "important"), r;
}
function S(e, t) {
	let n = [], r = [];
	for (let i = e; i; i = i.parentElement) {
		let a = x(i);
		a !== "none" && y(a) && (i === e || t(i) || C(i, t) ? n : r).push({
			el: i,
			filter: a
		});
	}
	return {
		folded: n,
		stuck: r,
		key: n.map(({ filter: e }) => e).join(" ")
	};
}
function C(e, t) {
	let n = !1;
	for (let r of e.childNodes) if (r.nodeType === Node.TEXT_NODE) {
		if (r.textContent.trim()) return !1;
	} else if (r instanceof Element) {
		if (t(r)) n = !0;
		else if (getComputedStyle(r).display === "none") continue;
		else if (C(r, t)) n = !0;
		else return !1;
	}
	return n;
}
var w = /* @__PURE__ */ new Map();
function T(e, t, n) {
	let r = b(n).rest, i = w.get(e);
	if (!i) {
		let t = e.style;
		w.set(e, i = {
			value: t.getPropertyValue("filter"),
			priority: t.getPropertyPriority("filter"),
			attribute: e.getAttribute("style"),
			cssText: t.cssText,
			written: r,
			holders: /* @__PURE__ */ new Set()
		});
	}
	i.holders.add(t), i.written = r, e.style.setProperty("filter", r, "important");
}
function E(e, t) {
	let n = w.get(e);
	if (!n || !n.holders.delete(t) || n.holders.size) return;
	w.delete(e);
	let r = e.style;
	r.getPropertyValue("filter") === n.written && (n.value ? r.setProperty("filter", n.value, n.priority) : r.removeProperty("filter"), r.cssText === n.cssText && (n.attribute === null ? e.removeAttribute("style") : e.setAttribute("style", n.attribute)));
}
function D(e) {
	let t = e.id ? `#${e.id}` : "", n = e.getAttribute("class")?.trim(), r = n ? `.${n.split(/\s+/).join(".")}` : "";
	return `<${e.tagName.toLowerCase()}${t}${r}>`;
}
function O(e, t, n) {
	for (let { el: r, filter: i } of n) {
		let n = e.get(t);
		n || e.set(t, n = /* @__PURE__ */ new Set()), !n.has(r) && (n.add(r), reportError(/* @__PURE__ */ Error(`Huet recolored ${D(t)}, but its ancestor ${D(r)} has \`filter: ${i}\`, which recolors it again after Huet. Huet can't lift that filter, since the ancestor also shows other content. Move the filter onto the image or SVG (or a wrapper around only it), or remove it.`)));
	}
}
// src/core/recolor.ts
function k([e, t, i], a = c) {
	let { t: s, i0: l, i1: d, w0: f, w1: p } = u(o(a))(n(e, t, i)), m = {};
	return f > 1e-6 && (m[r[l]] = f), p > 1e-6 && (m[r[d]] = (m[r[d]] ?? 0) + p), {
		t: s,
		weights: m
	};
}
function A(n, r = {}, a = "images") {
	i(n);
	let { strength: f, tint: p } = d(n, a);
	r.source && i(r.source);
	let m = r.filter ? b(r.filter).apply : null, h, g;
	return Object.assign((e, t, i) => (h ??= l(n, r, a, m))(e, t, i), { lut: (e) => (g ??= _())(e) });
	function _() {
		let i = o(n), a = u(o(r.source ?? c)), { low: l, high: d } = i;
		return (n) => {
			let o = M(r, n, a, m), c = new Float32Array(n ** 3 * 3);
			for (let n = 0, a = 0; a < c.length; n++, a += 3) {
				let u = o.t[n], m = o.i0[n], h = o.i1[n], g = o.w0[n], _ = o.w1[n], v = r.invert ? 1 - u : u, y = p + (1 - p) * Math.max(0, 1 - g - _), b = t(l + v * (d - l)), x = 1 / Math.max(s(b), 1e-6), [S, C] = i.neutralAt(v), w = y * S + x * (g * i.a[m] + _ * i.a[h]), T = y * C + x * (g * i.b[m] + _ * i.b[h]);
				if (f === 1) e(c, a, b, w, T);
				else {
					let t = o.lab[a], n = o.lab[a + 1], r = o.lab[a + 2];
					e(c, a, t + (b - t) * f, n + (w - n) * f, r + (T - r) * f);
				}
			}
			return c;
		};
	}
}
var j = /* @__PURE__ */ new Map();
function M(e, t, r, i) {
	let a = JSON.stringify([
		e.source ?? null,
		e.filter ?? "",
		t
	]), o = j.get(a);
	if (o) return o;
	let s = t ** 3;
	o = {
		lab: new Float64Array(s * 3),
		t: new Float64Array(s),
		i0: new Uint8Array(s),
		i1: new Uint8Array(s),
		w0: new Float64Array(s),
		w1: new Float64Array(s)
	};
	let c = 0;
	for (let e = 0; e < t; e++) for (let a = 0; a < t; a++) for (let s = 0; s < t; s++, c++) {
		let [l, u, d] = [
			s / (t - 1),
			a / (t - 1),
			e / (t - 1)
		];
		i && ([l, u, d] = i(l, u, d));
		let f = n(l, u, d), { t: p, i0: m, i1: h, w0: g, w1: _ } = r(f);
		o.lab.set(f, c * 3), o.t[c] = p, o.i0[c] = m, o.i1[c] = h, o.w0[c] = g, o.w1[c] = _;
	}
	return j.size >= 16 && j.clear(), j.set(a, o), o;
}
function N(e, n, i) {
	let { low: s, high: c, neutralAt: l, a: u, b: d } = o(e), f = i ? r.indexOf(i) : -1, [p, m] = l(n);
	return a([
		t(s + n * (c - s)),
		p + (f >= 0 ? u[f] : 0),
		m + (f >= 0 ? d[f] : 0)
	]);
}
function P(e, t = 33) {
	let n = new Float32Array(t ** 3 * 3), r = 0;
	for (let i = 0; i < t; i++) for (let a = 0; a < t; a++) for (let o = 0; o < t; o++) {
		let s = e(o / (t - 1), a / (t - 1), i / (t - 1));
		n[r++] = s[0], n[r++] = s[1], n[r++] = s[2];
	}
	return n;
}
function F(e, t, n) {
	let r = /* @__PURE__ */ new Int32Array(256), i = /* @__PURE__ */ new Float32Array(256);
	for (let e = 0; e < 256; e++) {
		let t = e / 255 * (n - 1);
		r[e] = Math.min(n - 2, Math.floor(t)), i[e] = t - r[e];
	}
	let a = n * 3, o = n * n * 3;
	for (let n = 0; n < e.length; n += 4) {
		let s = e[n], c = e[n + 1], l = e[n + 2], u = i[s], d = i[c], f = i[l], p = r[s] * 3 + r[c] * a + r[l] * o;
		for (let r = 0; r < 3; r++) {
			let i = p + r, s = t[i] + (t[i + 3] - t[i]) * u, c = t[i + a] + (t[i + a + 3] - t[i + a]) * u, l = t[i + o] + (t[i + o + 3] - t[i + o]) * u, m = t[i + a + o] + (t[i + a + o + 3] - t[i + a + o]) * u, h = s + (c - s) * d, g = l + (m - l) * d;
			e[n + r] = (h + (g - h) * f) * 255;
		}
	}
}
function I(e, t) {
	for (let n = 0; n < e.length; n += 4) {
		let r = t(e[n] / 255, e[n + 1] / 255, e[n + 2] / 255);
		e[n] = r[0] * 255, e[n + 1] = r[1] * 255, e[n + 2] = r[2] * 255;
	}
}
function L(e, t, n = "Huet theme") {
	let r = [`TITLE "${n.replace(/"/g, "'")}"`, `LUT_3D_SIZE ${t}`];
	for (let t = 0; t < e.length; t += 3) r.push(`${e[t].toFixed(6)} ${e[t + 1].toFixed(6)} ${e[t + 2].toFixed(6)}`);
	return r.join("\n") + "\n";
}
export { N as a, b as c, S as d, T as f, k as i, D as l, O as m, I as n, A as o, x as p, P as r, L as s, F as t, E as u };

//# sourceMappingURL=recolor-GkJ1Jg-O.js.map