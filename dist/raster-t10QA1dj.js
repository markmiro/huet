import { o as e, t } from "./recolor-GkJ1Jg-O.js";
// src/core/gpu.ts
var n = "#version 300 es\nin vec2 position;\nout vec2 uv;\nvoid main() {\n  uv = position * 0.5 + 0.5;\n  gl_Position = vec4(position, 0.0, 1.0);\n}", r = "#version 300 es\nprecision highp float;\nprecision highp sampler3D;\nuniform sampler2D image;\nuniform sampler3D lut;\nuniform float size;\nin vec2 uv;\nout vec4 color;\nvoid main() {\n  vec4 c = texture(image, vec2(uv.x, 1.0 - uv.y));\n  // Sample lattice centers so 0 and 1 hit the first and last LUT entries.\n  vec3 p = (c.rgb * (size - 1.0) + 0.5) / size;\n  color = vec4(texture(lut, p).rgb, c.a);\n}", i = (e) => e instanceof HTMLImageElement ? [e.naturalWidth, e.naturalHeight] : e instanceof HTMLVideoElement ? [e.videoWidth, e.videoHeight] : "displayWidth" in e ? [e.displayWidth, e.displayHeight] : [e.width, e.height], a = class {
	constructor() {
		this.canvas = document.createElement("canvas"), this.textures = /* @__PURE__ */ new WeakMap(), this.scratch = null, this.currentLut = null;
		let e = this.canvas.getContext("webgl2", {
			antialias: !1,
			premultipliedAlpha: !1,
			preserveDrawingBuffer: !0
		});
		if (!e) throw Error("WebGL2 is not available");
		this.gl = e;
		let t = e.createProgram();
		for (let [i, a] of [[e.VERTEX_SHADER, n], [e.FRAGMENT_SHADER, r]]) {
			let n = e.createShader(i);
			if (e.shaderSource(n, a), e.compileShader(n), !e.getShaderParameter(n, e.COMPILE_STATUS)) throw Error(e.getShaderInfoLog(n) ?? "Shader error");
			e.attachShader(t, n);
		}
		e.linkProgram(t), e.useProgram(t);
		let i = e.createBuffer();
		e.bindBuffer(e.ARRAY_BUFFER, i), e.bufferData(e.ARRAY_BUFFER, new Float32Array([
			-1,
			-1,
			1,
			-1,
			-1,
			1,
			1,
			1
		]), e.STATIC_DRAW);
		let a = e.getAttribLocation(t, "position");
		e.enableVertexAttribArray(a), e.vertexAttribPointer(a, 2, e.FLOAT, !1, 0, 0), e.uniform1i(e.getUniformLocation(t, "image"), 0), e.uniform1i(e.getUniformLocation(t, "lut"), 1), this.sizeLocation = e.getUniformLocation(t, "size"), this.lut = e.createTexture(), e.pixelStorei(e.UNPACK_ALIGNMENT, 1);
	}
	setLut(e, t) {
		if (e === this.currentLut) return;
		let n = this.gl;
		n.activeTexture(n.TEXTURE1), n.bindTexture(n.TEXTURE_3D, this.lut);
		let r = Uint8Array.from(e, (e) => e * 255 + .5);
		n.texImage3D(n.TEXTURE_3D, 0, n.RGB8, t, t, t, 0, n.RGB, n.UNSIGNED_BYTE, r);
		for (let e of [
			n.TEXTURE_WRAP_S,
			n.TEXTURE_WRAP_T,
			n.TEXTURE_WRAP_R
		]) n.texParameteri(n.TEXTURE_3D, e, n.CLAMP_TO_EDGE);
		n.texParameteri(n.TEXTURE_3D, n.TEXTURE_MIN_FILTER, n.LINEAR), n.texParameteri(n.TEXTURE_3D, n.TEXTURE_MAG_FILTER, n.LINEAR), n.uniform1f(this.sizeLocation, t), this.currentLut = e;
	}
	texture(e, t, n) {
		let r = this.gl;
		r.activeTexture(r.TEXTURE0);
		let a = e instanceof HTMLImageElement || e instanceof ImageBitmap, o = a ? this.textures.get(e) : void 0;
		if (o) {
			r.bindTexture(r.TEXTURE_2D, o);
			return;
		}
		o = a ? r.createTexture() : this.scratch ??= r.createTexture(), r.bindTexture(r.TEXTURE_2D, o), r.texImage2D(r.TEXTURE_2D, 0, r.RGBA, r.RGBA, r.UNSIGNED_BYTE, e);
		let [s, c] = i(e), l = a || s > t * 2 || c > n * 2;
		l && r.generateMipmap(r.TEXTURE_2D), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MIN_FILTER, l ? r.LINEAR_MIPMAP_LINEAR : r.LINEAR), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_MAG_FILTER, r.LINEAR), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_WRAP_S, r.CLAMP_TO_EDGE), r.texParameteri(r.TEXTURE_2D, r.TEXTURE_WRAP_T, r.CLAMP_TO_EDGE), a && this.textures.set(e, o);
	}
	render(e, t, n, r) {
		let i = this.gl;
		this.texture(e, n, r);
		let a = this.canvas;
		a.width < n && (a.width = n), a.height < r && (a.height = r), t.width !== n && (t.width = n), t.height !== r && (t.height = r), i.viewport(0, 0, n, r), i.drawArrays(i.TRIANGLE_STRIP, 0, 4);
		let o = t.getContext("2d");
		o.clearRect(0, 0, n, r), o.drawImage(a, 0, a.height - r, n, r, 0, 0, n, r);
	}
	finish() {
		let e = /* @__PURE__ */ new Uint8Array(4);
		this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, e);
	}
}, o = /* @__PURE__ */ new Map();
function s(t, { lutSize: n = 17, renderer: r, ...i }) {
	let a = JSON.stringify([
		t.neutral,
		t.colorModel,
		t.colors,
		t.images,
		i,
		n
	]), s = o.get(a);
	return s || (o.size >= 16 && o.clear(), o.set(a, s = e(t, i).lut(n))), s;
}
var c, l = () => {
	if (c === void 0) try {
		c = new a();
	} catch {
		c = null;
	}
	return c;
}, u = (e) => e instanceof HTMLImageElement ? [e.naturalWidth, e.naturalHeight] : e instanceof HTMLVideoElement ? [e.videoWidth, e.videoHeight] : [e.width, e.height];
function d(e, n, r = {}, i = document.createElement("canvas")) {
	let [a, o] = u(e), { renderer: c = "gpu", ...d } = r, f = d.lutSize ?? 17, p = s(n, d), m = c === "gpu" ? l() : null;
	if (m) return m.setLut(p, f), m.render(e, i, a, o), i;
	i.width !== a && (i.width = a), i.height !== o && (i.height = o);
	let h = i.getContext("2d", { willReadFrequently: !0 });
	h.clearRect(0, 0, a, o), h.drawImage(e, 0, 0);
	let g = h.getImageData(0, 0, a, o);
	return t(g.data, p, f), h.putImageData(g, 0, 0), i;
}
export { a as i, s as n, d as r, l as t };

//# sourceMappingURL=raster-t10QA1dj.js.map