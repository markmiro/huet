import { c as e, f as t, l as n, s as r, u as i, x as a } from "./theme-BskoRHSA.js";
import o from "chroma-js";
// src/core/ramp.ts
var s = (e, t, n) => e + (t - e) * n;
function c(e, n, r = []) {
	[e, n] = [o(e).hex(), o(n).hex()];
	let [i, ...c] = a(e), [l, ...u] = a(n), d = r.map((e) => a(o(e).hex())).filter(([e]) => e > i && e < l).sort((e, t) => e[0] - t[0]), f = (e) => {
		let t = (e, t, n) => [s(e[1], t[0], n), s(e[2], t[1], n)];
		if (!d.length) return t([i, ...c], u, (e - i) / (l - i));
		let n = d[0], r = d[d.length - 1];
		if (e <= n[0]) return t(n, c, ((n[0] - e) / (n[0] - i)) ** 3);
		if (e >= r[0]) return t(r, u, ((e - r[0]) / (l - r[0])) ** 3);
		let a = d.findIndex(([t]) => t >= e), [o, f] = [d[a - 1], d[a]];
		return t(o, [f[1], f[2]], (e - o[0]) / (f[0] - o[0]));
	}, p = (r) => r > i ? r >= l ? n : t([r, ...f(r)]) : e;
	return Object.assign((e) => p(s(i, l, e)), {
		at: p,
		stops: Object.freeze([
			e,
			...d.map((e) => t(e)),
			n
		])
	});
}
export { i as contrast, n as fade, c as rampThrough, r as resolveTheme, e as themeVariables };

//# sourceMappingURL=internal.js.map