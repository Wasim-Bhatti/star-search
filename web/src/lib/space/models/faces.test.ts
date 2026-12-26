// Study tier: SUPPORTING
//
// Answers about photographs of galaxies: read right, and used by the model.
// Approach and trade-offs: galaxies everybody can look up are read from the shipped files, since two lists out of
// step by one row would give each galaxy the arms of its neighbour, and nothing else would notice.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkFaces, FACE_BYTES, faceOf, NO_FACE, QUESTIONS } from "./faces";
import { galaxyRecipe } from "./recipe";

const even = () => 0.5;
const file = (name: string) => readFileSync(`public/data/space/${name}`);

describe("faceOf", () => {
  const two = new Uint8Array([4, 2, 80, 0, 0, 3, 65, 9, 90, 0, 0, ...new Array<number>(FACE_BYTES).fill(0)]);
  it("gives the sure answers, and leaves out the rest and what is not an answer", () => {
    expect(faceOf(two, 0)).toEqual({ arms: { answer: 2, sure: 80 }, bar: { answer: 3, sure: 65 }, kindBy: "program" });
    expect(faceOf(two, 1)).toEqual({});
  });
  it("knows nothing without a file, or past its end", () => {
    expect(faceOf(null, 0)).toBe(NO_FACE);
    expect(faceOf(two, 2)).toBe(NO_FACE);
  });
  it("refuses a file of another length", () => {
    expect(() => checkFaces(new ArrayBuffer(21), 2, "faces.bin")).toThrow(/21 bytes for 2/);
  });
});

it("has the words of the shipped list, in its order", () => {
  const listed = JSON.parse(file("faces.json").toString()) as { answers: unknown; bytes: string[] };
  expect(listed.answers).toEqual(QUESTIONS);
  expect(listed.bytes).toEqual(["flags", ...Object.keys(QUESTIONS).flatMap((q) => [q, `${q}_sure`])]);
});

it("shows textbook galaxies as they are", () => {
  const names = (JSON.parse(file("../deep/names.json").toString()) as { galaxies: string[] }).galaxies;
  const faces = new Uint8Array(file("faces.bin"));
  const [barred, plain] = ["NGC 1300", "Messier 74"].map((name) => {
    const row = names.indexOf(name);
    expect(row, name).toBeGreaterThan(-1);
    return faceOf(faces, row);
  });
  expect(barred).toMatchObject({ arms: { answer: 2 }, bar: { answer: 3 } });
  expect(plain.bar?.answer).toBe(1);
});

describe("a model with a face", () => {
  const sure = 80;
  const spiral = (face: Parameters<typeof galaxyRecipe>[5]) => galaxyRecipe(3, 3, 5e4, null, even, face);
  it("has the arms, the bar and the middle that were seen", () => {
    expect(spiral({ arms: { answer: 4, sure }, bar: { answer: 3, sure } })).toMatchObject({ arms: 4 });
    expect(spiral({ bar: { answer: 3, sure } }).bar).toBeGreaterThan(spiral({ bar: { answer: 2, sure } }).bar);
    expect(spiral({ bar: { answer: 1, sure } }).bar).toBe(0);
    expect(spiral({ wound: { answer: 1, sure } }).pitch).toBeLessThan(spiral({ wound: { answer: 3, sure } }).pitch);
    expect(spiral({ bulge: { answer: 4, sure } }).bulge).toBeGreaterThan(spiral({ bulge: { answer: 2, sure } }).bulge);
  });
  it("is out of shape only where something pulled at it", () => {
    expect(spiral({}).bent).toBe(0);
    expect(spiral({ merging: { answer: 3, sure } }).bent).toBeGreaterThan(0.3);
  });
  it("leaves a round galaxy round", () => {
    expect(galaxyRecipe(1, 0, 5e4, null, even, { arms: { answer: 2, sure }, bar: { answer: 3, sure } })).toEqual(galaxyRecipe(1, 0, 5e4, null, even));
  });
});
