// Study tier: PLUMBING
//
// The mark rules: sure is a filled dot, rough is hollow, unknown is a faint dot on the outer
// ring; size from the star's brightness; a glow where the star is visible by eye.
import { describe, expect, it } from "vitest";
import { DIST_ROUGH, DIST_SURE, DIST_UNKNOWN, GLOW_MAG_LIMIT } from "../data";
import {
  LABEL_DIM, markFor, markKind, placeOnScreen, ROUGH_MIN_RADIUS_PX, UNKNOWN_MAX_RADIUS_PX, UNKNOWN_MIN_RADIUS_PX, UNKNOWN_OPACITY,
} from "./marks";
import { layoutFor } from "./camera";

describe("which mark a distance class gets", () => {
  it("sure is filled, rough is hollow, unknown is direction only", () => {
    expect(markKind(DIST_SURE)).toBe("filled");
    expect(markKind(DIST_ROUGH)).toBe("hollow");
    expect(markKind(DIST_UNKNOWN)).toBe("direction-only");
  });
});

describe("what each mark looks like", () => {
  it("a sure star is a filled dot of the radius the adapter worked out", () => {
    expect(markFor(DIST_SURE, 1.2, 9, false, false)).toEqual({ kind: "filled", radiusPx: 1.2, opacity: 1, glowRadiusPx: 0 });
  });

  it("a rough star is a hollow ring, never smaller than 2.5 px so the hole can be seen", () => {
    const small = markFor(DIST_ROUGH, 0.6, 9, false, false);
    expect(small.kind).toBe("hollow");
    expect(small.radiusPx).toBe(ROUGH_MIN_RADIUS_PX);
    expect(markFor(DIST_ROUGH, 2.8, 9, false, false).radiusPx).toBe(2.8);
  });

  it("an unknown star is a small faint dot", () => {
    const m = markFor(DIST_UNKNOWN, 2.5, 9, false, false);
    expect(m.kind).toBe("direction-only");
    expect(m.radiusPx).toBe(UNKNOWN_MAX_RADIUS_PX);
    expect(m.opacity).toBe(UNKNOWN_OPACITY);
    expect(m.glowRadiusPx).toBe(0);
    expect(markFor(DIST_UNKNOWN, 0.55, 13, false, false).radiusPx).toBe(UNKNOWN_MIN_RADIUS_PX); // never a speck
  });

  it("a glow appears where the magnitude is 6 or brighter (visible by eye), and only for known distances", () => {
    expect(GLOW_MAG_LIMIT).toBe(6);
    expect(markFor(DIST_SURE, 1.5, 6, false, false).glowRadiusPx).toBeGreaterThan(5);
    expect(markFor(DIST_SURE, 1.5, 6.01, false, false).glowRadiusPx).toBe(0);
    expect(markFor(DIST_ROUGH, 1.5, 0, false, false).glowRadiusPx).toBeGreaterThan(5);
    expect(markFor(DIST_UNKNOWN, 1.5, 0, false, false).glowRadiusPx).toBe(0);
  });

  it("dust is a half-pixel dot at 40% opacity, with no glow and no ring", () => {
    expect(markFor(DIST_SURE, 2.8, 0, true, false)).toEqual({ kind: "filled", radiusPx: 0.5, opacity: 0.4, glowRadiusPx: 0 });
    expect(markFor(DIST_ROUGH, 2.8, 0, true, false).kind).toBe("filled");
  });

  it("a star under a label is dimmed to a quarter", () => {
    expect(LABEL_DIM).toBe(0.25);
    expect(markFor(DIST_SURE, 1.2, 9, false, true).opacity).toBe(0.25);
    expect(markFor(DIST_UNKNOWN, 1.2, 9, false, true).opacity).toBeCloseTo(UNKNOWN_OPACITY * 0.25, 12);
  });
});

describe("placeOnScreen", () => {
  const layout = layoutFor({ width: 1000, height: 800 });
  const derived = {
    distClass: Uint8Array.of(DIST_SURE, DIST_UNKNOWN),
    xLy: Float32Array.of(2, NaN),
    yDownLy: Float32Array.of(-3, NaN),
    dirX: Float32Array.of(0.6, 0.6),
    dirY: Float32Array.of(0.8, 0.8),
  };

  it("scales a known star by the zoom, and an unknown one by the ring only", () => {
    const o = { x: 0, y: 0 };
    placeOnScreen(derived as never, 0, layout, 10, o);
    expect(o).toEqual({ x: 520, y: 370 });
    placeOnScreen(derived as never, 1, layout, 10, o);
    expect(o.x).toBeCloseTo(500 + 0.6 * layout.outerRingPx, 3); // the star's direction is a 32-bit float
    expect(o.y).toBeCloseTo(400 + 0.8 * layout.outerRingPx, 3);
    const first = { ...o };
    placeOnScreen(derived as never, 1, layout, 1e6, o);
    expect(o).toEqual(first);
  });
});
