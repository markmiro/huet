import { fileURLToPath } from "node:url";
import { build } from "vite";
import { describe, it, expect } from "vitest";

/** dom.ts (mountTheme) bundled the way an app's bundler would, with NODE_ENV set. */
async function bundle(mode: "development" | "production") {
  const result = await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": JSON.stringify(mode) },
    build: {
      write: false,
      minify: false,
      lib: { entry: fileURLToPath(new URL("./dom.ts", import.meta.url)), formats: ["es"] },
      rollupOptions: { external: ["chroma-js"] },
    },
  });
  const [{ output }] = [result].flat() as { output: { code?: string }[] }[];
  return output.map((x) => x.code ?? "").join("\n");
}

describe("production builds", () => {
  it("leave class checks and their messages out of a bundle that mounts a theme", async () => {
    // Messages from classes.ts and the opacity solver from solid.ts.
    const checks = ["Unknown Huet class", "Huet classes don't take opacity modifiers", "Scrims take no Tailwind variants", "solidAmount"];
    const development = await bundle("development");
    for (const text of checks) expect(development, text).toContain(text);
    const production = await bundle("production");
    for (const text of checks) expect(production, text).not.toContain(text);
    expect(production).not.toContain("process.env");
    // The checks are about a seventh of the code.
    expect(production.length).toBeLessThan(development.length * 0.86);
  });
});
