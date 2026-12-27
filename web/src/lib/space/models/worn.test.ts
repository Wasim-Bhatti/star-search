// Study tier: SUPPORTING
//
// Clouds that wear their photograph: the depth that is given to an outline, and the list of photographs.
//
// Approach and trade-offs:
//   Depths are checked where the right answer is known without the program: a round outline must give a ball, a hole in it must
//   change nothing, and two discs that touch must be thin where they meet. The drawing itself is looked at in a browser.
import { describe, expect, it } from "vitest";
import { dot, scaled, unit } from "../camera";
import { fromSky } from "../worlds";
import { flatness } from "../gl/worn";
import type { Cloud } from "./clouds";
import { blownUp, bodyOf, buildOf, fileOf, parsePhotos, photoRadius, upOf, type Photo } from "./worn";

const N = 64;
/** A picture of N by N fields, each lit where `lit` says so; x and y go from -1 to 1. */
const picture = (lit: (x: number, y: number) => boolean): number[] => Array.from({ length: N * N }, (_, i) => (lit(((i % N) + 0.5) / 32 - 1, (Math.floor(i / N) + 0.5) / 32 - 1) ? 200 : 0));
const depthAt = (deep: Float32Array, x: number, y: number): number => deep[Math.floor((y + 1) * 32) * N + Math.floor((x + 1) * 32)];

describe("the depth behind an outline", () => {
  it("is a ball behind a disc", () => {
    const deep = blownUp(picture((x, y) => Math.hypot(x, y) < 0.8));
    for (const x of [0, 0.3, 0.5, 0.65]) expect(depthAt(deep, x, 0), `at ${x}`).toBeCloseTo(Math.sqrt(0.64 - x * x), 1);
    expect(depthAt(deep, 0.9, 0)).toBe(0);
  });
  it("takes no notice of a dark hole in the middle", () => {
    const [full, ring] = [blownUp(picture((x, y) => Math.hypot(x, y) < 0.8)), blownUp(picture((x, y) => Math.hypot(x, y) < 0.8 && Math.hypot(x, y) > 0.5))];
    expect(depthAt(ring, 0, 0)).toBeCloseTo(depthAt(full, 0, 0), 5);
  });
  it("is a ball behind a shell of which only two arcs shine", () => {
    const deep = blownUp(picture((x, y) => Math.hypot(x, y) < 0.8 && Math.hypot(x, y) > 0.68 && Math.abs(x) > 0.3));
    expect(depthAt(deep, 0, 0)).toBeGreaterThan(0.6);
    expect(depthAt(deep, 0, 0)).toBeGreaterThan(1.5 * depthAt(deep, 0.7, 0));
  });
  it("is two bulbs behind an hourglass, thin at the waist", () => {
    const deep = blownUp(picture((x, y) => Math.hypot(x, Math.abs(y) - 0.42) < 0.42 || (Math.abs(x) < 0.12 && Math.abs(y) < 0.3)));
    expect(depthAt(deep, 0, 0)).toBeLessThan(0.8 * depthAt(deep, 0, 0.42));
  });
  it("is nothing behind a black picture, and no number is broken", () => {
    expect([...blownUp(picture(() => false))].every((v) => v === 0)).toBe(true);
    expect([...blownUp(picture(() => true))].every(Number.isFinite)).toBe(true);
  });
});

describe("how flat the body is pressed", () => {
  it("is flat for an eye on our side, and full from the side and from within", () => {
    expect(flatness([0, 0, 2.7])).toBe(0.02);
    expect(flatness([2.7, 0, 0])).toBe(1);
    expect(flatness([0, 0.2, 0.5])).toBe(1);
  });
  it("changes little by little on the way round and on the way in", () => {
    for (let a = 0; a < 90; a++) expect(Math.abs(flatness([2.7 * Math.sin((a * Math.PI) / 180), 0, 2.7 * Math.cos((a * Math.PI) / 180)]) - flatness([2.7 * Math.sin(((a + 1) * Math.PI) / 180), 0, 2.7 * Math.cos(((a + 1) * Math.PI) / 180)]))).toBeLessThan(0.06);
    for (let d = 3; d > 0; d -= 0.02) expect(Math.abs(flatness([0, 0, d]) - flatness([0, 0, d - 0.02]))).toBeLessThan(0.03);
  });
});

describe("the list of photographs", () => {
  const file = { format: "star-search-nebula-photos", version: 1, surveys: { hubble: { name: "ESA/Hubble", licence: "CC BY 4.0" } }, photos: [["Cat's Eye Nebula", 269.6, 66.6, 0.56, 6.9, "hubble/heic0414a", "NASA, ESA"]] };
  it("is read, with credit and terms, and a broken one is refused", () => {
    expect(parsePhotos(file).get("Cat's Eye Nebula")).toMatchObject({ half: 0.56, licence: "CC BY 4.0", credit: "NASA, ESA" });
    const [p] = file.photos;
    for (const bad of [[...p.slice(0, 6), ""], [p[0], 400, ...p.slice(2)], [...p.slice(0, 5), "nobody/1", p[6]], [p[0], p[1], p[2], 0, ...p.slice(4)]]) expect(() => parsePhotos({ ...file, photos: [bad] })).toThrow();
    expect(() => parsePhotos({ ...file, version: 2 })).toThrow();
  });
  it("says which clouds are round about something, so that their card can tell", () => {
    const [p] = file.photos, of = (name: string) => parsePhotos({ ...file, photos: [[name, ...p.slice(1)]] }).get(name)!.round;
    expect(["Butterfly Nebula", "Abell 39", "Orion Nebula"].map(of)).toEqual(["line", "point", undefined]);
  });
  it("makes the name of a file out of letters and digits alone", () => {
    expect(fileOf("Cat's Eye Nebula")).toBe("cat_s_eye_nebula");
    expect(fileOf("../../Secret.json")).toBe("_secret_json");
  });
  it("lays a picture with north up, west to the right, and its face to us", () => {
    const cloud = { name: "Orion Nebula", kind: "hii", ly: 1300 } as Cloud, photo = { ra: 83.8, dec: -5.4, half: 40 } as Photo;
    const north = fromSky(0, 90), { at, radiusLy, axes: [west, up, near] } = bodyOf(cloud, photo, north);
    expect(dot(near, unit(scaled(at, -1)))).toBeCloseTo(1, 9);
    expect(dot(up, north)).toBeGreaterThan(0.9);
    // A place a little farther west has a smaller right ascension.
    expect(dot(west, fromSky(82.8, -5.4))).toBeGreaterThan(0);
    expect(radiusLy).toBeCloseTo(photoRadius(photo, 1300), 9);
    expect(2 * radiusLy).toBeCloseTo(30.3, 0); // 80 minutes of arc at 1,300 light years
    expect(buildOf(cloud).tube).toBe(0);
  });
  it("stands as it did where it was published", () => {
    const photo = { ra: 85.2, dec: -2.5, turn: 90 } as Photo, north = fromSky(0, 90);
    // North was to the left there, so up was west.
    expect(dot(upOf(photo, north), fromSky(84.2, -2.5))).toBeGreaterThan(0.01);
    expect(dot(upOf(photo, north), north)).toBeCloseTo(0, 9);
    expect(dot(upOf({ ...photo, turn: 0 }, north), north)).toBeGreaterThan(0.99);
  });
});
