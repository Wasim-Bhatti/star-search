// Study tier: PLUMBING
//
// The fetching side: only same-origin paths built from a fixed base and checked names; no
// cookies, no redirects; a byte cap that stops a download that is too big; and an error
// that names the file for a missing, malformed, truncated or oversized one.
import { describe, expect, it, vi } from "vitest";
import { checkBase, checkPath, fetchSource, parseJsonBytes, FIXTURES_BASE } from "./source";
import { DataError } from "./types";

const bytes = (n: number, fill = 7) => new Uint8Array(n).fill(fill);
const respond = (body: BodyInit, init: ResponseInit = {}) => () => Promise.resolve(new Response(body, init));
async function failure(p: Promise<unknown>): Promise<DataError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DataError) return e;
    throw e;
  }
  throw new Error("expected a refusal");
}

describe("paths", () => {
  it.each(["/fixtures/map/", "/data/map/", "/a/"])("accepts the base %s", (b) => expect(() => checkBase(b)).not.toThrow());
  it.each(["fixtures/map/", "//evil.example/map/", "https://evil.example/", "/a/../b/", "/a//b/", "/a b/", "/", "/map", "/a/./", "\\\\evil\\"])(
    "refuses the base %j",
    (b) => expect(() => checkBase(b)).toThrow(DataError),
  );
  it.each(["stars/columns.json", "stars/dist_pc.bin", "lightcurves/346783960_s0018.bin", "matches.json"])(
    "accepts the path %s",
    (p) => expect(() => checkPath(p)).not.toThrow(),
  );
  it.each([
    "../secret.json", "stars/../../x.json", "/etc/passwd.json", "//evil.example/x.json", "https://evil.example/x.json",
    "stars/x.json?token=1", "stars/x.json#a", "stars/%2e%2e/x.json", "stars\\x.json", "stars/.hidden.json", "stars/x.exe",
    "stars/x", "", "stars/ x.json", "a.json\n",
  ])("refuses the path %j", (p) => expect(() => checkPath(p)).toThrow(DataError));
});

describe("fetchSource", () => {
  it("fetches base + path exactly, with cookies for our own site only, no referrer and no redirects", async () => {
    const fake = vi.fn(respond('{"a":1}'));
    const s = fetchSource(FIXTURES_BASE, fake as unknown as typeof fetch);
    expect(await s.json("stars/columns.json", 100)).toEqual({ a: 1 });
    expect(fake).toHaveBeenCalledWith("/fixtures/map/stars/columns.json", {
      credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer",
    });
  });

  it("never asks for a path it has not checked, so a name from the data cannot send it elsewhere", async () => {
    const fake = vi.fn(respond("{}"));
    const s = fetchSource(FIXTURES_BASE, fake as unknown as typeof fetch);
    for (const p of ["https://evil.example/x.json", "//evil.example/x.json", "../x.json"]) {
      expect((await failure(s.json(p, 10))).rule).toBe("path");
    }
    expect(fake).not.toHaveBeenCalled();
  });

  it("refuses a base that is not a local folder", () => {
    expect(() => fetchSource("https://evil.example/", fetch)).toThrow(DataError);
  });

  it("names the file for a missing file and for a failed or redirected request", async () => {
    const missing = fetchSource(FIXTURES_BASE, respond("no", { status: 404 }) as unknown as typeof fetch);
    const e = await failure(missing.bytes("stars/hip.bin", 10));
    expect([e.rule, e.file]).toEqual(["http-status", "stars/hip.bin"]);
    const down = fetchSource(FIXTURES_BASE, (() => Promise.reject(new TypeError("redirect"))) as unknown as typeof fetch);
    expect((await failure(down.bytes("stars/hip.bin", 10))).rule).toBe("network");
  });

  it("reads a file up to its cap and refuses a file over it, cancelling the download", async () => {
    const s = fetchSource(FIXTURES_BASE, respond(bytes(100)) as unknown as typeof fetch);
    expect((await s.bytes("stars/hip.bin", 100)).byteLength).toBe(100);
    expect((await s.bytes("stars/hip.bin", 150)).byteLength).toBe(100); // shorter: the column check calls it truncated
    expect((await failure(s.bytes("stars/hip.bin", 99))).rule).toBe("oversized");
  });

  it("stops a body that goes on forever after the cap, even when the headers promise less", async () => {
    let pulled = 0;
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        c.enqueue(bytes(1024));
      },
      cancel() {
        cancelled = true;
      },
    });
    const fake = () => Promise.resolve(new Response(endless, { headers: { "content-length": "10" } }));
    const s = fetchSource(FIXTURES_BASE, fake as unknown as typeof fetch);
    const e = await failure(s.bytes("stars/hip.bin", 4096));
    expect(e.rule).toBe("oversized");
    expect(cancelled).toBe(true);
    expect(pulled).toBeLessThan(20);
  });

  it("refuses at once when the headers already say the file is too big", async () => {
    const fake = respond(bytes(10), { headers: { "content-length": "5000000000" } });
    const s = fetchSource(FIXTURES_BASE, fake as unknown as typeof fetch);
    expect((await failure(s.bytes("stars/hip.bin", 1000))).rule).toBe("oversized");
  });
});

describe("JSON files", () => {
  it("parses JSON, refuses text that is not JSON, not UTF-8, or over the cap", () => {
    expect(parseJsonBytes("x.json", new TextEncoder().encode("[1,2]"), 100)).toEqual([1, 2]);
    expect(() => parseJsonBytes("x.json", new TextEncoder().encode("{oops"), 100)).toThrow(/not-json/);
    expect(() => parseJsonBytes("x.json", new Uint8Array([0x5b, 0xff, 0xfe, 0x5d]), 100)).toThrow(/not-json/);
    expect(() => parseJsonBytes("x.json", new Uint8Array(0), 100)).toThrow(/not-json/);
    expect(() => parseJsonBytes("x.json", bytes(101, 32), 100)).toThrow(/oversized/);
  });
});
