// Study tier: PLUMBING
//
// What is looked at, as the few letters after "#" in the address, and back. The address is
// something a stranger can write, so reading it accepts only our own short codes: a word from a
// fixed list, whole numbers of at most nine digits, and only things that are really there.
import type { Catalogue, Planets } from "../../lib/data";
import type { Listed } from "../../lib/space/galaxytiles";
import { FAR_GALAXIES, SCENES3, type NamedLayer3, type SceneId, type Target } from "../../lib/space/engine";
import { bodyNamed } from "../../lib/space/worlds";

/** The surveys that number the far galaxies, by the short names in our files. */
const SURVEYS: readonly string[] = ["pgc", "desi", "sdss", "2mrs", "gama", "6df", "2df", "quaia", "hizoa", "milliquas"];
const code = ({ list, number, way }: Listed): string => `${list}-${number}${way === undefined ? "" : `-${way}`}`;

/** A short code for the address: "star-32349", "body-Saturn", "scene-web". `listed` gives the number of a far galaxy, or null before that is here. */
export function toCode(t: Target, stars: Catalogue, listed: (t: Target) => Listed | null = () => null): string {
  switch (t.kind) {
    case "sun": return "sun";
    case "body": return `body-${t.name}`;
    case "star": return `star-${stars.column("star_id")[t.row]}`;
    case "far": {
      if (t.in === undefined) return `far-${t.key}-${t.row}`;
      const known = listed(t); // Gaia's number and not its row, for the reason given below
      return known === null ? "scene-group" : code(known);
    }
    case "host": return `host-${t.index}`;
    case "world": return `host-${t.host}-${t.index}`;
    case "planet": return `star-${stars.column("star_id")[t.row]}-${t.index}`;
    case "deep": return `${t.layer}-${t.index}`;
    case "listed": return code(t);
    case "galaxy": {
      // why not its row: that moves when the files are made anew, and the link would then show another galaxy
      const known = listed(t);
      return known === null ? "scene-web" : code(known);
    }
    case "invented": {
      const known = listed(t); // a galaxy whose number here can change gives its own link
      return known !== null ? code(known) : `invented-${t.galaxy}-${[t.size, ...t.cube].map((n) => String(n).replace("-", "m")).join("-")}`;
    }
    case "site": return `site-${t.galaxy}-${t.index}`;
    case "mark": return `mark-${t.index}`;
    case "nebula": return `nebula-${t.index}`;
    case "void": return `void-${t.index}`;
    case "field": return "scene-deep";
    case "own": return "scene-neighbours"; // somebody's own table is not in the address
    case "scene": return `scene-${t.id}`;
  }
}
export function fromCode(code: string, stars: Catalogue, marks: number, planets: Planets | null, count: (layer: NamedLayer3) => number): Target | null {
  const [kind, a, b] = code.split("-");
  const n = /^\d{1,9}$/.test(a ?? "") ? Number(a) : -1;
  if (kind === "sun") return { kind: "sun" };
  if (kind === "body" && bodyNamed(a) !== undefined) return { kind: "body", name: a };
  if (kind === "scene" && Object.hasOwn(SCENES3, a ?? "")) return { kind: "scene", id: a as SceneId };
  if (kind === "nebula" && n >= 0 && n < 5000) return { kind: "nebula", index: n }; // the list comes later, and then says no to what is not in it
  if (kind === "void" && n >= 0 && n < 5000) return { kind: "void", index: n }; // the same
  if ((FAR_GALAXIES as readonly string[]).includes(kind)) {
    // A star of another galaxy: Gaia's number and the way to its cube, or for a famous one its number or its name alone. All of it is only compared with our lists.
    if (/^[1-9]\d{0,19}$/.test(a ?? "") && /^r[0-7]{0,12}$/.test(b ?? "")) return { kind: "listed", list: kind, number: a, way: b };
    return /^[a-z0-9]{2,40}$/.test(a ?? "") && b === undefined ? { kind: "listed", list: kind, number: a } : null;
  }
  if (SURVEYS.includes(kind) && /^[1-9]\d{0,19}$/.test(a ?? "")) {
    // why text: these numbers can be longer than a JavaScript number holds. The way is only compared with our own list of cubes, never made into the name of a file.
    if (kind === "pgc") return { kind: "listed", list: kind, number: a };
    return /^[rq][0-7]{1,12}$/.test(b ?? "") ? { kind: "listed", list: kind, number: a, way: b } : null;
  }
  if (kind === "invented" && n >= 0 && n < count("galaxies")) {
    // An invented star: the size of its cube and which cube, all of it whole numbers. The dice say whether one stands there.
    const [size, ...cube] = code.split("-").slice(2).map((s) => (/^m?\d{1,8}$/.test(s) ? Number(s.replace("m", "-")) : NaN));
    return cube.length === 3 && [size, ...cube].every(Number.isInteger) && Math.abs(size) < 20 ? { kind: "invented", galaxy: n, size, cube: [cube[0], cube[1], cube[2]] } : { kind: "deep", layer: "galaxies", index: n };
  }
  if (kind === "site" && n >= 0 && n < count("galaxies") && /^\d{1,3}$/.test(b ?? "")) return { kind: "site", galaxy: n, index: Number(b) }; // its list comes later, and then says no to what is not in it
  if (kind === "mark" && n >= 0 && n < marks) return { kind: "mark", index: n };
  if ((kind === "galaxies" || kind === "clusters" || kind === "globulars") && n >= 0 && n < count(kind)) return { kind: "deep", layer: kind, index: n };
  if (kind === "far" && /^r[0-7]{0,12}$/.test(a ?? "") && /^\d{1,4}$/.test(b ?? "")) return { kind: "far", key: a, row: Number(b) }; // its cube comes later, and then says no to what is not in it
  if (kind === "host" && n >= 0 && n < 20_000) return /^\d{1,2}$/.test(b ?? "") ? { kind: "world", host: n, index: Number(b) } : { kind: "host", index: n }; // the same
  if (kind === "star" && n >= 0) {
    const row = stars.column("star_id").indexOf(n);
    if (row < 0 || !(stars.derived.distLy[row] > 0)) return null;
    const index = /^\d{1,2}$/.test(b ?? "") ? Number(b) : -1;
    return index >= 0 && index < (planets?.get(n)?.length ?? 0) ? { kind: "planet", row, index } : { kind: "star", row };
  }
  return null;
}

