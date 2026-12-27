// Study tier: PLUMBING
//
// Build settings for the Star Search map. Five plain HTML pages (the 3D view, the flat map
// and three text pages) are built to `dist/`. Nothing is inlined, so the security policy can forbid
// inline scripts and styles. `version.json` says which commit was built, so that after a push we
// can see whether the address a visitor opens really shows the new version.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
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

/** One fingerprint for each folder under public/data, from the names and contents of its files. See src/lib/data/stamp.ts. */
export function dataStamps(files: Iterable<[name: string, bytes: Uint8Array]>): Record<string, string> {
  const folders = new Map<string, string[]>();
  for (const [name, bytes] of files) {
    const folder = name.slice(0, Math.max(0, name.indexOf("/")));
    if (!folder) continue; // a file on its own keeps being asked for
    const lines = folders.get(folder) ?? folders.set(folder, []).get(folder)!;
    lines.push(`${name} ${createHash("sha256").update(bytes).digest("hex")}`);
  }
  // why sorted: a disk may list the same files in another order
  return Object.fromEntries([...folders].map(([folder, lines]) => [folder, createHash("sha256").update(lines.sort().join("\n")).digest("hex").slice(0, 12)]));
}

function* dataFiles(): Generator<[string, Uint8Array]> {
  const data = join(root, "public", "data");
  for (const f of readdirSync(data, { recursive: true, withFileTypes: true })) {
    if (!f.isFile()) continue;
    const path = join(f.parentPath, f.name);
    yield [path.slice(data.length + 1).split(sep).join("/"), readFileSync(path)];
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

/** The spaces round signs, which only people need. A line with # keeps them, since "A (b)" and "A(b)" differ there; so does what is filled in. */
const tight = (shader: string): string =>
  shader.split("\n").map((line) => (line.startsWith("#") ? line : line.split(/(\$\{[^}]*\})/).map((part, i) => (i % 2 === 1 ? part : part.replace(/ *([=*/,;(){}<>?:]) */g, "$1").replace(/(?<![-+]) ([-+]) (?![-+])/g, "$1"))).join(""))).join("\n");
/** Shaders travel as text, so their comments, indents and spaces would too: this leaves them out of the built files. */
const bareShaders: Plugin = {
  name: "bare-shaders",
  apply: "build",
  transform(code, id) {
    if (!/\/lib\/space\/gl\/\w+\.ts$/.test(id)) return null;
    // Only text between backticks that holds shader code; none of ours has a // that is not a comment.
    return code.replace(/`[^`]*`/g, (s) => (/\bvoid \w+\(|\bvec[234] \w+\(/.test(s) ? tight(s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").replace(/\s*\n\s*/g, "\n")) : s));
  },
};

export default defineConfig(({ command, isPreview }) => ({
  // why only a build: in development the files may change under a running page
  define: command === "build" && !isPreview && !process.env.VITEST ? { __DATA_STAMPS__: JSON.stringify(dataStamps(dataFiles())) } : {},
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
}));
