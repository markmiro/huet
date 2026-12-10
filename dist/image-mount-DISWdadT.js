import { t as e } from "./rolldown-runtime-CGnMp29N.js";
import { r as t } from "./raster-t10QA1dj.js";
import { c as n, d as r, f as i, m as a, o, p as s, u as c } from "./recolor-GkJ1Jg-O.js";
import { n as l, t as u } from "./selectors-BuFvPwLR.js";
import { t as d } from "./overlay-DtsxZXRW.js";
// src/core/image-mount.ts
var f = /* @__PURE__ */ e({ mountImages: () => _ });
function p(e, t) {
	if (t >= 1) return;
	let n = e.getContext("2d");
	n.save(), n.globalCompositeOperation = "destination-in", n.fillStyle = `rgba(0, 0, 0, ${t})`, n.fillRect(0, 0, e.width, e.height), n.restore();
}
var m = (e, t) => l(e, t) && !((e.contrast ?? 1) < 1), h = "-100000px -100000px", g = [
	"object-fit",
	"object-position",
	"opacity",
	"image-rendering",
	"visibility"
];
function _(e, l, f = {}) {
	let { selector: _ = u.images, hoverOriginal: v = !1, readableUrl: y, ...b } = f, x = l, S = b, C = 0, w, T = m(l, b), E = !1;
	o(l, b);
	let D = /* @__PURE__ */ new Map(), O = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Set(), A = /* @__PURE__ */ new Map(), j = /* @__PURE__ */ new WeakMap(), M = (e) => D.has(e) || O.has(e), N = /* @__PURE__ */ new Set(), P = (e, t) => {
		let n = `${t} ${e}`, r = A.get(n);
		if (!r) {
			let i = new Image();
			i.crossOrigin = t, i.src = e, A.set(n, r = i.decode().then(() => i)), r.catch(() => A.delete(n));
		}
		return r;
	}, F = (e, t, n, r) => {
		let i = t.saved.get(n);
		if (r === void 0) {
			if (!i) return;
			t.saved.delete(n), i[0] ? e.style.setProperty(n, i[0], i[1]) : e.style.removeProperty(n);
		} else i || t.saved.set(n, [e.style.getPropertyValue(n), e.style.getPropertyPriority(n)]), (e.style.getPropertyValue(n) !== r || e.style.getPropertyPriority(n) !== "important") && e.style.setProperty(n, r, "important");
	}, I = (e, t) => {
		let { canvas: n } = t;
		if (!n) return;
		let r = [...t.saved.keys()].map((t) => [t, e.style.getPropertyValue(t)]);
		for (let [n, [r, i]] of t.saved) r ? e.style.setProperty(n, r, i) : e.style.removeProperty(n);
		let i = getComputedStyle(e);
		for (let e of g) (e !== "visibility" || n.style.visibility !== "hidden" || R(t)) && n.style.setProperty(e, i.getPropertyValue(e));
		n.style.filter = t.filter;
		for (let [t, n] of r) e.style.setProperty(t, n, "important");
	}, L = (e, t) => {
		let n = document.createElement("canvas");
		return n.setAttribute("data-huet-image", ""), O.set(n, e), t.canvas = n, t.layer = d(e, [n]), I(e, t), n;
	}, R = (e) => !!e.canvas && e.ready && !e.failed && !e.hovering, z = (e, t) => {
		for (let { el: n, filter: r } of e.filters) t ? i(n, e, r) : c(n, e);
	}, B = (e, t) => {
		let { canvas: n } = t, r = R(t);
		z(t, r), n && (r ? (n.style.visibility === "hidden" && I(e, t), e.nextSibling !== n && t.layer.place()) : n.style.visibility = "hidden"), r ? F(e, t, "object-position", h) : F(e, t, "object-position"), t.ready || t.failed || t.holding ? F(e, t, "visibility") : F(e, t, "visibility", "hidden"), t.failed || t.holding && !t.ready ? e.setAttribute("data-huet-recolored", "original") : t.ready ? e.setAttribute("data-huet-recolored", "") : e.removeAttribute("data-huet-recolored");
	}, V = (e, t) => {
		t.failed = !0, t.ready = !1, B(e, t);
	}, H = (e, t) => {
		for (let [n, r] of t.listeners) e.removeEventListener(n, r);
		z(t, !1), t.canvas && (t.layer.remove(), O.delete(t.canvas)), q.unobserve(e);
		for (let n of [...t.saved.keys()]) F(e, t, n);
		e.removeAttribute("data-huet-recolored"), D.delete(e);
	}, U = (e, i) => {
		try {
			let o = i.canvas ?? L(e, i), { folded: c, stuck: l } = r(e, M);
			a(j, e, l), z(i, !1);
			let u = c.find(({ el: t }) => t === e);
			i.filters = c.filter(({ el: t }) => t !== e), i.filter = u ? n(u.filter).rest : s(e);
			let d = c.map(({ filter: e }) => e).join(" ");
			t(i.image, x, d ? {
				...S,
				filter: d
			} : S, o), p(o, x.contrast ?? 1), i.drawn = C, i.ready = !0, i.holding = !1, I(e, i), B(e, i);
		} catch {
			V(e, i);
		}
	}, W = (e) => e.image && !e.failed && e.drawn !== C, G = (e = !1) => {
		w = void 0;
		for (let [t, n] of D) W(n) && (e || n.near) && U(t, n);
	}, K = () => {
		E || w !== void 0 || (w = requestAnimationFrame(() => G()));
	}, q = new IntersectionObserver((e) => {
		for (let { target: t, isIntersecting: n } of e) {
			let e = D.get(t);
			e && (e.near = n, n && W(e) && K());
		}
	}, { rootMargin: "100% 0px" }), J = (e) => {
		N.add(e), e.finally(() => N.delete(e));
	}, Y = (e, t) => {
		let n = {
			ready: !1,
			drawn: -1,
			failed: !1,
			hovering: !1,
			holding: t,
			near: !1,
			generation: 0,
			saved: /* @__PURE__ */ new Map(),
			filters: [],
			filter: "none",
			listeners: []
		};
		if (D.set(e, n), v) {
			let t = (t) => () => {
				n.hovering = t, B(e, n);
			};
			n.listeners.push(["pointerenter", t(!0)], ["pointerleave", t(!1)]);
			for (let [t, r] of n.listeners) e.addEventListener(t, r);
		}
		q.observe(e), X(e, n);
	}, X = (e, t) => {
		let n = ++t.generation;
		t.image = void 0, t.ready = t.failed = !1, B(e, t);
		let r = async () => {
			if (D.get(e) !== t || n !== t.generation) return;
			let r = (e.srcset ? e.currentSrc : "") || e.src, i = r && (y ? y(r) : r);
			if (!i) return V(e, t);
			try {
				let a = await P(i, i === r ? e.crossOrigin : "anonymous");
				if (D.get(e) !== t || n !== t.generation) return;
				t.image = a, t.drawn = -1, K();
			} catch {
				D.get(e) === t && n === t.generation && V(e, t);
			}
		};
		J(e.complete ? r() : new Promise((i) => {
			e.addEventListener("load", () => i(r()), { once: !0 }), e.addEventListener("error", () => i(D.get(e) === t && n === t.generation ? V(e, t) : void 0), { once: !0 });
		}));
	}, Z = () => {
		if (E) return;
		let t = /* @__PURE__ */ new Set();
		e instanceof HTMLImageElement && e.matches(_) && t.add(e);
		for (let n of e.querySelectorAll(_)) n instanceof HTMLImageElement && t.add(n);
		let n = new Set(k);
		for (let e of k) T && t.has(e) || (k.delete(e), e.removeAttribute("data-huet-recolored"));
		for (let [e, n] of D) T || !t.has(e) ? H(e, n) : n.canvas && e.nextSibling !== n.canvas && n.layer.place();
		for (let e of t) T ? (k.add(e), e.setAttribute("data-huet-recolored", "original")) : D.has(e) || Y(e, n.has(e));
	}, Q = new MutationObserver((e) => {
		for (let { type: t, target: n, attributeName: r } of e) {
			if (t !== "attributes" || !(n instanceof HTMLImageElement)) continue;
			let e = D.get(n);
			e && (r === "class" ? (I(n, e), e.layer?.place(), e.image && !e.failed && (e.drawn = -1, K())) : r !== "data-huet-recolor" && (e.holding = !1, X(n, e)));
		}
		Z();
	});
	return Z(), Q.observe(e, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeFilter: [
			"src",
			"srcset",
			"sizes",
			"class",
			"data-huet-recolor"
		]
	}), {
		update(e, t) {
			if (E) throw Error("Cannot update a destroyed Huet image mount");
			o(e, t ?? S), x = e, t && (S = t), C++;
			let n = T;
			T = m(e, S), T !== n && Z(), K();
		},
		async ready() {
			do
				await Promise.all(N), E || G(!0);
			while (N.size);
		},
		destroy() {
			if (!E) {
				E = !0, w !== void 0 && cancelAnimationFrame(w), Q.disconnect(), q.disconnect();
				for (let [e, t] of D) H(e, t);
				for (let e of k) e.removeAttribute("data-huet-recolored");
				k.clear(), N = /* @__PURE__ */ new Set();
			}
		}
	};
}
export { _ as n, f as t };

//# sourceMappingURL=image-mount-DISWdadT.js.map