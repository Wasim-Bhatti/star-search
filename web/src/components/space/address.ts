// Study tier: PLUMBING
//
// What is looked at, as the few letters after "#" in the address, and back. The address is
// something a stranger can write, so reading it accepts only our own short codes: a word from a
// fixed list, whole numbers of at most nine digits, and only things that are really there.
import type { Catalogue, Planets } from "../../lib/data";
import { SCENES3, type NamedLayer3, type SceneId, type Target } from "../../lib/space/engine";
import { bodyNamed } from "../../lib/space/worlds";

/** A short code for the address: "star-32349", "body-Saturn", "scene-web". */
export function toCode(t: Target, stars: Catalogue): string {
  switch (t.kind) {
    case "sun": return "sun";
    case "body": return `body-${t.name}`;
    case "star": return `star-${stars.column("star_id")[t.row]}`;
    case "far": return `far-${t.key}-${t.row}`;
    case "host": return `host-${t.index}`;
    case "world": return `host-${t.host}-${t.index}`;
    case "planet": return `star-${stars.column("star_id")[t.row]}-${t.index}`;
    case "deep": return `${t.layer}-${t.index}`;
    case "pgc": return `pgc-${t.pgc}`;
    case "mark": return `mark-${t.index}`;
    case "nebula": return `nebula-${t.index}`;
    case "void": return `void-${t.index}`;
    case "field": return "scene-deep";
    case "point": return "scene-web"; // its row moves when the list is made anew, and the link would then show another galaxy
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
  if (kind === "pgc" && n > 0) return { kind: "pgc", pgc: n }; // the same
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

