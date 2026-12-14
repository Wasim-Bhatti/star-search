// Study tier: PLUMBING
//
// What is handed to the graphics card: one entry per star, never a NaN, and an unknown
// distance holds a direction, not a distance.
import { describe, expect, it } from "vitest";
import { fixtureSource } from "../data/testing";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN, loadCatalogue } from "../data";
import { INFO_CLASS_MASK, INFO_GLOW, INFO_KEPT, buildStarBuffers } from "./buffers";

describe("star buffers", () => {
  it("holds one entry per star and no NaN or infinity anywhere", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const b = buildStarBuffers(stars);
    expect(b.count).toBe(50);
    expect(b.pos.length).toBe(100);
    expect(b.colour.length).toBe(200);
    expect(b.size.length).toBe(50);
    expect(b.info.length).toBe(50);
    expect(Array.from(b.pos).every(Number.isFinite)).toBe(true);
    expect(Array.from(b.size).every(Number.isFinite)).toBe(true);
  });

  it("copies the adapter's position for a known star, and the unit direction for an unknown one", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const d = stars.derived;
    const b = buildStarBuffers(stars);
    let unknown = 0;
    for (let i = 0; i < b.count; i++) {
      const cls = b.info[i] & INFO_CLASS_MASK;
      expect(cls).toBe(d.distClass[i]);
      if (cls === DIST_UNKNOWN) {
        unknown++;
        expect(b.pos[2 * i]).toBe(d.dirX[i]);
        expect(b.pos[2 * i + 1]).toBe(d.dirY[i]);
        expect(Math.hypot(b.pos[2 * i], b.pos[2 * i + 1])).toBeCloseTo(1, 5); // a direction, so length one
      } else {
        expect(b.pos[2 * i]).toBe(d.xLy[i]);
        expect(b.pos[2 * i + 1]).toBe(d.yDownLy[i]);
      }
    }
    expect(unknown).toBe(8);
    expect(Array.from(b.info).filter((v) => (v & INFO_CLASS_MASK) === DIST_SURE).length).toBe(35);
    expect(Array.from(b.info).filter((v) => (v & INFO_CLASS_MASK) === DIST_ROUGH).length).toBe(7);
  });

  it("marks a glow for every star of magnitude 6 or brighter, and no star as kept to begin with", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const b = buildStarBuffers(stars);
    const mag = stars.column("mag");
    for (let i = 0; i < b.count; i++) {
      expect((b.info[i] & INFO_GLOW) !== 0, `row ${i}`).toBe(mag[i] <= 6);
      expect(b.info[i] & INFO_KEPT).toBe(0);
    }
  });

  it("shares the adapter's colour and dot size arrays rather than copying them", async () => {
    const stars = await loadCatalogue(fixtureSource());
    const b = buildStarBuffers(stars);
    expect(b.colour).toBe(stars.derived.colourRgba);
    expect(b.size).toBe(stars.derived.dotRadiusPx);
  });
});
