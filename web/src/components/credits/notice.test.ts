// Study tier: PLUMBING
//
// Tests for the notice reader: how the text is cut into pieces, the limits, the https-only links,
// and the request that is made (same site, no cookies, no redirects).
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { DataError } from "../../lib/data";
import { loadNotice, parseNotice, withLinks } from "./notice";

const fixture = readFileSync(new URL("../../../public/fixtures/map/stars/NOTICE.txt", import.meta.url), "utf8");

describe("parseNotice", () => {
  it("cuts the fixture notice into a title, paragraphs and a list, and keeps every sentence", () => {
    const blocks = parseNotice(fixture);
    expect(blocks[0]).toEqual({ kind: "title", text: "Star Search base catalogue: licences and credits" });
    expect(blocks.some((b) => b.kind === "list" && b.items.length >= 5)).toBe(true);
    const all = JSON.stringify(blocks);
    for (const phrase of ["CC BY-SA 4.0", "CC BY-NC 3.0 IGO", "Stassun", "Mamajek", "van Leeuwen", "Watson, Henden and Price", "VizieR catalogue access tool"]) {
      expect(all).toContain(phrase);
    }
  });
  it("joins an indented line to the list item above it", () => {
    const [, list] = parseNotice("T\n\n- one\n  more\n- two");
    expect(list).toEqual({ kind: "list", items: ["one more", "two"] });
  });
  it("refuses empty text, too many lines and a very long line", () => {
    expect(() => parseNotice("  \n\n")).toThrow(DataError);
    expect(() => parseNotice("a\n".repeat(201))).toThrow(DataError);
    expect(() => parseNotice("a".repeat(401))).toThrow(DataError);
  });
});

describe("withLinks", () => {
  it("links https addresses and leaves the full stop outside", () => {
    expect(withLinks("See https://example.org/a. Done")).toEqual(["See ", { href: "https://example.org/a", text: "https://example.org/a" }, ". Done"]);
    expect(withLinks("(https://example.org/x)")).toEqual(["(", { href: "https://example.org/x", text: "https://example.org/x" }, ")"]);
  });
  it("does not link other kinds of address", () => {
    expect(withLinks("javascript:alert(1) http://example.org ftp://x")).toEqual(["javascript:alert(1) http://example.org ftp://x"]);
  });
});

describe("loadNotice", () => {
  const ok = (body: BodyInit, status = 200) => vi.fn(async () => new Response(body, { status }));
  it("asks the site's own folder without cookies or redirects", async () => {
    const f = ok(fixture);
    await loadNotice("/fixtures/map/", f as unknown as typeof fetch);
    expect(f).toHaveBeenCalledWith("/fixtures/map/stars/NOTICE.txt", { credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer" });
  });
  it("turns a failed request, a bad status, a big file and bad bytes into a DataError", async () => {
    await expect(loadNotice("/x/", (async () => Promise.reject(new TypeError("no"))) as unknown as typeof fetch)).rejects.toThrow(DataError);
    await expect(loadNotice("/x/", ok("no", 404) as unknown as typeof fetch)).rejects.toThrow(DataError);
    await expect(loadNotice("/x/", ok("a".repeat(40_000)) as unknown as typeof fetch)).rejects.toThrow(DataError);
    await expect(loadNotice("/x/", ok(new Uint8Array([0xff, 0xfe, 0x41])) as unknown as typeof fetch)).rejects.toThrow(DataError);
  });
});
