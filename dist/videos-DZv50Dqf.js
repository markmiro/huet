import { t as e } from "./rolldown-runtime-CGnMp29N.js";
import { n as t, t as n } from "./raster-t10QA1dj.js";
import { n as r, t as i } from "./selectors-BuFvPwLR.js";
import { t as a } from "./overlay-DtsxZXRW.js";
// src/core/videos.ts
var o = /* @__PURE__ */ e({ mountVideos: () => c }), s = (e) => {
	let t = e.currentSrc || e.getAttribute("src") || e.querySelector("source[src]")?.getAttribute("src");
	return t ? new URL(t, document.baseURI).href : "";
};
function c(e, o, c = {}) {
	let { selector: l = i.videos, hoverOriginal: u = !1, readableUrl: d, ...f } = c, p = o, m = f, h = 0, g, _ = r(o, f), v = !1, y = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Set(), x = /* @__PURE__ */ new Set(), S, C = () => (S?.version !== h && (S = {
		version: h,
		table: t(p, m)
	}), S.table), w = (e, t, n) => {
		t.reported.has(n) || (t.reported.add(n), reportError(Error(n, { cause: e })));
	}, T = (e, t) => {
		let n = t.ready && !t.failed && !t.hovering;
		if (t.canvas.style.visibility = n ? "" : "hidden", t.failed ? t.layer.detach() : t.canvas.isConnected || t.layer.attach(), t.waiting && !t.failed && !t.holding) t.saved ??= [e.style.getPropertyValue("visibility"), e.style.getPropertyPriority("visibility")], e.style.setProperty("visibility", "hidden", "important");
		else if (t.saved) {
			let [n, r] = t.saved;
			n ? e.style.setProperty("visibility", n, r) : e.style.removeProperty("visibility"), t.saved = void 0;
		}
		t.failed || t.holding && !t.ready ? e.setAttribute("data-huet-recolored", "original") : t.ready ? e.setAttribute("data-huet-recolored", "") : e.removeAttribute("data-huet-recolored");
	}, E = (e) => {
		e.frame?.(), e.frame = void 0;
	}, D = (e, t, n) => {
		E(t), t.failed = !0, t.waiting = !1, T(e, t), n && w(e, t, n);
	}, O = (e, t) => !!t.poster && (!t.played || e.readyState < HTMLMediaElement.HAVE_CURRENT_DATA), k = (e, t) => {
		if (t.failed || t.hovering || v) return;
		let r = O(e, t);
		if (!r && e.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
		let i = r ? t.poster : e, [a, o] = r ? [t.poster.naturalWidth, t.poster.naturalHeight] : [e.videoWidth, e.videoHeight];
		if (!a || !o) return;
		let { layer: c } = t, l = Math.max(c.width * devicePixelRatio / a, c.height * devicePixelRatio / o), u = l > 0 ? Math.min(1, l) : 1, d = n();
		try {
			d.setLut(C(), m.lutSize ?? 17), d.render(i, t.canvas, Math.max(1, Math.round(a * u)), Math.max(1, Math.round(o * u)));
		} catch (n) {
			if (!(n instanceof DOMException && n.name === "SecurityError")) throw n;
			let i = r ? t.poster.src : s(e);
			return D(e, t, `Huet can't read the pixels of the video${r ? " poster" : ""} at ${i}, since it's from another origin. Serve it with CORS headers and add crossorigin="anonymous" to the <video>, or pass readableUrl to mountVideos to load it through your own origin.`);
		}
		t.drawn = h;
		let f = !t.ready || t.waiting || t.holding;
		t.ready = !0, t.waiting = t.holding = !1, f && T(e, t);
	}, A = (e, t) => {
		if (!(t.frame || !t.near || t.hovering || t.failed)) {
			if ("requestVideoFrameCallback" in e) {
				let n = 0, r = () => {
					n = e.requestVideoFrameCallback(r), k(e, t);
				};
				n = e.requestVideoFrameCallback(r), t.frame = () => e.cancelVideoFrameCallback(n);
			} else {
				let n = e, r = 0, i = -1, a = () => {
					r = requestAnimationFrame(a), n.currentTime !== i && (i = n.currentTime, k(n, t));
				};
				r = requestAnimationFrame(a), t.frame = () => cancelAnimationFrame(r);
			}
		}
	}, j = (e) => !e.failed && e.drawn !== h, M = (e = !1) => {
		g = void 0;
		for (let [t, n] of y) j(n) && (e || n.near) && k(t, n);
	}, N = () => {
		v || g !== void 0 || (g = requestAnimationFrame(() => M()));
	}, P = new IntersectionObserver((e) => {
		for (let { target: t, isIntersecting: n } of e) {
			let e = t, r = y.get(e);
			r && (r.near = n, n ? (r.layer.place(), k(e, r), A(e, r)) : E(r));
		}
	}, { rootMargin: "50% 0px" }), F = (e) => {
		x.add(e), e.finally(() => x.delete(e));
	}, I = (e, t, n, r) => {
		let { currentTime: i, paused: a } = e;
		t.rewritten = {
			from: n,
			to: r
		}, e.crossOrigin = "anonymous", e.src = r, (i || !a) && e.addEventListener("loadedmetadata", () => {
			i && (e.currentTime = i), a || e.play().catch(() => {});
		}, { once: !0 });
	}, L = (e, t, n) => {
		let r = e.getAttribute("poster");
		if (!r) return;
		let i = new URL(r, document.baseURI).href, a = d ? d(i) : i;
		if (!a) return;
		let o = new Image();
		o.crossOrigin = a === i ? e.crossOrigin : "anonymous", o.src = a, t.waiting = !t.played, T(e, t), F(o.decode().then(() => {
			y.get(e) === t && n === t.generation && (t.poster = o, t.drawn = -1, k(e, t), t.waiting && (t.waiting = !1, T(e, t)));
		}, () => {
			y.get(e) === t && n === t.generation && (t.waiting = !1, T(e, t), w(e, t, `Huet couldn't load the poster ${a} to recolor it, so the video's original poster shows until it plays.`));
		}));
	}, R = (e, t) => {
		let r = ++t.generation;
		if (E(t), t.poster = void 0, t.ready = t.failed = t.waiting = !1, t.drawn = -1, t.played = !e.paused || e.currentTime > 0, !n()) return D(e, t);
		let i = s(e);
		if (i && i === t.reverted) return D(e, t);
		if (i && t.rewritten?.to !== i) {
			let n = d ? d(i) : i;
			if (!n) return D(e, t);
			n !== i && I(e, t, i, n);
		}
		if (e.error) return D(e, t);
		T(e, t), L(e, t, r), t.layer.place(), k(e, t), A(e, t);
	}, z = (e, t) => {
		let n = document.createElement("canvas");
		n.setAttribute("data-huet-video", "");
		let r = getComputedStyle(e);
		n.style.objectFit = r.objectFit, n.style.objectPosition = r.objectPosition;
		let i = {
			canvas: n,
			layer: a(e, [n]),
			near: !1,
			hovering: !1,
			ready: !1,
			failed: !1,
			drawn: -1,
			played: !1,
			waiting: !1,
			holding: t,
			generation: 0,
			reported: /* @__PURE__ */ new Set(),
			listeners: []
		};
		y.set(e, i);
		let o = (e, t, n, r) => {
			e.addEventListener(t, n, r), i.listeners.push([
				e,
				t,
				n,
				r
			]);
		};
		o(e, "loadeddata", () => i.near && k(e, i)), o(e, "seeked", () => i.near && k(e, i)), o(e, "play", () => i.played = !0), o(e, "seeking", () => i.played = !0), o(e, "error", () => {
			if (!e.error) return;
			let { rewritten: t } = i;
			if (t && e.getAttribute("src") === t.to) return i.rewritten = void 0, i.reverted = t.from, e.removeAttribute("crossorigin"), e.src = t.from, D(e, i, `Huet switched a video to ${t.to}, the URL readableUrl gave for ${t.from}, but it didn't load, so the video plays from its original source, unrecolored.`);
			D(e, i);
		}), u && (o(e, "pointerenter", () => {
			i.hovering = !0, E(i), T(e, i);
		}), o(e, "pointerleave", () => {
			i.hovering = !1, k(e, i), T(e, i), A(e, i);
		})), P.observe(e), R(e, i);
	}, B = (e, t) => {
		E(t), t.generation++;
		for (let [e, n, r, i] of t.listeners) e.removeEventListener(n, r, i);
		t.waiting = !1, t.failed = t.ready = !1, T(e, t), t.layer.remove(), P.unobserve(e), y.delete(e);
	}, V = () => {
		if (v) return;
		let t = /* @__PURE__ */ new Set();
		e instanceof HTMLVideoElement && e.matches(l) && t.add(e);
		for (let n of e.querySelectorAll(l)) n instanceof HTMLVideoElement && t.add(n);
		let n = new Set(b);
		for (let e of b) _ && t.has(e) || (b.delete(e), e.removeAttribute("data-huet-recolored"));
		for (let [e, n] of y) _ || !t.has(e) ? B(e, n) : !n.failed && e.nextSibling !== n.canvas && n.layer.place();
		for (let e of t) _ ? (b.add(e), e.setAttribute("data-huet-recolored", "original")) : y.has(e) || z(e, n.has(e));
	}, H = new MutationObserver((e) => {
		let t = /* @__PURE__ */ new Set();
		for (let { type: n, target: r, attributeName: i, addedNodes: a, removedNodes: o } of e) {
			if (n === "childList") {
				r instanceof HTMLVideoElement && y.has(r) && [...a, ...o].some((e) => e instanceof HTMLSourceElement) && t.add(r);
				continue;
			}
			let e = r instanceof HTMLVideoElement ? r : r instanceof HTMLSourceElement && r.parentElement instanceof HTMLVideoElement ? r.parentElement : null, s = e && y.get(e);
			if (!s || i === "data-huet-recolor") continue;
			let c = e.getAttribute("src");
			(r !== e || i !== "src" || !c || c !== s.rewritten?.to && c !== s.reverted) && t.add(e);
		}
		for (let e of t) {
			let t = y.get(e);
			t.holding = !1;
			let n = e.getAttribute("src");
			n !== t.rewritten?.to && (t.rewritten = void 0), n !== t.reverted && (t.reverted = void 0), R(e, t);
		}
		V();
	});
	return V(), H.observe(e, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeFilter: [
			"src",
			"poster",
			"data-huet-recolor"
		]
	}), {
		update(e, t) {
			if (v) throw Error("Cannot update a destroyed Huet video mount");
			p = e, t && (m = t), h++;
			let n = _;
			_ = r(e, m), _ !== n && V(), N();
		},
		async ready() {
			do
				await Promise.all(x), v || M(!0);
			while (x.size);
		},
		destroy() {
			if (!v) {
				v = !0, g !== void 0 && cancelAnimationFrame(g), H.disconnect(), P.disconnect();
				for (let [e, t] of y) B(e, t);
				for (let e of b) e.removeAttribute("data-huet-recolored");
				b.clear(), x = /* @__PURE__ */ new Set();
			}
		}
	};
}
export { o as n, c as t };

//# sourceMappingURL=videos-DZv50Dqf.js.map