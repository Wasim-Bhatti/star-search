// Study tier: SUPPORTING
//
// Checks where things stand in the sky against Astropy, which works it out another way and with
// the corrections we leave out.
//
// Approach and trade-offs:
//   The values in `truth.json` were made once with Astropy 8 and are kept, so the test needs neither
//   Python nor a network. The margins are what our comments promise: a degree and a half for the Moon and
//   low things, half a degree for the rest.
import { describe, expect, it } from "vitest";
import { above, aid, compass, constellation, CONSTELLATIONS, eveningMonth, nightAt, parseBorders, reach, showing, toSky, worldInSky } from "./sky";
import { fromSky } from "../space/worlds";
import truth from "./truth.json";
import { readJson } from "./world.testing";

const borders = parseBorders(readJson("guide/borders.json"));
const constellationName = (code: string): string => CONSTELLATIONS[code as keyof typeof CONSTELLATIONS];
const SIRIUS = { ra: 101.28716, dec: -16.71612 };

describe("the sky over a place", () => {
  it("puts stars, the Sun, the Moon and planets where Astropy does", () => {
    for (const [name, lat, lon, days, high, towards] of truth.high as [string, number, number, number, number, number][]) {
      const got = above(name === "Sirius" ? SIRIUS : worldInSky(name, days), { lat, lon }, days);
      const most = name === "Moon" ? 1.2 : 0.5;
      expect(Math.abs(got.high - high), `${name} at ${lat}, ${lon}: ${got.high} for ${high}`).toBeLessThan(most);
      const turn = Math.abs(((got.towards - towards + 540) % 360) - 180) * Math.cos((high * Math.PI) / 180);
      expect(turn, `${name} at ${lat}, ${lon}: towards ${got.towards} for ${towards}`).toBeLessThan(most);
    }
  });
  it("names the constellation of any place as Astropy does", () => {
    const wrong = (truth.constellations as [number, number, string][]).filter(([ra, dec, code]) => {
      const row = constellation({ ra, dec }, borders);
      return !borders.some((b) => b[3] === code) || row !== constellationName(code);
    });
    expect(wrong).toEqual([]);
  });
  it("goes from the page's axes to the sky and back", () => {
    for (const [ra, dec] of [[0, 0], [101.3, -16.7], [266.4, -29], [359, 89]]) {
      const s = toSky(fromSky(ra, dec));
      expect(s.ra).toBeCloseTo(ra, 6);
      expect(s.dec).toBeCloseTo(dec, 6);
    }
  });
});

describe("a night", () => {
  const london = { lat: 51.5, lon: -0.1 };
  const day = (iso: string): number => Date.parse(iso) / 86_400_000 - 10_957.5;
  it("is the one under way, or the next one", () => {
    const noon = nightAt(london, day("2026-12-25T12:00:00Z"))!;
    expect((noon.from - day("2026-12-25T00:00:00Z")) * 24).toBeCloseTo(16.95, 0); // the Sun sets at 15:55 there
    expect((noon.to - day("2026-12-26T00:00:00Z")) * 24).toBeCloseTo(7.1, 0);
    const later = nightAt(london, day("2026-12-26T02:00:00Z"))!;
    expect(later.from).toBeCloseTo(day("2026-12-26T02:00:00Z"), 6);
    expect(later.to).toBeCloseTo(noon.to, 6);
    expect(nightAt(london, day("2026-12-26T06:00:00Z"))!.from).toBeGreaterThan(day("2026-12-26T16:00:00Z")); // an hour before dawn, the next night is meant
    expect(nightAt(london, day("2026-12-26T08:00:00Z"))!.from).toBeGreaterThan(day("2026-12-26T16:00:00Z"));
  });
  it("does not come in a polar summer", () => {
    expect(nightAt({ lat: 78, lon: 15 }, day("2027-06-21T12:00:00Z"))).toBeNull();
  });
  it("finds Sirius low in the south at Christmas in London, high in Sydney, and never from Svalbard", () => {
    const now = day("2026-12-25T12:00:00Z");
    const s = showing(() => SIRIUS, london, nightAt(london, now)!)!;
    expect(s.high).toBeCloseTo(90 - 51.5 - 16.7, 0);
    expect(compass(s.towards)).toBe("south");
    expect((s.best - day("2026-12-26T00:00:00Z")) * 24).toBeCloseTo(0.4, 0);
    const sydney = { lat: -33.9, lon: 151.2 };
    expect(showing(() => SIRIUS, sydney, nightAt(sydney, now)!)!.high).toBeGreaterThan(70);
    expect(reach(SIRIUS, 78).most).toBeLessThan(0);
    expect(reach({ ra: 0, dec: 89 }, 51.5).least).toBeGreaterThan(0); // the Pole Star never sets there
  });
  it("knows the season of well-known things", () => {
    expect(eveningMonth(SIRIUS.ra)).toBe("February");
    expect(eveningMonth(279.2)).toBe("August"); // Vega
    expect(eveningMonth(10.7)).toBe("November"); // Andromeda
  });
});

it("says what you need to see it", () => {
  expect(aid(-1.4, false)).toContain("own eyes, even from a town");
  expect(aid(3.4, true)).toContain("from a dark place");
  expect(aid(8.4, true)).toContain("small telescope");
  expect(aid(8.4, false)).toContain("binoculars");
  expect(aid(20, false)).toContain("observatories");
});
