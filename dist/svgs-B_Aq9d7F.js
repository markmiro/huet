import { t as e } from "./rolldown-runtime-CGnMp29N.js";
import { r as t } from "./raster-t10QA1dj.js";
import { d as n, f as r, l as i, m as a, o, u as s } from "./recolor-GkJ1Jg-O.js";
import { n as c, t as l } from "./selectors-BuFvPwLR.js";
// src/core/svgs.ts
var u = /* @__PURE__ */ e({ mountSvgs: () => b }), d = /currentcolor|var\(|context-(?:fill|stroke)/i, f = /^\s*(?:inherit|unset)\s*$/i, p = /* @__PURE__ */ new Set([
	"fill",
	"stroke",
	"stop-color",
	"style",
	"class",
	"href"
]), m = /* @__PURE__ */ new WeakMap();
function h(e) {
	let t;
	try {
		t = e.cssRules;
	} catch {
		return [];
	}
	let n = m.get(e);
	if (n?.size === t.length) return n.rules;
	let r = [], i = (e, t) => {
		for (let n of e) if (n instanceof CSSStyleRule) for (let e of [
			"fill",
			"stroke",
			"stop-color"
		]) {
			let i = n.style.getPropertyValue(e);
			i && r.push({
				selector: n.selectorText,
				paint: e,
				value: i,
				important: n.style.getPropertyPriority(e) === "important",
				media: t
			});
		}
		else n instanceof CSSMediaRule ? i(n.cssRules, [...t, matchMedia(n.media.mediaText)]) : n instanceof CSSSupportsRule ? CSS.supports(n.conditionText) && i(n.cssRules, t) : n instanceof CSSGroupingRule && n.constructor.name !== "CSSStartingStyleRule" && i(n.cssRules, t);
	};
	return i(t, []), m.set(e, {
		size: t.length,
		rules: r
	}), r;
}
var g = (e, t) => {
	try {
		return e.matches(t);
	} catch {
		return !1;
	}
}, _;
function v(e) {
	let t = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+)(%?))?\s*\)$/i.exec(e);
	if (t) {
		let e = t[4] === void 0 ? 1 : Number(t[4]) / (t[5] ? 100 : 1);
		return [
			Number(t[1]),
			Number(t[2]),
			Number(t[3]),
			e
		];
	}
	if (!/^(?:oklch|oklab|lch|lab|hwb|hsla?|color)\(/i.test(e)) return null;
	if (!_) {
		let e = document.createElement("canvas");
		e.width = e.height = 1, _ = e.getContext("2d", { willReadFrequently: !0 });
	}
	_.clearRect(0, 0, 1, 1), _.fillStyle = "transparent", _.fillStyle = e, _.fillRect(0, 0, 1, 1);
	let [n, r, i, a] = _.getImageData(0, 0, 1, 1).data;
	return [
		n,
		r,
		i,
		a / 255
	];
}
var y = (e, t) => c(e, t, "svgs") && !((e.contrast ?? 1) < 1);
function b(e, c, u = {}) {
	let { selector: m = l.svgs, ..._ } = u, b = _, x = c, S = /* @__PURE__ */ new Map(), C = !1, w = /* @__PURE__ */ new Map(), T = /* @__PURE__ */ new Map(), E, D = !1, O = /* @__PURE__ */ new Map(), k = [], A = {}, j = /* @__PURE__ */ new WeakMap(), M = /* @__PURE__ */ new Set(), N = /* @__PURE__ */ new WeakMap(), P = /* @__PURE__ */ new Set();
	o(c, b, "svgs"), C = y(c, b);
	let F = /* @__PURE__ */ new Set(), I = (e, { hadStyle: t, paints: n }) => {
		for (let [t, { via: r, value: i, priority: a, written: o }] of n) if (r === "attribute") {
			if (e.getAttribute(t) !== o) continue;
			i === null ? e.removeAttribute(t) : e.setAttribute(t, i);
		} else e.style.getPropertyValue(t) === o && (i ? e.style.setProperty(t, i, a) : e.style.removeProperty(t));
		!t && e.getAttribute("style") === "" && e.removeAttribute("style");
	}, L = (e) => {
		let t = S.get(e);
		return t || S.set(e, t = o(x, e ? {
			...b,
			filter: e
		} : b, "svgs")), t;
	}, R = ([e, t, n, r], i) => {
		let a = `${i}|${e} ${t} ${n} ${r}`, o = w.get(a);
		if (!o) {
			let s = L(i)(e / 255, t / 255, n / 255).map((e) => Math.round(Math.min(1, Math.max(0, e)) * 255));
			o = r === 1 ? `rgb(${s.join(", ")})` : `rgba(${s.join(", ")}, ${r})`, w.set(a, o);
		}
		return o;
	}, z = () => {
		if (E !== void 0 && cancelAnimationFrame(E), E = void 0, D) return;
		for (let [e, t] of O) I(e, t);
		O.clear();
		for (let e of k) s(e, A);
		if (k = [], F = /* @__PURE__ */ new Set(), C) {
			U.takeRecords();
			return;
		}
		e instanceof SVGElement && e.matches(m) && F.add(e);
		for (let t of e.querySelectorAll(m)) t instanceof SVGElement && F.add(t);
		let t = e.getRootNode(), i = [...t.styleSheets, ...t.adoptedStyleSheets].flatMap(h).filter((e) => e.media.every((e) => e.matches)), o = (e, t, n) => {
			let r = e.style, i = r?.getPropertyValue(t) ?? "";
			if (i && r.getPropertyPriority(t) === "important") return [
				i,
				"style",
				!0
			];
			let a = "", o = "";
			for (let r of n) r.paint === t && g(e, r.selector) && (r.important ? o = r.value : a = r.value);
			if (o) return [
				o,
				"rule",
				!0
			];
			if (i) return [
				i,
				"style",
				!1
			];
			if (a) return [
				a,
				"rule",
				!1
			];
			let s = e instanceof SVGElement ? e.getAttribute(t) : null;
			return s ? [
				s,
				"attribute",
				!1
			] : [
				"",
				"",
				!1
			];
		}, c = /* @__PURE__ */ new Map(), l = (e, t, n, r) => {
			let a = c.get(t);
			a || c.set(t, a = /* @__PURE__ */ new Map());
			let s = a.get(e);
			if (s !== void 0) return s;
			let [u] = o(e, t, n.contains(e) ? r : i);
			return s = u && !f.test(u) ? d.test(u) : t === "stop-color" && !u ? !1 : e.parentElement ? l(e.parentElement, t, n, r) : !1, a.set(e, s), s;
		}, u = [], p = [], _ = [], y = x.contrast ?? 1, b = /* @__PURE__ */ new Set(), S = /* @__PURE__ */ new Map();
		for (let e of F) {
			let t = n(e, (e) => F.has(e));
			a(j, e, t.stuck);
			for (let { el: e, filter: n } of t.folded) S.set(e, n);
			let r = e.parentElement;
			for (; r && !(r instanceof SVGElement && F.has(r));) r = r.parentElement;
			y < 1 && !r && _.push([e, Number(getComputedStyle(e).opacity) * y]);
			let s = i.filter(({ selector: t }) => g(e, t) || e.querySelector(t) !== null);
			for (let n of [e, ...e.querySelectorAll("*")]) {
				if (!(n instanceof SVGElement) || b.has(n)) continue;
				if (b.add(n), n instanceof SVGImageElement) {
					p.push([n, t.key]);
					continue;
				}
				let r = n instanceof SVGStopElement ? ["stop-color"] : ["fill", "stroke"];
				for (let i of r) {
					let [r, a, c] = o(n, i, s);
					if ((!r || f.test(r)) && i !== "stop-color" && !F.has(n) || l(n, i, e, s)) continue;
					let d = v(getComputedStyle(n).getPropertyValue(i));
					d && d[3] > 0 && u.push([
						n,
						i,
						d,
						a,
						c,
						t.key
					]);
				}
			}
		}
		let w = (e) => {
			let t = O.get(e);
			return t || O.set(e, t = {
				hadStyle: e.hasAttribute("style"),
				paints: /* @__PURE__ */ new Map()
			}), t;
		}, P = (e, t, n) => {
			w(e).paints.set(t, {
				via: "attribute",
				value: e.getAttribute(t),
				priority: "",
				written: n
			}), e.setAttribute(t, n);
		};
		for (let [e, t, n, r, i, a] of u) {
			let o = w(e), s = R(n, a);
			if (r === "attribute" || r === "") o.paints.set(t, {
				via: "attribute",
				value: e.getAttribute(t),
				priority: "",
				written: s
			}), e.setAttribute(t, s);
			else {
				let n = e.style.getPropertyValue(t), r = e.style.getPropertyPriority(t);
				e.style.setProperty(t, s, i ? "important" : ""), o.paints.set(t, {
					via: "style",
					value: n || null,
					priority: r,
					written: e.style.getPropertyValue(t)
				});
			}
		}
		for (let [e, t] of p) {
			let n = e.getAttribute("href") ?? e.getAttributeNS("http://www.w3.org/1999/xlink", "href");
			if (!n || M.has(n)) continue;
			let r = `${t}|${n}`, i = T.get(r);
			i === void 0 && T.set(r, i = B(e, n, t, r));
			let a = N.get(e), o = typeof i == "string" ? i : a?.href === n ? a.url : void 0;
			o ? (N.set(e, {
				href: n,
				url: o
			}), P(e, "href", o)) : P(e, "visibility", "hidden");
		}
		for (let [e, t] of _) {
			let n = e.style.getPropertyValue("opacity"), r = e.style.getPropertyPriority("opacity");
			e.style.setProperty("opacity", String(t), "important"), w(e).paints.set("opacity", {
				via: "style",
				value: n || null,
				priority: r,
				written: e.style.getPropertyValue("opacity")
			});
		}
		for (let [e, t] of S) r(e, A, t), k.push(e);
		U.takeRecords();
	}, B = (e, n, r, a) => {
		let o = T, s = (async () => {
			let s = new Image(), c = new URL(n, e.baseURI);
			c.protocol !== "data:" && c.origin !== location.origin && (s.crossOrigin = "anonymous"), s.src = c.href;
			try {
				if (await s.decode(), T !== o) return;
				let e = t(s, {
					...x,
					images: x.svgs
				}, r ? {
					...b,
					filter: r
				} : b);
				o.set(a, e.toDataURL());
			} catch (t) {
				M.add(n), reportError(Error(`Huet couldn't read the raster <image> inside ${i(e.ownerSVGElement ?? e)}, so it keeps its own colors. Cross-origin images need CORS headers.`, { cause: t }));
			}
			V();
		})();
		return P.add(s), s.finally(() => P.delete(s)), s;
	}, V = () => {
		!D && E === void 0 && (E = requestAnimationFrame(z));
	}, H = ({ type: e, target: t, attributeName: n, addedNodes: r, removedNodes: i }) => {
		if (!(t instanceof Element)) return !1;
		let a = t.closest(m) !== null;
		if (e === "attributes") return F.has(t) || t.matches(m) ? !0 : a ? p.has(n) : n === "class" && t.querySelector(m) !== null;
		if (a) return !0;
		for (let e of [...r, ...i]) if (e instanceof Element && (e.matches(m) || e.querySelector(m) !== null)) return !0;
		return !1;
	}, U = new MutationObserver((e) => {
		E === void 0 && e.some(H) && V();
	});
	return U.observe(e, {
		subtree: !0,
		childList: !0,
		attributes: !0
	}), z(), {
		update(e, t) {
			if (D) throw Error("Cannot update a destroyed Huet SVG mount");
			t && (b = t), o(e, b, "svgs"), x = e, S = /* @__PURE__ */ new Map(), C = y(e, b), w = /* @__PURE__ */ new Map(), T = /* @__PURE__ */ new Map(), V();
		},
		async ready() {
			if (!D) for ((E !== void 0 || U.takeRecords().some(H)) && z(); P.size && !D;) await Promise.all(P), z();
		},
		destroy() {
			if (!D) {
				D = !0, E !== void 0 && cancelAnimationFrame(E), U.disconnect();
				for (let [e, t] of O) I(e, t);
				O.clear();
				for (let e of k) s(e, A);
				k = [], F.clear();
			}
		}
	};
}
export { u as n, b as t };

//# sourceMappingURL=svgs-B_Aq9d7F.js.map