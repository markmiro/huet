// src/core/overlay.ts
var e = (e) => parseFloat(e) || 0;
function t(t, n) {
	for (let e of n) e.setAttribute("aria-hidden", "true"), Object.assign(e.style, {
		position: "absolute",
		pointerEvents: "none",
		margin: "0",
		padding: "0",
		border: "0",
		maxWidth: "none",
		maxHeight: "none",
		boxSizing: "content-box"
	});
	let r = {
		width: 0,
		height: 0,
		place: s,
		detach: c,
		attach: l,
		remove: u
	}, i = !0, a = null, o = new ResizeObserver(() => s());
	o.observe(t);
	function s() {
		if (!i || !t.isConnected) return;
		t.nextSibling !== n[0] && t.after(...n);
		let s = t.getBoundingClientRect();
		if (!t.getClientRects().length) {
			for (let e of n) e.style.display = "none";
			return;
		}
		let c = getComputedStyle(t);
		for (let e of n) e.style.display = "", e.style.left = e.style.top = "0px";
		let l = n[0].getBoundingClientRect(), [u, d, f, p] = [
			"top",
			"right",
			"bottom",
			"left"
		].map((t) => e(c.getPropertyValue(`border-${t}-width`)) + e(c.getPropertyValue(`padding-${t}`)));
		r.width = Math.max(0, s.width - p - d), r.height = Math.max(0, s.height - u - f);
		let m = (t, n, r) => {
			let i = c.getPropertyValue(`border-${t}-radius`).split(" ")[0], a = Math.max(e(c.getPropertyValue(`border-${n}-width`)), e(c.getPropertyValue(`border-${r}-width`)));
			return i.endsWith("px") ? `${Math.max(0, e(i) - a)}px` : i;
		}, h = c.position !== "static" && c.zIndex !== "auto" ? c.zIndex : "";
		for (let e of n) Object.assign(e.style, {
			left: `${s.left - l.left + p}px`,
			top: `${s.top - l.top + u}px`,
			width: `${r.width}px`,
			height: `${r.height}px`,
			borderRadius: [
				m("top-left", "top", "left"),
				m("top-right", "top", "right"),
				m("bottom-right", "bottom", "right"),
				m("bottom-left", "bottom", "left")
			].join(" "),
			zIndex: h
		});
		let g = n[0].offsetParent ?? document.body;
		g !== a && (a && o.unobserve(a), o.observe(a = g));
	}
	function c() {
		i = !1;
		for (let e of n) e.remove();
	}
	function l() {
		i = !0, s();
	}
	function u() {
		o.disconnect(), c();
	}
	return t.after(...n), s(), r;
}
export { t };

//# sourceMappingURL=overlay-DtsxZXRW.js.map