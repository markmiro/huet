import { t as e } from "./rolldown-runtime-CGnMp29N.js";
import { o as t } from "./recolor-GkJ1Jg-O.js";
import { n, t as r } from "./selectors-BuFvPwLR.js";
import { t as i } from "./overlay-DtsxZXRW.js";
// src/core/iframes.ts
var a = /* @__PURE__ */ e({
	blendLayers: () => c,
	mountIframes: () => l
}), o = (e) => Math.min(1, Math.max(0, e)), s = (e) => `rgb(${e.map((e) => Math.round(o(e) * 255)).join(" ")})`;
function c(e, n = {}) {
	let r = t(e, n), i = r(0, 0, 0).map(o);
	return {
		multiply: s(r(1, 1, 1).map(o).map((e, t) => i[t] < 1 ? o((e - i[t]) / (1 - i[t])) : 1)),
		screen: s(i)
	};
}
function l(e, t, a = {}) {
	let { selector: o = r.iframes, hoverOriginal: s = !1, ...l } = a, u = l, d = c(t, u), f = n(t, u), p = !1, m = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Set(), g = (e) => {
		h.delete(e), m.has(e) || e.removeAttribute("data-huet-recolored");
	}, _ = (e) => {
		e.layers[0].style.background = d.multiply, e.layers[1].style.background = d.screen;
	}, v = (e) => {
		let t = ["multiply", "screen"].map((e) => {
			let t = document.createElement("div");
			return t.setAttribute("data-huet-iframe", e), t.style.mixBlendMode = e, t;
		}), n = {
			layer: i(e, t),
			layers: t,
			listeners: []
		};
		if (_(n), s) {
			let r = (e) => () => {
				for (let n of t) n.style.visibility = e ? "" : "hidden";
			};
			n.listeners.push(["pointerenter", r(!1)], ["pointerleave", r(!0)]);
			for (let [t, r] of n.listeners) e.addEventListener(t, r);
		}
		e.setAttribute("data-huet-recolored", ""), m.set(e, n);
	}, y = (e, t) => {
		for (let [n, r] of t.listeners) e.removeEventListener(n, r);
		t.layer.remove(), e.removeAttribute("data-huet-recolored"), m.delete(e);
	}, b = () => {
		if (p) return;
		let t = /* @__PURE__ */ new Set();
		e instanceof HTMLIFrameElement && e.matches(o) && t.add(e);
		for (let n of e.querySelectorAll(o)) n instanceof HTMLIFrameElement && t.add(n);
		for (let e of h) f && t.has(e) || g(e);
		for (let [e, n] of m) f || !t.has(e) ? y(e, n) : e.nextSibling !== n.layers[0] && n.layer.place();
		for (let e of t) f ? (h.add(e), e.setAttribute("data-huet-recolored", "original")) : m.has(e) || v(e);
	}, x = new MutationObserver(b);
	return b(), x.observe(e, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeFilter: ["data-huet-recolor"]
	}), {
		update(e, t) {
			if (p) throw Error("Cannot update a destroyed Huet iframe mount");
			t && (u = t), d = c(e, u);
			let r = f;
			f = n(e, u);
			for (let e of m.values()) _(e);
			f !== r && b();
		},
		destroy() {
			if (!p) {
				p = !0, x.disconnect();
				for (let [e, t] of m) y(e, t);
				for (let e of h) g(e);
			}
		}
	};
}
export { a as n, l as r, c as t };

//# sourceMappingURL=iframes-Dy88vUJK.js.map