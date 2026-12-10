import { a as e, d as t, g as n, i as r, m as i, o as a, p as o, r as s, t as c, v as l, x as u } from "./theme-BskoRHSA.js";
// src/core/mapping.ts
var d = { neutral: ["#000000", "#ffffff"] }, f = (e) => e < .20689655172413793 ? (e / i) ** 2 : 1, p = /* @__PURE__ */ new Map();
function m(t) {
	c(t);
	let n = JSON.stringify([
		t.neutral,
		t.colorModel,
		t.colors
	]), i = p.get(n);
	if (i) return i;
	let { colors: l } = t, { ramp: d } = e(a(t)), f = /* @__PURE__ */ new Float64Array(257), m = /* @__PURE__ */ new Float64Array(257), h = /* @__PURE__ */ new Float64Array(257);
	for (let e = 0; e < 257; e++) {
		let [t, n, r] = u(d(e / 256));
		f[e] = Math.max(o(t), e ? f[e - 1] : 0), m[e] = n, h[e] = r;
	}
	let g = f[0], _ = f[256], v = [0, 0], y = (e) => {
		let t = g + e * (_ - g), n = 0, r = 256;
		if (t <= g) r = 0;
		else if (t >= _) n = 256;
		else for (; r - n > 1;) {
			let e = n + r >> 1;
			f[e] < t ? n = e : r = e;
		}
		let i = f[r] > f[n] ? (t - f[n]) / (f[r] - f[n]) : 0;
		return v[0] = m[n] + i * (m[r] - m[n]), v[1] = h[n] + i * (h[r] - h[n]), v;
	}, b = r.map((e) => u(l?.[e] ?? s[e]));
	return i = {
		low: g,
		high: _,
		neutralAt: y,
		a: Float64Array.from(b, (e) => e[1]),
		b: Float64Array.from(b, (e) => e[2])
	}, p.size >= 64 && p.clear(), p.set(n, i), i;
}
function h(e) {
	let t = r.length, n = (t) => Math.atan2(e.b[t], e.a[t]), i = Array.from({ length: t }, (e, t) => t).sort((e, t) => n(e) - n(t)), a = i.map((n, r) => {
		let a = i[(r + 1) % t], [o, s, c, l] = [
			e.a[n],
			e.b[n],
			e.a[a],
			e.b[a]
		], u = o * l - c * s;
		return {
			i0: n,
			i1: a,
			det: u,
			m: [
				l / u,
				-c / u,
				-s / u,
				o / u
			]
		};
	}), { low: s, high: c } = e, l = c - s || 1, u = {
		t: 0,
		i0: 0,
		i1: 0,
		w0: 0,
		w1: 0
	};
	return ([n, r, i]) => {
		let c = (o(n) - s) / l, [d, p] = e.neutralAt(c), m = f(n), h = (r - d) * m, g = (i - p) * m;
		if (u.t = c, u.w0 = u.w1 = 0, h * h + g * g < 1e-10) return u;
		for (let { i0: e, i1: t, det: n, m: r } of a) {
			if (n <= 1e-12) continue;
			let i = r[0] * h + r[1] * g, a = r[2] * h + r[3] * g;
			if (i >= -1e-9 && a >= -1e-9) return Object.assign(u, {
				i0: e,
				i1: t,
				w0: Math.max(0, i),
				w1: Math.max(0, a)
			}), u;
		}
		let _ = -Infinity;
		for (let n = 0; n < t; n++) {
			let t = e.a[n] ** 2 + e.b[n] ** 2, r = (h * e.a[n] + g * e.b[n]) / (t || 1), i = r * Math.sqrt(t);
			i > _ && (Object.assign(u, {
				i0: n,
				i1: n,
				w0: Math.max(0, r),
				w1: 0
			}), _ = i);
		}
		return u;
	};
}
function g(e, t) {
	let n = e[t]?.strength ?? 1, r = e[t]?.tint ?? 1;
	if (!(n >= 0 && n <= 1)) throw RangeError("strength must be between 0 and 1");
	if (!(r >= 0 && r <= 1)) throw RangeError("tint must be between 0 and 1");
	return {
		strength: n,
		tint: r
	};
}
function _(e, r, i, a = null) {
	let { strength: o, tint: s } = g(e, i), c = m(e), u = h(m(r.source ?? d)), { low: p, high: _ } = c;
	return (e, i, d) => {
		a && ([e, i, d] = a(e, i, d));
		let m = n(e, i, d), { t: h, i0: g, i1: v, w0: y, w1: b } = u(m), x = r.invert ? 1 - h : h, S = s + (1 - s) * Math.max(0, 1 - y - b), C = t(p + x * (_ - p)), w = 1 / Math.max(f(C), 1e-6), [T, E] = c.neutralAt(x), D = [
			C,
			S * T + w * (y * c.a[g] + b * c.a[v]),
			S * E + w * (y * c.b[g] + b * c.b[v])
		];
		return l(o === 1 ? D : m.map((e, t) => e + (D[t] - e) * o));
	};
}
var v = /* @__PURE__ */ new Map();
function y(e, t = {}, n = "images") {
	if (t.invert) return !1;
	let r = e[n];
	if (r?.strength === 0) return c(e), !0;
	let i = JSON.stringify([
		e.neutral,
		e.colorModel,
		e.colors,
		r,
		t.source ?? null
	]), a = v.get(i);
	if (a === void 0) {
		let r = _(e, { source: t.source }, n);
		a = !0;
		search: for (let e = 0; e < 9; e++) for (let t = 0; t < 9; t++) for (let n = 0; n < 9; n++) {
			let i = [
				e / 8,
				t / 8,
				n / 8
			];
			if (r(i[0], i[1], i[2]).some((e, t) => Math.abs(Math.min(1, Math.max(0, e)) - i[t]) > .5 / 255)) {
				a = !1;
				break search;
			}
		}
		v.size >= 64 && v.clear(), v.set(i, a);
	}
	return a;
}
// src/core/selectors.ts
var b = {
	images: "img[data-huet-recolor], [data-huet-recolor] img",
	svgs: "svg[data-huet-recolor], [data-huet-recolor] svg",
	videos: "video[data-huet-recolor], [data-huet-recolor] video",
	iframes: "iframe[data-huet-recolor], [data-huet-recolor] iframe"
};
export { m as a, f as c, d as i, y as n, _ as o, h as r, g as s, b as t };

//# sourceMappingURL=selectors-BuFvPwLR.js.map