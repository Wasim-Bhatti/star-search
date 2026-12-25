// Study tier: SUPPORTING
//
// Tests for the 3D view's geometry: places, flights and planets.
//
// Approach and trade-offs:
//   Three kinds of check. Outside answers: `truth.json` was worked out by Astropy (see
//   `src/starsearch/truth/space.py`), which shares no code with ours. A slow reference: the
//   flight formula is compared with a path found by walking its defining equations in tiny
//   steps. And rules that must always hold: from any star, two stars are as far apart as they
//   are from the Sun's point of view; a flight backwards is the same flight.
import { describe, expect, it } from "vitest";
import { absoluteMagnitude, directionError, length, magnitudeAt, minus, place, seenFrom, SUN_ABSOLUTE_MAG, type Vec3 } from "./frame";
import { planFlight, RHO } from "./flight";
import { daysSince2000, eccentricAnomaly, LY_PER_AU, orbitPath, PLANET_NAMES, planetPlace, type PlanetName } from "./planets";
import { anglesFor, basisFor, cross, dot, flyTo, GALAXY_UP, lookOf, project, type Pose } from "./camera";
import { ARMS, armRadius } from "./arms";
import { kindOf, starLook } from "./starlook";
import { axesNow, BODIES, bodyNamed, bodyPlace, ECLIPTIC_POLE, KM_PER_LY, moonPlace, orbitLy, sunOverhead } from "./worlds";
import truth from "./truth.json";

const degreesApart = (a: Vec3, b: Vec3): number =>
  (Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (length(a) * length(b)))) * 180) / Math.PI;

describe("places", () => {
  it("agree with Astropy", () => {
    for (const t of truth.places) {
      const off = length(minus(place(t.l, t.b, t.ly), t.xyz as unknown as Vec3));
      expect(off / t.ly).toBeLessThan(1e-12);
    }
  });
  it("seen from the Sun give back the same angles", () => {
    for (const t of truth.places) {
      const s = seenFrom([0, 0, 0], place(t.l, t.b, t.ly));
      expect(s.lDeg).toBeCloseTo(t.l, 9);
      expect(s.bDeg).toBeCloseTo(t.b, 9);
      expect(s.ly / t.ly).toBeCloseTo(1, 12);
    }
  });
  it("keep every distance between two things, whoever looks", () => {
    const pts = truth.places.slice(0, 6).map((t) => place(t.l, t.b, Math.min(t.ly, 5000)));
    const eye = place(100, 20, 300);
    for (const a of pts)
      for (const b of pts) {
        const [sa, sb] = [seenFrom(eye, a), seenFrom(eye, b)];
        const apart = length(minus(place(sa.lDeg, sa.bDeg, sa.ly), place(sb.lDeg, sb.bDeg, sb.ly)));
        expect(apart).toBeCloseTo(length(minus(a, b)), 6);
      }
  });
  it("put the Sun in Cassiopeia, at magnitude 0.45, from Alpha Centauri", () => {
    const alpha = place(315.73, -0.68, 4.344);
    const sun = seenFrom(alpha, [0, 0, 0]);
    expect(sun.lDeg).toBeCloseTo(135.73, 6);
    expect(sun.bDeg).toBeCloseTo(0.68, 6);
    expect(magnitudeAt(SUN_ABSOLUTE_MAG, 32.6156, sun.ly)).toBeCloseTo(0.45, 2);
  });
  it("turn our own distance error into the right angle", () => {
    const star: Vec3 = [200, 0, 0];
    expect(directionError([0, 0, 0], star, 20)).toBe(0); // from here it cannot shift at all
    expect(directionError([200, 100, 0], star, 20)).toBeCloseTo(11.31, 2);
    expect(directionError([400, 0, 0], star, 20)).toBeCloseTo(0, 6); // from straight behind
  });
  it("make a star 100 times fainter from ten times as far", () => {
    expect(magnitudeAt(1, 5, 50)).toBeCloseTo(6, 12);
    expect(absoluteMagnitude(-1.46, 8.6)).toBeCloseTo(1.43, 1); // Sirius
  });
});

describe("a flight", () => {
  const legs: [number, number, number][] = [[10, 1, 1], [0.01, 3, 0.2], [4.2, 1e-4, 1e-3], [2.5e6, 1e-9, 3e5], [1e9, 40, 1e-8]];
  it("starts and ends exactly where it should", () => {
    for (const [span, a, b] of legs) {
      const f = planFlight(span, a, b);
      expect(f.at(0)).toEqual({ left: 1, width: a });
      expect(f.at(1)).toEqual({ left: 0, width: b });
      expect(f.at(1e-9).width / a).toBeCloseTo(1, 5);
      expect(f.at(1 - 1e-9).width / b).toBeCloseTo(1, 5);
      expect((f.at(1 - 1e-6).left * span) / b).toBeLessThan(0.01);
    }
  });
  it("has no jump where the two halves meet, and moves at an even speed throughout", () => {
    for (const [span, a, b] of legs) {
      const f = planFlight(span, a, b);
      const n = 4000;
      const each = f.length / n;
      for (let i = 1; i <= n; i++) {
        const [p, q] = [f.at((i - 1) / n), f.at(i / n)];
        const w = Math.sqrt(p.width * q.width);
        // The cost the paper defines: a sideways step over the width, and a zoom over rho.
        const cost = Math.hypot((RHO * ((p.left - q.left) * span)) / w, Math.log(q.width / p.width) / RHO);
        if (i % 37 === 0 || i === n / 2) expect(cost / each).toBeCloseTo(1, 2);
      }
    }
  });
  it("is no longer than any path bent away from it", () => {
    const f = planFlight(10, 1, 1);
    const walk = (bend: number) => {
      let sum = 0;
      for (let i = 1; i <= 2000; i++) {
        const v = (t: number) => ({ x: (1 - f.at(t).left) * 10, w: f.at(t).width * (1 + bend * Math.sin(Math.PI * t)) });
        const [p, q] = [v((i - 1) / 2000), v(i / 2000)];
        sum += Math.hypot((RHO * (q.x - p.x)) / Math.sqrt(p.w * q.w), Math.log(q.w / p.w) / RHO);
      }
      return sum;
    };
    for (const bend of [-0.3, -0.1, 0.1, 0.4]) expect(walk(bend)).toBeGreaterThan(walk(0));
  });
  it("back again is the same path", () => {
    const [there, back] = [planFlight(50, 2, 0.3), planFlight(50, 0.3, 2)];
    for (const t of [0.1, 0.4, 0.7]) {
      expect(back.at(1 - t).width).toBeCloseTo(there.at(t).width, 9);
      expect(back.at(1 - t).left).toBeCloseTo(1 - there.at(t).left, 9);
    }
  });
  it("on the spot is a plain zoom, and nonsense is refused", () => {
    expect(planFlight(0, 1, 100).at(0.5).width).toBeCloseTo(10, 9);
    expect(() => planFlight(1, 0, 1)).toThrow(RangeError);
    expect(() => planFlight(NaN, 1, 1)).toThrow(RangeError);
  });
});

describe("the planets", () => {
  const names = new Map<string, PlanetName>(PLANET_NAMES.map((n) => [n === "Earth" ? "earth-moon-barycenter" : n.toLowerCase(), n]));
  it("are where Astropy puts them, on five days from 1850 to 2049", () => {
    for (const t of truth.planets) {
      const p = planetPlace(names.get(t.name)!, t.day);
      const au = t.au as unknown as Vec3;
      expect(degreesApart(p, au), `${t.name} ${t.day}`).toBeLessThan(0.2);
      expect(length(p) / LY_PER_AU / length(au), `${t.name} ${t.day}`).toBeCloseTo(1, 2);
    }
  });
  it("sit on the line drawn for their orbit", () => {
    const day = daysSince2000(new Date("2026-12-24T12:00:00Z"));
    expect(day).toBe(9854);
    for (const n of PLANET_NAMES) {
      const p = planetPlace(n, day);
      const nearest = Math.min(...orbitPath(n, day, 4000).map((q) => length(minus(p, q))));
      expect(nearest / length(p)).toBeLessThan(0.0015);
    }
  });
  it("solve Kepler's equation for any ellipse", () => {
    for (const e of [0, 0.02, 0.25, 0.7, 0.97])
      for (let m = -9; m < 9; m += 0.37) {
        const E = eccentricAnomaly(m, e);
        const back = E - e * Math.sin(E);
        expect(Math.cos(back)).toBeCloseTo(Math.cos(m), 9);
        expect(Math.sin(back)).toBeCloseTo(Math.sin(m), 9);
      }
  });
  it("refuse a year their numbers were not made for", () => {
    expect(() => planetPlace("Mars", 366 * 60 * 1)).toThrow(RangeError);
  });
});

describe("the Solar System's bodies", () => {
  it("have the Sun overhead at the place Astropy says", () => {
    const earth = bodyNamed("Earth")!;
    for (const t of truth.sun_overhead) {
      const s = sunOverhead(earth, t.day);
      expect(Math.abs(((s.lon - t.lon + 540) % 360) - 180)).toBeLessThan(0.5);
      expect(Math.abs(s.lat - t.lat)).toBeLessThan(0.2);
    }
  });
  it("have the Moon where Astropy puts it", () => {
    for (const t of truth.moon) {
      const at = moonPlace(t.day);
      const au = t.au as unknown as Vec3;
      expect(degreesApart(at, au)).toBeLessThan(0.3);
      expect(length(at) / LY_PER_AU / length(au)).toBeCloseTo(1, 2);
    }
  });
  it("give moons their distance, and one face to the planet", () => {
    const io = bodyNamed("Io")!;
    const at = bodyPlace(io, 9854);
    const toJupiter = minus(planetPlace("Jupiter", 9854), at);
    expect(Math.abs(length(toJupiter) * KM_PER_LY - 421800)).toBeLessThan(421800 * 0.0045); // its orbit is an ellipse, squashed by 0.4%
    expect(degreesApart(axesNow(io, 9854, at)[0], toJupiter)).toBeLessThan(1e-3);
  });
  it("turn axes that are square and right-handed", () => {
    for (const b of BODIES) {
      const [x, y, z] = axesNow(b, 9854, bodyPlace(b, 9854));
      const det = x[0] * (y[1] * z[2] - y[2] * z[1]) - x[1] * (y[0] * z[2] - y[2] * z[0]) + x[2] * (y[0] * z[1] - y[1] * z[0]);
      expect(det, b.name).toBeCloseTo(1, 9);
    }
  });
  it("know the size of an orbit from its year", () => {
    expect(orbitLy(365.256, 1) / LY_PER_AU).toBeCloseTo(1, 4);
    expect(orbitLy(11.186, 0.122) / LY_PER_AU).toBeCloseTo(0.0485, 3); // Proxima b (Faria et al. 2022)
  });
});

describe("the camera", () => {
  const pose: Pose = { focus: place(120, 30, 50), dist: 4, yaw: 1, pitch: 0.4, basis: GALAXY_UP };
  it("keeps what it circles in the middle", () => {
    const look = lookOf(pose);
    const p = project(look, 1.7, pose.focus);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.y).toBeCloseTo(0, 9);
    expect(p.depth).toBeCloseTo(4, 9);
    expect(length(minus(look.eye, pose.focus))).toBeCloseTo(4, 9);
  });
  it("has three square directions, with up pointing up", () => {
    for (const basis of [GALAXY_UP, basisFor(ECLIPTIC_POLE)]) {
      const l = lookOf({ ...pose, basis });
      expect(dot(l.right, l.up)).toBeCloseTo(0, 12);
      expect(dot(l.right, l.ahead)).toBeCloseTo(0, 12);
      expect(dot(l.up, basis[2])).toBeGreaterThan(0);
      expect(dot(l.right, basis[2])).toBeCloseTo(0, 12);
      expect(dot(cross(l.right, l.up), l.ahead)).toBeCloseTo(-1, 12);
    }
  });
  it("shows the sky from inside, not mirrored: from the Sun, l = 90 is to the left of the centre", () => {
    const { yaw, pitch } = anglesFor([-1, 0, 0], GALAXY_UP); // eye beyond the focus, looking to the centre
    const look = lookOf({ focus: [0, 0, 0], dist: 0, yaw, pitch, basis: GALAXY_UP });
    expect(dot(look.ahead, [1, 0, 0])).toBeCloseTo(1, 9);
    expect(project(look, 1, place(10, 0, 100)).x).toBeLessThan(0);
    expect(project(look, 1, place(0, 10, 100)).y).toBeGreaterThan(0);
  });
  it("flies from a planet to a galaxy and lands exactly", () => {
    const from: Pose = { focus: [1.5e-5, 0, 0], dist: 1e-8, yaw: 3, pitch: -0.2, basis: basisFor(ECLIPTIC_POLE) };
    const to: Pose = { focus: place(121, -21, 2.5e6), dist: 2e5, yaw: -3, pitch: 0.7, basis: GALAXY_UP };
    const f = flyTo(from, to);
    expect(f.length).toBeGreaterThan(20);
    expect(f.at(1)).toEqual(to);
    expect(f.at(0).dist).toBeCloseTo(from.dist, 12);
    for (let t = 0; t <= 1; t += 0.05) {
      const p = f.at(t);
      expect([...p.focus, p.dist, p.yaw, p.pitch].every(Number.isFinite)).toBe(true);
      expect(length(p.basis[2])).toBeCloseTo(1, 9);
    }
    // And it goes the short way round: 3 to -3 passes pi, not zero.
    expect(Math.abs(f.at(0.5).yaw)).toBeGreaterThan(2.9);
  });
});

describe("how a star is drawn", () => {
  const sun = { kelvin: 5772, radiusSuns: 1, lightSuns: 1 };
  it("follows its kind", () => {
    expect(kindOf(sun)).toBe("Sun-like star");
    expect(kindOf({ kelvin: 3600, radiusSuns: 764, lightSuns: 90_000 })).toBe("supergiant"); // Betelgeuse
    expect(kindOf({ kelvin: 4286, radiusSuns: 25.4, lightSuns: 170 })).toBe("giant"); // Arcturus
    expect(kindOf({ kelvin: 2900, radiusSuns: 0.15, lightSuns: 0.0016 })).toBe("red dwarf"); // Proxima
    expect(kindOf({ kelvin: 25_000, radiusSuns: 0.0084, lightSuns: 0.026 })).toBe("white dwarf"); // Sirius B
    expect(kindOf({ kelvin: 9845, radiusSuns: 1.71, lightSuns: 24.7 })).toBe("white star"); // Sirius A
  });
  it("gives a supergiant a few big cells and the Sun many small ones", () => {
    const [big, small] = [starLook({ kelvin: 3600, radiusSuns: 764, lightSuns: 90_000 }, 1), starLook(sun, 1)];
    expect(big.cells).toBeLessThan(10);
    expect(small.cells).toBeGreaterThan(4 * big.cells);
    expect(starLook({ kelvin: 15_000, radiusSuns: 3, lightSuns: 400 }, 1).boil).toBeLessThan(0.05);
  });
});

describe("the Milky Way's arms", () => {
  it("pass the points where they were measured", () => {
    for (const a of ARMS) expect(armRadius(a, a.kink)).toBeCloseTo(a.kpc, 9);
    // The Sun is 8.15 kiloparsecs out, just inside the Local arm's middle.
    expect(armRadius(ARMS.find((a) => a.name === "Local")!, 0)).toBeCloseTo(8.53, 2);
  });
  it("wind the right way: further out as you go against the galaxy's turning", () => {
    for (const a of ARMS) expect(armRadius(a, a.range[0] - 60)).toBeGreaterThan(armRadius(a, a.range[0]));
  });
});
