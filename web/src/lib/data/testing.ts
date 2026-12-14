// Study tier: PLUMBING
//
// Test helpers for the data adapter: read the fixture files from disk (independently of
// the adapter, with a `DataView`), and an in-memory `Source` whose files can be replaced by
// damaged ones. Used by the tests only; never imported by `index.ts`, so it is not shipped.
import { readFileSync } from "node:fs";
import { FIXTURES_BASE, parseJsonBytes, type Source } from "./source";
import { DataError } from "./types";

export const FIXTURE_DIR = new URL("../../../public/fixtures/map/", import.meta.url).pathname;

/** A copy of a fixture file's bytes, as its own ArrayBuffer. */
export function fixtureBytes(path: string): ArrayBuffer {
  const b = readFileSync(FIXTURE_DIR + path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}
export function fixtureJson(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(FIXTURE_DIR + path, "utf8")) as Record<string, unknown>;
}
/** `columns.json` as a loosely typed object that a test may damage. */
export type IndexJson = { columns: Record<string, unknown>[]; text: Record<string, unknown>; [k: string]: unknown };
export const copyIndex = (): IndexJson => structuredClone(fixtureJson("stars/columns.json")) as IndexJson;
export function entryOf(index: IndexJson, name: string): Record<string, unknown> {
  const e = index.columns.find((c) => c.name === name);
  if (e === undefined) throw new Error(`no column ${name} in the fixture index`);
  return e;
}

/** One float32 value read straight from a fixture column file, without the adapter. */
export function rawFloat32(column: string, row: number): number {
  return new DataView(fixtureBytes(`stars/${column}.bin`)).getFloat32(row * 4, true);
}

/** Files a test source serves: raw bytes, or a value that is written out as JSON. */
export type Files = Record<string, ArrayBuffer | Uint8Array | object>;

/** An in-memory source over the fixtures, with `overrides` replacing or adding files. */
export function fixtureSource(overrides: Files = {}, log: string[] = []): Source {
  const get = (path: string): ArrayBuffer | Uint8Array => {
    log.push(path);
    const o = overrides[path];
    if (o instanceof ArrayBuffer || o instanceof Uint8Array) return o;
    if (o !== undefined) return new TextEncoder().encode(JSON.stringify(o));
    return fixtureBytes(path);
  };
  return {
    base: FIXTURES_BASE,
    json: async (path, max) => parseJsonBytes(path, get(path), max),
    bytes: async (path, exact) => {
      const b = get(path);
      if (b.byteLength > exact) throw new DataError(path, "oversized", `more than ${exact} bytes`);
      return b instanceof ArrayBuffer ? b : (b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
    },
  };
}
