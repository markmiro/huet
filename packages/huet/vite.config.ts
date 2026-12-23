import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

// Builds the published package into dist/. The workspace uses src/ directly.
export default defineConfig({
  plugins: [
    dts({
      bundleTypes: false,
      tsconfigPath: "./tsconfig.json",
      include: ["src"],
      exclude: ["src/**/*.test.ts"],
    }),
  ],
  build: {
    emptyOutDir: true,
    outDir: "dist",
    sourcemap: true,
    lib: {
      entry: {
        index: "src/core/index.ts",
        images: "src/core/images.ts",
        media: "src/core/media.ts",
        viewing: "src/viewing/index.ts",
        internal: "src/internal.ts",
        "tailwind-merge": "src/tailwind-merge.ts",
      },
      formats: ["es", "cjs"],
      fileName: (format, entryName) => `${entryName}.${format === "es" ? "js" : "cjs"}`,
    },
    rollupOptions: {
      external: ["chroma-js", "tailwind-merge"],
    },
  },
});
