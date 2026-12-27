// Study tier: SUPPORTING
//
// The famous quasars: beams, jets and pictures against what was measured apart from what we use.
//
// Approach and trade-offs:
//   Homan and others 2021 list the speed, the angle and the Doppler factor of each beam. We use the
//   first two, so the third is a check on both our typing and our formula. Where jets lie on the sky is
//   checked by looking from home again: the angles must come out as they went in.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cross, dot, lookOf, plus, scaled, unit } from "../camera";
import { length, minus, type Vec3 } from "../frame";
import { fromSky } from "../worlds";
import { parseQuasars } from "../quasarstories";
import type { GalaxyModel } from "./show";
import { doppler, KNOWN, QuasarArt, wayOf } from "./quasars";

const NORTH = fromSky(0, 90);
const art = Object.create(QuasarArt.prototype) as QuasarArt;
Object.assign(art, { known: (name: string) => KNOWN[name] ?? null });

describe("beams", () => {
  it("come out with the Doppler factors that the same paper lists", () => {
    const listed = { "3C 273": 21.8, "3C 279": 140.2, "3C 454.3": 45.3, "BL Lacertae": 18.3, "OJ 287": 46.3, "CTA 102": 58.6, "S5 0014+81": 4.1, "TXS 0506+056": 1.8, "Markarian 421": 3.4, "Markarian 501": 2.6 };
    for (const [name, factor] of Object.entries(listed)) {
      const { gamma, theta } = KNOWN[name].beam!;
      expect(Math.abs(doppler(gamma, theta) / factor - 1), name).toBeLessThan(0.025);
    }
  });
  it("blind an eye that comes from home, fade beside the beam, and never go out", () => {
    const at: Vec3 = [3e9, -4e9, 1e9];
    const home = scaled(unit(at), -1e5), side = scaled(unit(cross(at, NORTH)), 1e5);
    expect(art.share("CTA 102", at, home, NORTH)).toBeCloseTo(1, 5);
    expect(art.share("CTA 102", at, side, NORTH)).toBeCloseTo(0.01, 5);
    expect(art.share("3C 273", at, side, NORTH)).toBeGreaterThan(0.89); // most of its light is not beamed
    expect(art.share("TON 618", at, side, NORTH)).toBe(1); // nothing known of a beam
  });
});

describe("the light in the middle", () => {
  const at: Vec3 = [3e9, -4e9, 1e9], home = scaled(unit(at), -1e5), side = scaled(unit(cross(at, NORTH)), 1e5);
  const lamp = (name: string, suns: number, eye = home, heart = 100) => art.lamp(name, { at, heart, radiusLy: 50_000 } as GalaxyModel, suns, eye, NORTH);
  it("is bluer round a light hole than round one of the heaviest, whose gas is cooler", () => {
    expect(lamp("3C 48", 5e8).tint[0]).toBeLessThan(0.4);
    expect(lamp("TON 618", 6.6e10).tint[0]).toBeGreaterThan(0.55);
  });
  it("is what a telescope measured beside the galaxy, where our lists give none", () => {
    expect(lamp("Markarian 421", 5e8, home, 0).times).toBeCloseTo(3.4e10 / 2.5e10, 6);
    expect(lamp("Markarian 421", 5e8, side, 0).times).toBeLessThan(0.1 * lamp("Markarian 421", 5e8, home, 0).times);
  });
  it("comes redder through dust, by the magnitudes in the paper", () => {
    const { suns, dust } = KNOWN["Markarian 231"].lamp!;
    [1.26, 1.54, 2.09].forEach((mag, i) => expect(dust![i]).toBeCloseTo(10 ** (-0.4 * (mag - 1.26)), 1));
    expect(suns / ((7.9e44 / 2.8e33) * 10 ** (-0.4 * 1.54))).toBeCloseTo(1, 1); // 2.8e33 erg a second is the Sun at that colour
    const { tint } = lamp("Markarian 231", 5e8);
    expect(tint[0]).toBeGreaterThan(tint[2]);
  });
});

describe("jets", () => {
  it("lie on the sky as measured, and come towards us", () => {
    for (const [name, { jet }] of Object.entries(KNOWN)) {
      if (jet === undefined) continue;
      const home = fromSky(187.3, 2.05);
      const way = wayOf(home, NORTH, jet.turn, jet.theta);
      expect(length(way)).toBeCloseTo(1, 9);
      expect(dot(way, home), name).toBeLessThan(0);
      const tip = scaled(way, jet.seen / Math.sin((jet.theta * Math.PI) / 180));
      const across = minus(tip, scaled(home, dot(tip, home)));
      expect(length(across) / jet.seen, name).toBeCloseTo(1, 6);
      // From north through east, east being where right ascension grows.
      const up = unit(minus(NORTH, scaled(home, dot(NORTH, home)))), east = unit(minus(fromSky(187.31, 2.05), home));
      const turn = ((Math.atan2(dot(across, east), dot(across, up)) * 180) / Math.PI + 360) % 360;
      expect(Math.abs(turn - jet.turn), name).toBeLessThan(0.1);
    }
  });
});

describe("the list", () => {
  const famous = parseQuasars(JSON.parse(readFileSync("public/data/space/famous-quasars.json", "utf8")));
  it("names quasars as the cards do", () => {
    const names = new Set([...famous.map((q) => q.name), "Messier 87"]);
    for (const name of Object.keys(KNOWN)) expect(names, name).toContain(name);
  });
  it("shows every quasar whose story says that it is seen more than once", () => {
    for (const q of famous) if (/seen (twice|four times)|^Four pictures/.test(q.what)) expect(KNOWN[q.name]?.seen, q.name).toBeDefined();
  });
  it("has the Twin Quasar's pictures 6.17 seconds of arc apart, as measured", () => {
    const [a, b] = KNOWN["Twin Quasar"].seen!.pictures;
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(6.17, 1);
  });
});

describe("where one stops at a long jet", () => {
  const fits = (ly: number) => ly / Math.tan(0.4); // half the height of the picture is 0.4 radians
  it.each(["3C 273", "3C 279", "PKS 0637-752"])("%s: the jet that comes near lies whole in the right half", (name) => {
    const m = { at: [3e9, -4e9, 1e9], radiusLy: 50_000 } as unknown as GalaxyModel;
    const pose = art.stand(name, m, NORTH, fits)!;
    const { eye, ahead, right, up } = lookOf(pose);
    for (const [share, side] of [[1, 1], [-1, -1]]) {
      const tip = minus(plus(m.at, scaled(art.way(name, m.at, NORTH)!, share * art.reach(name))), eye);
      const [x, y] = [right, up].map((d) => dot(tip, d) / dot(tip, ahead) / Math.tan(0.4));
      expect(Math.sign(x)).toBe(side);
      expect(Math.abs(x)).toBeLessThan(1); // so it fits a square window too
      expect(Math.abs(y)).toBeLessThan(0.4); // clear of the buttons below
    }
  });
  it("is nothing special where the jet is shorter than the galaxy", () => {
    expect(art.stand("Messier 87", { at: [3e7, 0, 0], radiusLy: 50_000 } as unknown as GalaxyModel, NORTH, fits)).toBeNull();
    expect(art.stand("TON 618", { at: [3e9, 0, 0], radiusLy: 50_000 } as unknown as GalaxyModel, NORTH, fits)).toBeNull();
  });
});
