// Study tier: SUPPORTING
//
// The card of a cloud between the stars: what it is, how far and how wide, and what is drawn.
//
// Approach and trade-offs:
//   Every number comes from the cloud's own row, which says for each who measured it. What nobody
//   measured is not mentioned, or named as unknown. The colours get a sentence of their own: people
//   who have seen these clouds through a telescope know them as grey.
import { formatLy } from "../../lib/render";
import type { Cloud, CloudKind } from "../../lib/space/models/clouds";
import type { Card } from "./facts";

const WHAT: Record<CloudKind, string> = {
  hii: "A cloud of gas that glows in the light of hot young stars.",
  remnant: "What is left of a star that exploded.",
  planetary: "The skin that a dying star has blown off. It has nothing to do with planets.",
};
const FIELDS: readonly (readonly [string, string])[] = [["ly", "Distance"], ["long", "Width"], ["age", "Age"], ["kelvin", "Star"], ["shell", "Type of shell"]];
const round = (x: number, digits = 2): string => formatLy(Number(x.toPrecision(digits)));

/** The year in which the list counted the ages. */
const COUNTED = 2026;
/** Whose explosion people may have seen, but where astronomers now argue for another cloud (3C 58 and the year 1181). */
const DOUBTED = new Set(["3C 58"]);

export function cloudCard(c: Cloud | null): Card {
  if (c === null) return { title: "A cloud of gas", what: "Looking up where it is…", lines: [], honest: "" };
  const across = (minutes: number): number => 2 * Math.tan((minutes / 120) * (Math.PI / 180)) * c.ly;
  const lines = [`It is about ${round(c.ly)} light years away${c.off >= 0.1 ? `, give or take ${Math.round(c.off * 100)}%` : ""}.`];
  if (c.long !== null) lines.push(c.short !== null && c.short < c.long * 0.95 ? `It is about ${round(across(c.long))} by ${round(across(c.short))} light years wide.` : `It is about ${round(across(c.long))} light years wide.`);
  if (c.long !== null && c.long >= 30) lines.push(`On our sky it covers ${round(c.long / 31)} times the width of the full Moon.`);
  if (c.kind === "remnant" && c.age !== null && !DOUBTED.has(c.name)) lines.push(c.from.get("age")?.startsWith("The year in which people saw") ? `People saw the star explode in the year ${COUNTED - c.age}.` : `Seen from here, it exploded about ${round(c.age)} years ago.`);
  if (c.kelvin !== null) lines.push(`The hottest star in it has a surface of about ${round(c.kelvin)} °C.`);
  const measured = FIELDS.filter(([k]) => c.from.has(k)).map(([k, name]) => `${name}: ${c.from.get(k)}.`).join(" ");
  return {
    title: c.name, what: WHAT[c.kind], lines,
    honest: `${c.long === null ? "Nobody we know of has measured its width, so a usual one is drawn. " : ""}Its place${c.long === null ? "" : ", width"} and kind are measured. Its lumps and threads are drawn to fit them, and its colours are those that cameras record: to our eyes it would be a pale grey. ${measured}`,
  };
}
