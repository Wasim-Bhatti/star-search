// Study tier: SUPPORTING
//
// Real places on a galaxy's card. What is tried: that each leads to a star that is there, that the famous ones are on the
// list, that a place outside its galaxy is left out, and that the card's words say what is real and what is not.
//
// Approach and trade-offs:
//   The shipped files and the shipped map are used, since a place without a star would be a button that leads nowhere.
import { describe, expect, it } from "vitest";
import { unit } from "../../lib/space/camera";
import { starIn } from "../../lib/space/models/invented";
import { isSite, parseBlasts, parsePlaces } from "../../lib/space/models/placed";
import { galaxyRecipe } from "../../lib/space/models/recipe";
import { readJson, shippedWorld } from "../../lib/guide/world.testing";
import { SIGNS } from "./placelist";
import { honestWords, putUp, realIn } from "./realplaces";

const w = await shippedWorld();
const lists = [parsePlaces(readJson("space/galaxy-places.json")), parseBlasts(readJson("space/supernovae.json"))] as const;
const even = (n: number): number => (n * 0.618034) % 1;
/** The galaxy as it is drawn, from its row in shapes.bin. */
const placesOf = (galaxy: string) => {
  const index = w.deepNames!.galaxies.indexOf(galaxy);
  const [x, y, z, wide, code] = (w.universe as unknown as { shapes: Int8Array }).shapes.subarray(5 * index, 5 * index + 5), radiusLy = 100 * 10 ** (wide / 20);
  const model = { index, at: w.universe.placeOf({ kind: "deep", layer: "galaxies", index }), axis: unit([x, y, z]), radiusLy, seed: even(index), heart: 0, recipe: galaxyRecipe(Math.floor(code / 10), code % 10, radiusLy, null, even) };
  return { model, places: realIn(model, galaxy, lists) };
};

describe("real places in other galaxies", () => {
  it("lead each to a cloud or cluster of the list, or to a star that is there", () => {
    for (const galaxy of ["Messier 101", "Messier 33", "Messier 51a", "Messier 82"]) {
      const { model, places } = placesOf(galaxy);
      expect(places.length, galaxy).toBeGreaterThan(2);
      for (const { name, target, real } of places) {
        if (isSite(real)) {
          // The engine finds it by its place in the galaxy's own list.
          expect(target, name).toMatchObject({ kind: "site", galaxy: model.index });
          expect(lists[0].get(galaxy)![(target as { index: number }).index], name).toBe(real);
          continue;
        }
        if (target.kind !== "invented") throw new Error(name);
        expect(starIn({ ...model, apart: null }, target.size, target.cube), `${galaxy}: ${name}`).not.toBeNull();
      }
    }
  });
  it("have the famous ones, also a cluster outside the disc of its galaxy", () => {
    expect(placesOf("Large Magellanic Cloud").places.map((p) => p.name)).toContain("Tarantula Nebula");
    expect(placesOf("Messier 33").places[0].name).toBe("NGC 604");
    // It is drawn for itself and needs no star beside it. How deep it lies is a guess, and the card says so.
    expect(placesOf("Messier 31").places.find((p) => p.name === "Mayall II")).toMatchObject({ sure: false, target: { kind: "site" } });
  });
  it("put their name on the card of the star, and of two at one star the first", () => {
    const { places } = placesOf("Large Magellanic Cloud");
    expect(putUp(places)).toBe(true);
    expect(putUp(places)).toBe(false);
    for (const p of places.filter(({ target }) => target.kind === "invented")) expect(SIGNS.get(JSON.stringify(p.target))?.name).toBe(places.find((q) => JSON.stringify(q.target) === JSON.stringify(p.target))!.name);
  });
  it("say that the star is imagined, and where the depth is a guess", () => {
    for (const galaxy of ["Messier 101", "Messier 82"]) for (const p of placesOf(galaxy).places) {
      expect(honestWords(p).includes("imagined")).toBe(p.target.kind === "invented"); // a cloud is there, and no star is put before it
      expect(honestWords(p).includes("our guess")).toBe(!p.sure);
    }
    expect(placesOf("Messier 101").places.every((p) => p.sure)).toBe(true);
  });
});
