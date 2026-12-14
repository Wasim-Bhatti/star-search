// Study tier: PLUMBING
//
// The level-of-detail rule: a star closer to the centre than 24 px becomes dust, unless it
// is labelled or chosen.
import { describe, expect, it } from "vitest";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN } from "../data";
import { DUST_DOT_RADIUS_PX, DUST_OPACITY, DUST_RADIUS_PX, dustCircleVisible, isDust } from "./lod";

describe("level of detail", () => {
  it("states the rule in numbers: 24 px, a dot of 0.5 px at 40% opacity", () => {
    expect(DUST_RADIUS_PX).toBe(24);
    expect(DUST_DOT_RADIUS_PX).toBe(0.5);
    expect(DUST_OPACITY).toBe(0.4);
  });

  it("turns a star closer than 24 px into dust, and keeps one exactly 24 px away", () => {
    expect(isDust(0, false, DIST_SURE)).toBe(true);
    expect(isDust(23.99, false, DIST_SURE)).toBe(true);
    expect(isDust(24, false, DIST_SURE)).toBe(false);
    expect(isDust(300, false, DIST_SURE)).toBe(false);
  });

  it("never turns a labelled or chosen star into dust", () => {
    expect(isDust(3, true, DIST_SURE)).toBe(false);
    expect(isDust(3, true, DIST_ROUGH)).toBe(false);
  });

  it("applies to hollow marks too, and never to the outer ring", () => {
    expect(isDust(10, false, DIST_ROUGH)).toBe(true);
    expect(isDust(10, false, DIST_UNKNOWN)).toBe(false); // an unknown-distance star is never near the centre
  });

  it("shows the dust circle only once it would hold the nearest real star (4 light years)", () => {
    expect(dustCircleVisible(28.3)).toBe(false); // 24 px is 0.85 ly: nothing inside
    expect(dustCircleVisible(6)).toBe(true); // 24 px is 4.0 ly
    expect(dustCircleVisible(2.8)).toBe(true); // 8.6 ly
    expect(dustCircleVisible(6.1)).toBe(false);
  });
});
