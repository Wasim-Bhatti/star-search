// Study tier: PLUMBING
//
// Fetches the map's files from this site and nowhere else. A `Source` is a fixed base path
// (for example `/fixtures/map/`) plus names that were checked first; it never takes a URL
// from the data. Every read has a byte cap, so a file that is far bigger than the index
// says is cut off after the cap instead of filling the phone's memory.
//
// Plain words, for the change summary: this is the small HTTP client for the map's own
// files. It builds each address from a fixed folder and a checked file name, sends no
// cookies, refuses redirects, stops reading a file that is too big, and turns a bad answer
// into an error that names the file.
import { DataError } from "./types";
import { stamped } from "./stamp";

export const FIXTURES_BASE = "/fixtures/map/";
/** The real catalogue, built by `python -m starsearch.mapdata.build`. */
export const DATA_BASE = "/data/map/";

export interface Source {
  /** The folder every path is relative to, for example `/fixtures/map/`. */
  readonly base: string;
  /** Reads a JSON file of at most `maxBytes` bytes. */
  json(path: string, maxBytes: number): Promise<unknown>;
  /** Reads a binary file; stops with `oversized` if it holds more than `exactBytes`. */
  bytes(path: string, exactBytes: number): Promise<ArrayBuffer>;
}

// A base is one or more plain folder names between slashes: no host, no "//", no dots.
const BASE = /^\/(?:[A-Za-z0-9_-]+\/)+$/;
// A path is plain folder names and one file name that starts with a letter or digit.
const PATH = /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_][A-Za-z0-9_.-]*\.(?:json|bin)$/;

export function checkBase(base: string): void {
  if (!BASE.test(base)) throw new DataError(base, "path", "the base must look like /folder/folder/");
}
export function checkPath(path: string): void {
  if (!PATH.test(path)) throw new DataError(path, "path", "the file name has characters or a shape we never fetch");
}

/** Decodes and parses JSON bytes, refusing anything over `maxBytes`. */
export function parseJsonBytes(path: string, bytes: ArrayBuffer | Uint8Array, maxBytes: number): unknown {
  if (bytes.byteLength > maxBytes)
    throw new DataError(path, "oversized", `${bytes.byteLength} bytes, the most we read is ${maxBytes}`);
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch {
    throw new DataError(path, "not-json", "the file is not valid UTF-8 JSON");
  }
}

/** Reads a response body, stopping (and cancelling the download) as soon as it passes `cap` bytes. */
export async function readCapped(path: string, res: Response, cap: number): Promise<ArrayBuffer> {
  const tooBig = (n: number) => new DataError(path, "oversized", `more than ${cap} bytes (at least ${n})`);
  const declared = res.headers.get("content-length");
  if (declared !== null && /^\d+$/.test(declared) && Number(declared) > cap) {
    await res.body?.cancel();
    throw tooBig(Number(declared));
  }
  if (res.body === null) {
    const whole = await res.arrayBuffer();
    if (whole.byteLength > cap) throw tooBig(whole.byteLength);
    return whole;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw tooBig(total);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out.buffer;
}

/** A source that fetches `base + path` from this site. `fetchFn` is replaceable for tests. */
export function fetchSource(base: string, fetchFn: typeof fetch = (...a) => fetch(...a)): Source {
  checkBase(base);
  async function get(path: string, cap: number): Promise<ArrayBuffer> {
    checkPath(path);
    let res: Response;
    try {
      // why same-origin: behind a login (a protected address) a request without the cookie is refused
      res = await fetchFn(stamped(base + path), { credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer" });
    } catch {
      throw new DataError(path, "network", "the request failed or was redirected");
    }
    if (!res.ok) throw new DataError(path, "http-status", `the server answered ${res.status}`);
    return readCapped(path, res, cap);
  }
  return {
    base,
    json: async (path, maxBytes) => parseJsonBytes(path, await get(path, maxBytes), maxBytes),
    bytes: (path, exactBytes) => get(path, exactBytes),
  };
}
