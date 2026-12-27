// Study tier: SUPPORTING
//
// The two or three numbers at the top of a card: how big, how far, how hot, each beside something
// one knows, and each with a word on how sure it is.
//
// Approach and trade-offs:
//   Few, and the same few for everything of a kind, so that two stars can be compared at a
//   glance. Distance is told as the time light needs, because "8.6 years" is a number a child has
//   lived through and "81 trillion km" is not. The word for how sure a number is follows from
//   where our files got it, never from how it looks: "measured" is for what an instrument saw, "worked
//   out" for what follows from that by a law, "measured roughly" where the error is
//   large, "guessed" for what is only usual for its kind.
import { DIST_ROUGH, widthSeen, type Catalogue } from "../../lib/data";
import { howKnown } from "../../lib/guide/cite";
import { formatLy } from "../../lib/render";
import type { Target, Universe } from "../../lib/space/engine";
import { lightTook } from "../../lib/space/field";
import { length, minus } from "../../lib/space/frame";
import { holeRadiusLy } from "../../lib/space/models/recipe";
import { LY_PER_AU } from "../../lib/space/planets";
import { bodyNamed, bodyPlace, EARTH_RADIUS_LY, KM_PER_LY, widthOf } from "../../lib/space/worlds";
import { kindOf } from "../../lib/space/starlook";
import { warmthOf } from "../../lib/space/systems";

export type Sure = "measured" | "worked out" | "measured roughly" | "guessed";
export type Reading = {
  readonly name: string; readonly value: string; readonly sure: Sure;
  /** What is drawn over it: two discs to one scale, or a mark on a line from little to much (0 to 1). */
  readonly draw: { readonly kind: "sizes"; readonly it: number; readonly than: number; readonly known: string } | { readonly kind: "line"; readonly at: number; readonly heat: boolean };
};

const about = (x: number, figures = 2): string => {
  const r = Number(x.toPrecision(figures));
  return r >= 1e6 ? formatLy(r) : r.toLocaleString("en-GB", { maximumSignificantDigits: figures });
};
const YEAR = 365.25 * 86_400;
/** "8.3 minutes", "4.2 years", "2.5 million years". */
export function spell(years: number): string {
  const s = years * YEAR;
  const of = (n: number, one: string): string => `${about(n)} ${one}${about(n) === "1" ? "" : "s"}`;
  if (s < 90) return of(s, "second");
  if (s < 5400) return of(s / 60, "minute");
  if (s < 129_600) return of(s / 3600, "hour");
  if (years < 1.5) return of(s / 86_400, "day");
  // why finer: rounded to two digits the light of the farthest galaxy, 13.5 billion years, would be older than the universe.
  if (years >= 1e10) return `${(years / 1e9).toFixed(1).replace(/\.0$/, "")} billion years`;
  return of(years, "year");
}
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** From one second of light to the age of the universe, in equal steps of ten times. */
export const wayAlong = (years: number): number => clamp(Math.log(Math.max(years * YEAR, 1)) / Math.log(13.8e9 * YEAR));
/** From the coldest there is to a very hot star; people's own temperatures lie near a third. */
export const heatAlong = (kelvin: number): number => clamp(Math.log(Math.max(kelvin, 30) / 30) / Math.log(40_000 / 30));

const light = (ly: number, sure: Sure): Reading => ({ name: "Its light took", value: spell(ly), sure, draw: { kind: "line", at: wayAlong(ly), heat: false } });
/** Far out space has stretched while the light was on its way, so it took fewer years than the galaxy is now light years away. */
const farOff = (ly: number): Reading => light(lightTook(ly), ly < 3e9 ? "measured" : "worked out");
const heat = (name: string, kelvin: number, sure: Sure): Reading => ({ name, value: `${about(kelvin - 273.15)} °C`, sure, draw: { kind: "line", at: heatAlong(kelvin), heat: true } });
const wide = (it: number, than: number, known: string, sure: Sure, value: string): Reading => ({ name: "Width", value, sure, draw: { kind: "sizes", it, than, known } });
/** "1.7 Suns", "15% of the Sun". */
export const against = (ratio: number, one: string, many: string): string => (ratio > 0.95 && ratio < 1.05 ? `1 ${one}` : ratio >= 1 ? `${about(ratio)} ${many}` : ratio >= 0.01 ? `${about(ratio * 100)}% of ${one === "Milky Way" ? "ours" : `the ${one}`}` : `1/${about(1 / ratio)} of the ${one}`);
const MILKY = 100_000;

export function readings(t: Target, u: Universe, stars: Catalogue, days: number, near: boolean): readonly Reading[] {
  const beside = u.sleeper(t);
  if (beside !== null || near) {
    const hole = beside ?? u.hole(t);
    if (hole === null) return [];
    const told = beside === null ? u.hole(t)!.told : null;
    const guess = beside === null && u.hole(t)!.source === null && told?.how !== "measured";
    const km = 2 * holeRadiusLy(hole.suns) * KM_PER_LY;
    return [
      { name: "Weight", value: `${about(hole.suns)} Suns`, sure: told?.how === "estimated" ? "worked out" : guess ? "guessed" : "measured", draw: { kind: "line", at: clamp(Math.log10(hole.suns) / 10.5), heat: false } },
      { name: "Width", value: km > 1.4e6 ? against(km / 1.392e6, "Sun", "Suns") : `${about(km)} km`, sure: guess ? "guessed" : "worked out", draw: { kind: "line", at: clamp(Math.log10(km) / 11), heat: false } },
      farOff(beside?.ly ?? length(hole.at)),
    ];
  }
  switch (t.kind) {
    case "sun": return [wide(109.1, 1, "Earth", "measured", "109 Earths"), light(LY_PER_AU, "measured"), heat("Surface", 5772, "measured")];
    case "body": {
      const b = bodyNamed(t.name)!;
      const earths = b.radiusKm / KM_PER_LY / EARTH_RADIUS_LY;
      if (t.name === "Earth") return [{ name: "Width", value: "12,742 km", sure: "measured", draw: { kind: "sizes", it: 1, than: 0.2727, known: "Moon" } }];
      const far = length(minus(bodyPlace(b, days), bodyPlace(bodyNamed("Earth")!, days)));
      return [wide(earths, 1, "Earth", "measured", against(earths, "Earth", "Earths")), { ...light(far, "worked out"), name: "Its light takes" }];
    }
    case "star": {
      const n = u.starNumbers(t.row);
      // Until the names of the sources are here, no more than "worked out" is claimed.
      const known = (source: "teff_source" | "radius_source", value: number): Sure => (stars.has(source) ? howKnown(stars.label(source, t.row)) : value > 0 ? "worked out" : "guessed");
      const spun = u.spunOf(t) !== null; // its shape was measured, and that paper's width is the one shown
      const ly = stars.derived.distLy[t.row];
      return [
        wide(n.radiusSuns, 1, "Sun", spun ? "measured" : known("radius_source", stars.column("radius_rsun")[t.row]), against(n.radiusSuns, "Sun", "Suns")),
        light(ly, stars.derived.distClass[t.row] === DIST_ROUGH ? "measured roughly" : "measured"),
        heat("Surface", n.kelvin, known("teff_source", stars.column("teff_k")[t.row])),
      ];
    }
    case "far": {
      const n = u.farNumbers(t);
      const elsewhere = u.farStarFacts(t); // its distance is seldom its own there
      if (elsewhere !== null) return [
        ...(n === null ? [] : [wide(n.radiusSuns, 1, "Sun", "guessed", against(n.radiusSuns, "Sun", "Suns"))]), light(elsewhere.ly, elsewhere.depth === "beat" ? "worked out" : "measured roughly"),
        ...(elsewhere.kelvin === null ? [] : [heat("Surface", elsewhere.kelvin, "worked out")]),
      ];
      if (n === null) return [];
      return [
        wide(n.radiusSuns, 1, "Sun", "guessed", against(n.radiusSuns, "Sun", "Suns")), light(length(u.placeOf(t)), "measured"),
        ...(n.measured ? [heat("Surface", n.kelvin, "worked out")] : []),
      ];
    }
    case "invented": {
      const s = u.inventedStar(t);
      return s === null ? [] : [wide(s.radiusSuns, 1, "Sun", "guessed", against(s.radiusSuns, "Sun", "Suns")), light(length(s.place), "measured roughly"), heat("Surface", s.kelvin, "guessed")];
    }
    case "host": {
      const system = u.systemOf(t);
      if (system === null) return [];
      const { numbers: n } = system;
      const [host] = [u.hosts[t.index]];
      return [
        wide(n.radiusSuns, 1, "Sun", host.radius === null || host.unseen ? "guessed" : "measured", kindOf(n) === "pulsar" ? "24 km" : against(n.radiusSuns, "Sun", "Suns")), light(host.ly, host.lyOff === null ? "measured" : "measured roughly"),
        ...(host.heat === null || host.unseen ? [] : [heat("Surface", n.kelvin, "worked out")]),
      ];
    }
    case "planet": case "world": {
      const system = u.systemOf(t);
      if (system === null) return [];
      const p = system.planets[t.index];
      const size = widthOf(p);
      return [
        { ...wide(size, 1, "Earth", p.radiusEarth === null ? "guessed" : widthSeen(p) ? "measured" : "worked out", against(size, "Earth", "Earths")), ...(p.atMost ? { name: "Width at most" } : {}) },
        ...(p.periodD === null ? [] : [{ name: "Its year", value: spell(p.periodD / 365.25), sure: "measured", draw: { kind: "line", at: clamp(Math.log10(p.periodD / 0.2) / 6), heat: false } } as const]),
        ...(p.warmSeen ? [heat("Its glow", p.kelvin!, "measured")] : p.method === "Imaging" ? [] : [heat("Without air", warmthOf(system, t.index), "worked out")]),
      ];
    }
    case "void": {
      const v = u.voids[t.index];
      if (v === undefined) return [];
      return [{ name: "Width", value: `${about(2 * v.radiusLy)} light years`, sure: "measured", draw: { kind: "line", at: wayAlong(2 * v.radiusLy), heat: false } }, light(v.ly, "measured")];
    }
    case "site": {
      const s = u.siteAt(t);
      if (s === null) return [];
      const { look } = s.real, across = look?.long != null ? 2 * s.radiusLy : look?.half != null ? 2 * look.half : null;
      return [
        ...(across === null ? [] : [{ name: look?.long != null ? "Width" : "Width of its bright half", value: `${about(across)} light years`, sure: "measured", draw: { kind: "line", at: wayAlong(across), heat: false } } as const]),
        light(length(u.placeOf(t)), "measured"),
        ...(look?.age == null ? [] : [{ name: "Age", value: spell(look.age), sure: "worked out", draw: { kind: "line", at: clamp(Math.log10(look.age) / 10), heat: false } } as const]),
      ];
    }
    case "nebula": {
      const c = u.cloud(t.index);
      if (c === null) return [];
      const across = c.long === null ? null : 2 * Math.tan((c.long / 120) * (Math.PI / 180)) * c.ly;
      return [
        ...(across === null ? [] : [{ name: "Width", value: `${about(across)} light year${about(across) === "1" ? "" : "s"}`, sure: "measured", draw: { kind: "line", at: wayAlong(across), heat: false } } as const]),
        light(c.ly, "measured"),
        ...(c.age === null ? [] : [{ name: "Age", value: spell(c.age), sure: "worked out", draw: { kind: "line", at: clamp(Math.log10(c.age) / 6), heat: false } } as const]),
      ];
    }
    case "deep": case "mark": {
      if (t.kind === "deep" && !u.has(t.layer)) return [];
      const ly = length(u.placeOf(t));
      const cluster = t.kind === "mark" ? u.clusterRow(t.index) : t.layer === "galaxies" ? null : { layer: t.layer as "clusters" | "globulars", index: t.index };
      if (cluster !== null) {
        const n = u.clusterNumbers(cluster.layer, cluster.index);
        return [
          light(ly, "measured"),
          ...(n.suns > 0 ? [{ name: "Weight", value: `${about(n.suns, 1)} Suns`, sure: "worked out", draw: { kind: "line", at: clamp(Math.log10(n.suns) / 7), heat: false } } as const] : []),
          ...(n.age > 0 ? [{ name: "Age", value: spell(10 ** n.age), sure: "worked out", draw: { kind: "line", at: clamp((n.age - 5) / 5.2), heat: false } } as const] : []),
        ];
      }
      const row = t.kind === "mark" ? u.galaxyRow(t.index) : t.index;
      // why not a crowd of galaxies: the row is that of the one in its heart, which has its own width.
      const radius = row === null || /Cluster$/.test(u.nameOf(t)) ? null : u.galaxyRadius(row);
      return [...(radius === null ? [] : [wide(2 * radius, MILKY, "Milky Way", "measured", against((2 * radius) / MILKY, "Milky Way", "Milky Ways"))]), farOff(ly)];
    }
    case "field": {
      const f = u.fieldFacts(t.index);
      return f === null || f.star ? [] : [light(lightTook(f.ly), f.read ? "measured" : "worked out")];
    }
    case "galaxy": {
      const g = u.galaxyFacts(t);
      if (g === null) return [];
      const far = farOff(g.ly);
      return [...(g.quasar || g.guessed.size ? [] : [wide(2 * g.radiusLy, MILKY, "Milky Way", "measured", against((2 * g.radiusLy) / MILKY, "Milky Way", "Milky Ways"))]), g.rough ? { ...far, sure: "measured roughly" as const } : far];
    }
    case "listed": case "own": case "scene": return [];
  }
}
