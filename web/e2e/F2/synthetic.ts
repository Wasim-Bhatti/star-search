// Study tier: PLUMBING
//
// A 12,000-star catalogue for the speed test, made by tiling the 50 real fixture stars in
// the real file format, and served to the page by the test through `page.route`. It is made
// and used inside the browser test only; the page a visitor loads never has it. Each copy of
// the 50 stars is turned round the Galaxy and its distances are scaled, so the copies do not
// sit on top of each other, and only every twentieth copy keeps the proper names, so the
// number of named stars is about what the real catalogue has (a few hundred).
import { readFileSync } from "node:fs";
import { FIXTURE_DIR } from "../../src/lib/data/testing";

const SIZE: Record<string, number> = { "<u4": 4, "<f4": 4, "<f8": 8, u1: 1 };

type Entry = { name: string; file: string; dtype: string; bytes: number };

export function makeTiled(rows: number): Map<string, Buffer | string> {
  const index = JSON.parse(readFileSync(`${FIXTURE_DIR}stars/columns.json`, "utf8")) as { rows: number; columns: Entry[]; text: { columns: string[] } };
  const base = index.rows;
  const files = new Map<string, Buffer | string>();
  const copy = (i: number) => Math.floor(i / base);
  // Scale factor for distances: 0.5 to 3 times, a different one for every copy.
  const scale = (k: number) => 0.5 + 2.5 * ((k * 0.6180339887) % 1);
  for (const c of index.columns) {
    const w = SIZE[c.dtype];
    const src = readFileSync(`${FIXTURE_DIR}stars/${c.file}`);
    const out = Buffer.alloc(rows * w);
    for (let i = 0; i < rows; i++) src.copy(out, i * w, (i % base) * w, ((i % base) + 1) * w);
    if (c.name === "glon_deg") {
      for (let i = 0; i < rows; i++) out.writeFloatLE((out.readFloatLE(i * 4) + copy(i) * 47.3) % 360, i * 4);
    } else if (c.name === "dist_pc" || c.name === "dist_lo_pc" || c.name === "dist_hi_pc") {
      for (let i = 0; i < rows; i++) out.writeFloatLE(out.readFloatLE(i * 4) * scale(copy(i)), i * 4);
    }
    files.set(`stars/${c.file}`, out);
    c.bytes = rows * w;
  }
  index.rows = rows;
  files.set("stars/columns.json", JSON.stringify(index));
  const text = JSON.parse(readFileSync(`${FIXTURE_DIR}stars/text.json`, "utf8")) as Record<string, string[]>;
  const tiled: Record<string, string[]> = {};
  for (const name of index.text.columns) {
    tiled[name] = Array.from({ length: rows }, (_, i) => {
      const v = text[name][i % base];
      return name === "proper" && copy(i) % 20 !== 0 ? "" : v;
    });
  }
  files.set("stars/text.json", JSON.stringify(tiled));
  return files;
}
