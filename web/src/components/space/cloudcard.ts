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
import type { Photo } from "../../lib/space/models/worn";
import type { Site } from "../../lib/space/models/sites";
import type { Card } from "./facts";

const WHAT: Record<CloudKind, string> = {
  hii: "A cloud of gas that glows in the light of hot young stars.",
  remnant: "What is left of a star that exploded.",
  planetary: "The skin that a dying star has blown off. It has nothing to do with planets.",
  dust: "A cold cloud of dust and gas. We see it where a star near it lights it up, or where it hides the light behind it.",
  birth: "A star that is being born, still wrapped in the cloud it is made of.",
  shed: "Gas and dust that a very heavy star has thrown off. The star is still there.",
};
const FIELDS: readonly (readonly [string, string])[] = [["ly", "Distance"], ["long", "Width"], ["age", "Age"], ["kelvin", "Star"], ["shell", "Type of shell"]];
const round = (x: number, digits = 2): string => formatLy(Number(x.toPrecision(digits)));

/** A cloud, a wreck or a cluster inside another galaxy. Its story and what is guessed about its place are said by the list of places (Places.tsx). */
export function siteCard(s: Site | null): Card {
  if (s === null) return { title: "A place in another galaxy", what: "Looking up where it is…", lines: [], honest: "" };
  const { real: { look, name, what }, guessed, stars, gas } = s, lines: string[] = [];
  if (look?.long != null) lines.push(`${stars !== null && look.half != null ? "The glowing gas round it" : "It"} is about ${round(2 * s.radiusLy)} light years wide.`);
  if (look?.half != null) lines.push(`Half of its light comes from within ${round(look.half)} light years of its middle.`);
  if (look?.suns != null) lines.push(`Its stars weigh as much as about ${round(look.suns)} Suns together.`);
  if (look?.age != null) lines.push(`It is about ${round(look.age)} years old.`);
  const drawn = gas === null ? "Each star in it is drawn by dice, to fit those numbers." : `${stars === null ? "" : "The stars in it, its"} lumps, threads and colours are drawn, not photographed, and nobody knows how deep it is.`;
  return { title: name, what: `${what}.`, lines, honest: `${guessed ? "We found no measured width, so a usual one is drawn. " : ""}${drawn.charAt(0).toUpperCase()}${drawn.slice(1)}` };
}

/** The year in which the list counted the ages. */
const COUNTED = 2026;

export function cloudCard(c: Cloud | null, photo: Photo | null = null): Card {
  if (c === null) return { title: "A cloud of gas", what: "Looking up where it is…", lines: [], honest: "" };
  const across = (minutes: number): number => 2 * Math.tan((minutes / 120) * (Math.PI / 180)) * c.ly;
  const lines = [`It is about ${round(c.ly)} light years away${c.off >= 0.1 ? `, give or take ${Math.round(c.off * 100)}%` : ""}.`];
  if (c.long !== null) lines.push(c.short !== null && c.short < c.long * 0.95 ? `It is about ${round(across(c.long))} by ${round(across(c.short))} light years wide.` : `It is about ${round(across(c.long))} light years wide.`);
  if (c.long !== null && c.long >= 30) lines.push(`On our sky it covers ${round(c.long / 31)} times the width of the full Moon.`);
  if (c.kind === "remnant" && c.age !== null) lines.push(c.from.get("age")?.startsWith("The year in which people saw") ? `People saw the star explode in the year ${COUNTED - c.age}.` : `Seen from here, it exploded about ${round(c.age)} years ago.`);
  if (c.kelvin !== null) lines.push(`The hottest star in it has a surface of about ${round(c.kelvin)} °C.`);
  // Two different sights: from our side a telescope's, from any other side a guess. Whoever flies round it must be told where one ends.
  const worn = photo === null ? "" : `From the Earth's side you see its photograph (${photo.credit}; ${photo.licence}), with the stars in front of it painted out and those of our own map put in. No telescope can see it from another side, so how deep it is and what it looks like from there are our guess${photo.round === undefined ? "" : `. We take it to be as round as ${photo.round === "line" ? "a spindle" : "a ball"}, and work out from the photograph where the light then sits`}. `;
  const measured = FIELDS.filter(([k]) => c.from.has(k)).map(([k, name]) => `${name}: ${c.from.get(k)}.`).join(" ");
  return {
    title: c.name, what: WHAT[c.kind], lines,
    honest: `${c.long === null ? "Nobody we know of has measured its width, so a usual one is drawn. " : ""}Its place${c.long === null ? "" : ", width"} and kind are measured. ${photo === null ? "Its lumps and threads are drawn to fit them, and its" : `${worn}Its`} colours are those that cameras record: to our eyes it would be a pale grey. ${measured}`,
  };
}
