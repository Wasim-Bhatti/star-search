// Study tier: PLUMBING
//
// Build settings for the Star Search map. Three plain HTML pages (the map and two text
// pages) are built to `dist/`. Nothing is inlined, so the security policy can forbid
// inline scripts and styles.
import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = import.meta.dirname;

export default defineConfig({
  build: {
    outDir: "dist",
    target: "baseline-widely-available",
    manifest: true, // dist/.vite/manifest.json lists every file a page can load
    assetsInlineLimit: 0, // never turn a file into a data: URL
    cssCodeSplit: true,
    modulePreload: { polyfill: false }, // the polyfill is extra script that current browsers do not need
    rolldownOptions: {
      input: {
        main: resolve(root, "index.html"),
        howItWorks: resolve(root, "how-it-works/index.html"),
        aboutTheData: resolve(root, "about-the-data/index.html"),
      },
    },
  },
});
