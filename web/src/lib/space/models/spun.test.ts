// Study tier: SUPPORTING
//
// Approach and trade-offs:
//   The shapes are typed from papers, so the tests ask what must be true of any spinning star, and check the way of one
//   pole against a hand calculation. How it looks is for the eye (Regulus: an egg with a dark belt).
import { describe, expect, it } from "vitest";
import { refsFor } from "../../guide/cite";
import { dot, unit } from "../camera";
import { length } from "../frame";
import { fromSky } from "../worlds";
import { bulge, dimmer, poleOf, SPUN, spunLook, STRONGER } from "./spun";

const NORTH = fromSky(0, 90);
const RAD = Math.PI / 180;

describe("stars that bulge", () => {
  it("are wider and cooler at the waist, and not so wide that they would fly apart", () => {
    for (const s of Object.values(SPUN)) {
      expect(s.waist).toBeGreaterThan(s.pole);
      expect(s.waist / s.pole).toBeLessThan(1.5); // the most that gravity can hold (Roche)
      expect(s.kelvin[0]).toBeGreaterThan(s.kelvin[1]);
      expect(refsFor(s.by), s.by).toHaveLength(1);
    }
    expect(bulge(SPUN.Altair)).toBe(24);
  });

  it("lean as measured: Altair's pole 57.2 degrees from the way to us, and west of north", () => {
    const home = fromSky(297.6958, 8.8683), pole = poleOf(SPUN.Altair, home, NORTH);
    expect(length(pole)).toBeCloseTo(1, 9);
    expect(dot(pole, home)).toBeCloseTo(-Math.cos(57.2 * RAD), 9);
    const east = unit(fromSky(297.6958 + 90, 0));
    expect(dot(pole, east)).toBeCloseTo(Math.sin(57.2 * RAD) * Math.sin(-61.8 * RAD), 6);
  });

  it("have a waist as much darker as Planck's law says", () => {
    expect(dimmer(5772, 5772)).toBe(1);
    // By hand for Altair: exp(26160 / 8450) - 1 = 21.1 over exp(26160 / 6860) - 1 = 44.3.
    expect(dimmer(6860, 8450)).toBeCloseTo(0.476, 2);
    const { bright, flat } = spunLook(SPUN.Altair);
    expect(bright[1] / bright[0]).toBeCloseTo(0.476 ** STRONGER, 2);
    expect(flat).toBeCloseTo(1.634 / 2.029, 9);
  });
});
