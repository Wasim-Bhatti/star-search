// Study tier: PLUMBING
//
// Checks the JavaScript measuring script on a tiny made-up build: it must follow
// imports (eager and lazy), count each file once and count inline scripts.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { measure } from "./measure-js.mjs";

function fakeBuild() {
  const dir = mkdtempSync(join(tmpdir(), "measure-"));
  mkdirSync(join(dir, "assets"));
  mkdirSync(join(dir, ".vite"));
  const files: Record<string, string> = {
    "assets/main.js": "import './shared.js';".repeat(50),
    "assets/shared.js": "export const a = 1;".repeat(100),
    "assets/lazy.js": "export const b = 2;".repeat(100),
    "assets/guide.js": "export const d = 4;".repeat(100),
    "assets/face.js": "export const e = 5;".repeat(100),
    "assets/panel.js": "export const f = 6;".repeat(100),
    "assets/places.js": "export const h = 8;".repeat(150),
    "assets/measure.js": "export const m = 9;".repeat(170),
    "assets/clouds.js": "export const g = 7;".repeat(100),
    "assets/unused.js": "export const c = 3;".repeat(100),
  };
  for (const [f, body] of Object.entries(files)) writeFileSync(join(dir, f), body);
  writeFileSync(
    join(dir, ".vite/manifest.json"),
    JSON.stringify({
      "index.html": { file: "assets/main.js", imports: ["shared"], dynamicImports: ["lazy", "src/components/space/Face.tsx", "src/lib/space/models/clouds.ts"] },
      "src/components/space/Face.tsx": { file: "assets/face.js", imports: ["shared"], dynamicImports: ["panel", "src/components/guide/index.ts", "src/components/space/Places.tsx", "src/lib/space/measure.ts"] },
      "src/components/space/Places.tsx": { file: "assets/places.js", imports: ["panel"] },
      "src/lib/space/measure.ts": { file: "assets/measure.js" },
      panel: { file: "assets/panel.js" },
      shared: { file: "assets/shared.js" },
      lazy: { file: "assets/lazy.js" },
      "src/components/guide/index.ts": { file: "assets/guide.js" },
      "src/lib/space/models/clouds.ts": { file: "assets/clouds.js", imports: ["shared"] },
      unused: { file: "assets/unused.js" },
    }),
  );
  writeFileSync(
    join(dir, "index.html"),
    `<script type="module" src="/assets/main.js"></script><script>window.x = 1</script>`,
  );
  return { dir, files };
}

describe("measure", () => {
  it("counts the entry, its imports, lazy imports and inline scripts, each once", () => {
    const { dir, files } = fakeBuild();
    const r = measure(dir);
    expect(r.rows.map((x) => x.name).sort()).toEqual([
      "(inline script 1)",
      "assets/lazy.js",
      "assets/main.js",
      "assets/shared.js",
    ]);
    const expected =
      gzipSync(files["assets/main.js"], { level: 9 }).length +
      gzipSync(files["assets/shared.js"], { level: 9 }).length +
      gzipSync(files["assets/lazy.js"], { level: 9 }).length +
      gzipSync("window.x = 1", { level: 9 }).length;
    expect(r.total.gzip).toBe(expected);
    // What comes after the first picture has limits of its own and is not in the total. A group counts
    // what it brings along, but not what the page has already loaded or what has a group of its own.
    const size = (f: string) => gzipSync(files[f], { level: 9 }).length;
    expect(r.later).toEqual([size("assets/face.js") + size("assets/panel.js"), size("assets/guide.js"), size("assets/places.js"), size("assets/measure.js"), size("assets/clouds.js"), 0]);
  });
});
