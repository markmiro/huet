import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// What `huet/media` loads up front, read from the sources' import statements.
// It stays small only if the mounts, lookup tables, CSS filters and WebGL code
// stay behind its dynamic imports, one per kind of media.
const source = (name: string) => readFileSync(new URL(`./${name}.ts`, import.meta.url), "utf8");
const staticImports = (name: string) =>
  [...source(name).matchAll(/^import (?!type )[^;]*? from "\.\/([\w-]+)";/gm)].map((match) => match[1]);
const dynamicImports = (name: string) => [...source(name).matchAll(/import\("\.\/([\w-]+)"\)/g)].map((match) => match[1]);

function graph(entry: string) {
  const seen = new Set<string>();
  const visit = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    staticImports(name).forEach(visit);
  };
  visit(entry);
  return [...seen].sort();
}

const kinds = ["iframes", "image-mount", "svgs", "videos"];

describe("huet/media", () => {
  it("loads only option checks and the color mapping up front", () => {
    // color, steps and theme are huet's core, which a page that themes anything loads anyway.
    expect(graph("media")).toEqual(["color", "hueRamp", "hueSpread", "mapping", "media", "selectors", "steps", "theme"]);
  });

  it("loads each kind's mount on its own", () => {
    expect(dynamicImports("media").sort()).toEqual(kinds);
    for (const kind of kinds) {
      const others = kinds.filter((other) => other !== kind);
      expect(graph(kind).filter((name) => others.includes(name)), kind).toEqual([]);
    }
  });
});
