import { describe, it, expect } from "vitest";
import { extendTailwindMerge } from "tailwind-merge";
import { twMerge, withHuet } from "./tailwind-merge";
import { validateClasses } from "./core/solid";

describe("huet/tailwind-merge", () => {
  it("keeps the last Huet class for each property and variant, as validateClasses requires", () => {
    // shadcn's pattern: cn(componentClasses, className)
    expect(twMerge("huet-bg-20 p-4", "huet-bg-blue-20")).toBe("p-4 huet-bg-blue-20");
    expect(twMerge("huet-surface-25 huet-scrim", "huet-bg-10")).toBe("huet-bg-10");
    expect(twMerge("huet-text-60 huet-muted", "huet-bg/text-80")).toBe("huet-bg/text-80");
    expect(twMerge("huet-border-30 huet-ring-60 huet-fill-60 huet-stroke-30", "huet-border-red-60 huet-ring-red-80 huet-fill-blue-90 huet-stroke-50"))
      .toBe("huet-border-red-60 huet-ring-red-80 huet-fill-blue-90 huet-stroke-50");
    expect(twMerge("huet-outline-100 huet-focus", "huet-bg/outline-80")).toBe("huet-bg/outline-80");
    expect(twMerge("huet-scrim/50", "huet-scrim/80")).toBe("huet-scrim/80");
    // Variants make their own groups, including arbitrary ones.
    expect(twMerge("huet-bg-10 hover:huet-bg-20 focus-visible:huet-ring-60", "hover:huet-bg-30 focus-visible:huet-ring-red-60"))
      .toBe("huet-bg-10 hover:huet-bg-30 focus-visible:huet-ring-red-60");
    expect(twMerge("[&_svg]:huet-fill-60 huet-fill-30", "[&_svg]:huet-bg/fill-80")).toBe("huet-fill-30 [&_svg]:huet-bg/fill-80");
    // Different properties don't conflict.
    const all = "huet-bg-20 huet-text-60 huet-border-30 huet-outline-80 huet-ring-60 huet-fill-60 huet-stroke-60";
    expect(twMerge(all)).toBe(all);
    for (const [a, b] of [["huet-bg-20", "huet-bg-blue-20"], ["huet-text-60", "huet-bg/text-80"], ["hover:huet-ring-60", "hover:huet-bg/ring-30"]])
      expect(validateClasses(twMerge(a, b)), `${a} ${b}`).toEqual([]);
  });
  it("lets the last class win against Tailwind's own utility for the same color", () => {
    expect(twMerge("huet-text-60", "text-huet-fg")).toBe("text-huet-fg");
    expect(twMerge("text-huet-muted", "huet-text-60")).toBe("huet-text-60");
    expect(twMerge("bg-huet-blue", "huet-bg-20")).toBe("huet-bg-20");
    expect(twMerge("ring-ring/50", "huet-ring-30")).toBe("huet-ring-30");
    expect(twMerge("fill-current stroke-current", "huet-fill-60 huet-stroke-60")).toBe("huet-fill-60 huet-stroke-60");
    expect(twMerge("border-huet-border", "huet-border-30")).toBe("huet-border-30");
    expect(twMerge("huet-border-30 border-t-huet-border", "border-huet-border")).toBe("border-huet-border");
    // Widths, sizes and offsets aren't colors.
    expect(twMerge("huet-ring-60 ring-2 ring-offset-2 huet-text-60 text-sm huet-border-30 border-2 huet-outline-80 outline-2 stroke-2"))
      .toBe("huet-ring-60 ring-2 ring-offset-2 huet-text-60 text-sm huet-border-30 border-2 huet-outline-80 outline-2 stroke-2");
    // A side's color refines a Huet border instead of replacing it.
    expect(twMerge("huet-border-30", "border-t-huet-border")).toBe("huet-border-30 border-t-huet-border");
  });
  it("composes with other tailwind-merge extensions", () => {
    const merge = extendTailwindMerge({ extend: { classGroups: { shadow: ["shadow-glow"] } } }, withHuet);
    expect(merge("huet-bg-20 shadow-sm", "huet-bg-30 shadow-glow")).toBe("huet-bg-30 shadow-glow");
  });
});
