import { a as e, u as t } from "./classes-Ce6vUlB1.js";
import { extendTailwindMerge as n, mergeConfigs as r } from "tailwind-merge";
// src/tailwind-merge.ts
var i = {
	bg: ["bg-color"],
	text: ["text-color"],
	border: ["border-color", ...[
		"x",
		"y",
		"s",
		"e",
		"bs",
		"be",
		"t",
		"r",
		"b",
		"l"
	].map((e) => `border-color-${e}`)],
	outline: ["outline-color"],
	ring: ["ring-color"],
	fill: ["fill"],
	stroke: ["stroke"]
};
function a(n) {
	let a = {}, o = {};
	for (let n of e) {
		let e = `huet-${n}`;
		a[e] = [(e) => t(e) === n], o[e] = [...i[n]], o[i[n][0]] = [e];
	}
	return r(n, { extend: {
		classGroups: a,
		conflictingClassGroups: o
	} });
}
var o = n(a);
export { o as twMerge, a as withHuet };

//# sourceMappingURL=tailwind-merge.js.map