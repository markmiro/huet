import { t as e } from "./theme-BskoRHSA.js";
import { n as t, t as n } from "./selectors-BuFvPwLR.js";
// src/core/media.ts
var r = [
	"images",
	"svgs",
	"videos",
	"iframes"
], i = {
	images: [
		"selector",
		"hoverOriginal",
		"proxies",
		"readableUrl",
		"invert",
		"source",
		"lutSize",
		"renderer"
	],
	svgs: [
		"selector",
		"invert",
		"source"
	],
	videos: [
		"selector",
		"hoverOriginal",
		"proxies",
		"readableUrl",
		"invert",
		"source",
		"lutSize"
	],
	iframes: [
		"selector",
		"hoverOriginal",
		"source"
	]
}, a = [
	"hoverOriginal",
	"proxies",
	"readableUrl",
	"invert",
	"source",
	"lutSize",
	"renderer"
], o = {
	images: () => import("./image-mount-DISWdadT.js").then((e) => e.t).then((e) => e.mountImages),
	svgs: () => import("./svgs-B_Aq9d7F.js").then((e) => e.n).then((e) => e.mountSvgs),
	videos: () => import("./videos-DZv50Dqf.js").then((e) => e.n).then((e) => e.mountVideos),
	iframes: () => import("./iframes-Dy88vUJK.js").then((e) => e.n).then((e) => e.mountIframes)
}, s = {}, c = {};
function l(e) {
	return c[e] ??= o[e]().then((t) => s[e] = t, (t) => {
		throw delete c[e], Error(`recolorMedia couldn't load Huet's code for ${e}, so they keep their colors`, { cause: t });
	});
}
var u = /* @__PURE__ */ new Map(), d = (e) => {
	throw Error(`recolorMedia: ${e}`);
};
function f(e) {
	typeof e == "object" && e || d(`proxies must be an object of paths to origins, got ${String(e)}`);
	let t = Object.entries(e).map(([e, t]) => {
		(typeof e != "string" || !e.startsWith("/") || e.startsWith("//")) && d(`each proxies key must be a path on this origin, such as "/proxy/cdn", got ${JSON.stringify(e)}`);
		let n;
		try {
			n = new URL(t);
		} catch {
			return d(`proxies["${e}"] must be an absolute URL, such as "https://cdn.example.com", got ${JSON.stringify(t)}`);
		}
		return [e.replace(/\/$/, ""), n.href.replace(/\/$/, "")];
	});
	return (e) => {
		for (let [n, r] of t) if (e.startsWith(r + "/")) return new URL(n + e.slice(r.length), document.baseURI).href;
		return e;
	};
}
function p(t) {
	typeof t == "object" && t || d(`options must be an object, got ${String(t)}`);
	let n = /* @__PURE__ */ new Set([...a, ...r]), o = Object.keys(t).filter((e) => !n.has(e));
	o.length && d(`unknown option${o.length > 1 ? "s" : ""} ${o.join(", ")}. Options are ${[...n].join(", ")}`);
	let s = {}, c = {};
	for (let n of r) {
		let r = t[n] ?? !0;
		if (r === !1) continue;
		r === !0 || typeof r == "object" && r || d(`${n} must be true, false or an object of options, got ${JSON.stringify(r)}`);
		let a = r === !0 ? {} : { ...r };
		for (let e of Object.keys(a)) i[n].includes(e) || d(e === "hoverOriginal" && n === "svgs" ? "svgs don't have hoverOriginal: an inline SVG has no original to show apart from its recolored paints" : `${n} has no option ${e}. Its options are ${i[n].join(", ")}`);
		let o = {};
		for (let e of i[n]) {
			let n = e in a ? a[e] : t[e];
			n !== void 0 && (o[e] = n);
		}
		i[n].includes("hoverOriginal") && (o.hoverOriginal ??= !0), o.proxies !== void 0 && o.readableUrl !== void 0 && d(`${n} got both proxies and readableUrl; pass one`), o.readableUrl !== void 0 && typeof o.readableUrl != "function" && d(`readableUrl must be a function, got ${String(o.readableUrl)}`), o.proxies === void 0 ? o.readableUrl && (c[n] = o.readableUrl) : c[n] = f(o.proxies), o.source !== void 0 && e(o.source);
		let l = JSON.stringify(o, (e, t) => e === "readableUrl" || t), { proxies: u, readableUrl: p, ...m } = o;
		s[n] = {
			options: m,
			key: l
		};
	}
	return {
		configs: s,
		readers: c
	};
}
function m(e, n, r) {
	let i = {
		invert: r.invert,
		source: r.source
	}, a = t(e, i, n === "svgs" ? "svgs" : "images"), o = (n === "images" || n === "svgs") && (e.contrast ?? 1) < 1;
	return !a || o;
}
var h = (e) => e.nodeType === Node.DOCUMENT_NODE ? e : e.ownerDocument, g = (e) => h(e).documentElement.removeAttribute("data-huet-media-pending");
function _(e, t, r) {
	let i = r.selector ?? n[t];
	return e instanceof Element && e.matches(i) || e.querySelector(i) !== null;
}
function v(e, t) {
	if (e.destroyed) return;
	let { root: n, theme: i, configs: a } = e, o = !1;
	for (let c of r) {
		let r = a[c], l = e.mounts[c];
		if (l && (!r || e.keys[c] !== r.key) && (l.destroy(), delete e.mounts[c]), !r) continue;
		if (e.mounts[c]) {
			t && e.mounts[c].update(i);
			continue;
		}
		if (!m(i, c, r.options)) continue;
		let u = s[c];
		if (u) {
			let t = { ...r.options };
			(c === "images" || c === "videos") && (t.readableUrl = (t) => {
				let n = e.readers[c];
				return n ? n(t) : t;
			}), e.mounts[c] = u(n, i, t), e.keys[c] = r.key;
		} else if (e.loads.has(c)) continue;
		else _(n, c, r.options) ? y(e, c) : o = !0;
	}
	b(e, o), e.loads.size || g(n);
}
function y(e, t) {
	let n = l(t).then(() => {
		e.loads.delete(t), v(e, !1);
	}, (n) => {
		throw e.loads.delete(t), e.loads.size || g(e.root), n;
	});
	e.loads.set(t, n), n.catch((t) => {
		e.destroyed || reportError(t);
	});
}
function b(e, t) {
	if (!t) {
		e.observer?.disconnect(), e.observer = void 0;
		return;
	}
	if (e.observer) return;
	let n = !1;
	e.observer = new MutationObserver(() => {
		n || (n = !0, queueMicrotask(() => {
			n = !1, v(e, !1);
		}));
	}), e.observer.observe(e.root, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeFilter: [
			"data-huet-recolor",
			"class",
			"id"
		]
	});
}
function x(t, n, i = {}) {
	t && typeof t.nodeType == "number" || d(`root must be a DOM node, got ${String(t)}`), e(n);
	let { configs: a, readers: o } = p(i);
	for (let e of r) a[e] && _(t, e, a[e].options);
	let s = u.get(t);
	if (!s) {
		for (let e of u.keys()) (e.contains(t) || t.contains(e)) && d("roots must not overlap: another recolorMedia root contains this one, or is inside it");
		let e = {
			root: t,
			theme: n,
			configs: a,
			readers: o,
			mounts: {},
			keys: {},
			loads: /* @__PURE__ */ new Map(),
			destroyed: !1,
			handle: {
				async ready() {
					for (; e.loads.size;) await Promise.all(e.loads.values());
					await Promise.all(Object.values(e.mounts).map((e) => e.ready?.()));
				},
				destroy() {
					if (!e.destroyed) {
						e.destroyed = !0, e.observer?.disconnect();
						for (let t of Object.values(e.mounts)) t.destroy();
						e.mounts = {}, u.delete(t);
					}
				}
			}
		};
		u.set(t, s = e);
	}
	return Object.assign(s, {
		theme: n,
		configs: a,
		readers: o
	}), v(s, !0), s.handle;
}
export { x as recolorMedia };

//# sourceMappingURL=media.js.map