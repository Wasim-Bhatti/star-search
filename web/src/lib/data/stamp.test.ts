// Study tier: PLUMBING
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dataStamps } from "../../../vite.config";
import { fetchSource } from "./source";
import { stamped } from "./stamp";

describe("addresses that a browser may keep", () => {
  it("carry the fingerprint of their folder", () => {
    expect(stamped("/data/space/galaxies/r7.bin", { space: "abc" })).toBe("/data/space/galaxies/r7.bin?v=abc");
  });

  it("stay bare where there is none, so nothing is kept too long", () => {
    for (const url of ["/data/scorecard.json", "/data/map/a.bin", "/fixtures/space/a.bin", "/data/constructor/a.bin"]) expect(stamped(url, { space: "abc" })).toBe(url);
  });

  it("are what the loader asks for", async () => {
    const asked: string[] = [];
    const get = (async (url: string) => { asked.push(url); return new Response("{}"); }) as unknown as typeof fetch;
    await fetchSource("/data/map/", get).json("a.json", 100);
    expect(asked).toEqual(["/data/map/a.json"]); // a unit test has no build, so no fingerprint
  });

  it("change when a file in the folder changes, and only then", () => {
    const one = dataStamps([["space/a.bin", Buffer.from("1")], ["map/a.bin", Buffer.from("1")]]);
    const same = dataStamps([["map/a.bin", Buffer.from("1")], ["space/a.bin", Buffer.from("1")]]);
    const other = dataStamps([["space/a.bin", Buffer.from("2")], ["map/a.bin", Buffer.from("1")]]);
    const moved = dataStamps([["space/b.bin", Buffer.from("1")], ["map/a.bin", Buffer.from("1")]]);
    expect(same).toEqual(one);
    expect(other.map).toBe(one.map);
    expect(other.space).not.toBe(one.space);
    expect(moved.space).not.toBe(one.space);
  });

  it("are the only data addresses that vercel.json lets a browser keep without asking", () => {
    const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; has?: unknown; headers: { key: string; value: string }[] }[] };
    const kept = headers.filter((h) => h.headers.some((x) => x.key === "Cache-Control" && x.value.includes("immutable")));
    expect(kept.map((h) => [h.source, h.has])).toEqual([["/data/(.*)", [{ type: "query", key: "v" }]], ["/assets/(.*)", undefined]]);
  });
});
