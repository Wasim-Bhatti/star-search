// Study tier: PLUMBING
//
// Build settings for the Star Search map. Five plain HTML pages (the 3D view, the flat map
// and three text pages) are built to `dist/`. Nothing is inlined, so the security policy can forbid
// inline scripts and styles. `version.json` says which commit was built, so that after a push we
// can see whether the address a visitor opens really shows the new version.
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const root = import.meta.dirname;

/** The commit being built: Vercel gives it, and on our own machines git does. */
function commit(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "unknown"; // a copy of the files with no git history still builds
  }
}

const version: Plugin = {
  name: "version-file",
  apply: "build",
  generateBundle() {
    const source = JSON.stringify({ commit: commit(), branch: process.env.VERCEL_GIT_COMMIT_REF ?? null });
    this.emitFile({ type: "asset", fileName: "version.json", source: `${source}\n` });
  },
};

/** Shaders travel as text, so their comments and indents would too: this leaves them out of the built files. */
const bareShaders: Plugin = {
  name: "bare-shaders",
  apply: "build",
  transform(code, id) {
    if (!/\/lib\/space\/gl\/\w+\.ts$/.test(id)) return null;
    // Only text between backticks that holds shader code; none of ours has a // that is not a comment.
    return code.replace(/`[^`]*`/g, (s) => (/\bvoid \w+\(|\bvec[234] \w+\(/.test(s) ? s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").replace(/\s*\n\s*/g, "\n") : s));
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), version, bareShaders],
  build: {
    outDir: "dist",
    target: "baseline-widely-available",
    manifest: true, // dist/.vite/manifest.json lists every file a page can load
    assetsInlineLimit: 0, // never turn a file into a data: URL
    cssCodeSplit: true,
    modulePreload: { polyfill: false }, // the polyfill is extra script that current browsers do not need
    rolldownOptions: {
      input: {
        space: resolve(root, "index.html"),
        map: resolve(root, "map/index.html"),
        howItWorks: resolve(root, "how-it-works/index.html"),
        aboutTheData: resolve(root, "about-the-data/index.html"),
        howAccurate: resolve(root, "how-accurate/index.html"),
      },
    },
  },
});
