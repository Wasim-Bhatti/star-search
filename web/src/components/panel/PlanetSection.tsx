// Study tier: PLUMBING
//
// "Known planets" in a star's panel: one row per planet, shortest year first. Shown only for a
// star that has one, and it says how each was found, since that decides what we know about it.
import { useEffect, useState } from "react";
import { loadPlanets, type Catalogue, type Planet, type Planets, type Source } from "../../lib/data";

const files = new WeakMap<Source, Promise<Planets>>();
export function planetsOf(source: Source): Promise<Planets> {
  const known = files.get(source);
  if (known !== undefined) return known;
  const p = loadPlanets(source);
  p.catch(() => files.delete(source));
  files.set(source, p);
  return p;
}

const short = (x: number): string => (x >= 100 ? Math.round(x).toLocaleString("en-GB") : String(Number(x.toPrecision(2))));
function year(days: number | null): string {
  if (days === null) return "not yet known";
  return days < 1000 ? `${short(days)} days` : `${short(days / 365.25)} of our years`;
}
/** Its size where a dip in the star's light gave one; otherwise its weight, from the star's wobble. */
function size(p: Planet): string {
  if (p.radiusEarth !== null) return `${short(p.radiusEarth)} times Earth's width`;
  if (p.massEarth !== null) return `${short(p.massEarth)} times Earth's weight`;
  return "not yet known";
}

export function PlanetSection({ stars, source, row }: { stars: Catalogue; source: Source; row: number }) {
  const [planets, setPlanets] = useState<readonly Planet[]>([]);
  useEffect(() => {
    let live = true;
    setPlanets([]);
    Promise.all([planetsOf(source), stars.loadColumns(["star_id"])]).then(
      ([all]) => live && setPlanets(all.get(stars.column("star_id")[row]) ?? []),
      () => undefined, // no planet file: the section is simply not shown
    );
    return () => {
      live = false;
    };
  }, [stars, source, row]);
  if (planets.length === 0) return null;
  return (
    <section className="star-panel__section" aria-labelledby="planets-heading">
      <h3 id="planets-heading" className="star-panel__heading">
        {planets.length === 1 ? "Its known planet" : `Its ${planets.length} known planets`}
      </h3>
      <table className="figures planets">
        <thead>
          <tr>
            <th scope="col">Planet</th>
            <th scope="col">Its year lasts</th>
            <th scope="col">Size</th>
          </tr>
        </thead>
        <tbody>
          {planets.map((p) => (
            <tr key={p.name}>
              <th scope="row">
                {p.name}
                <span className="planets__found">
                  {p.method}
                  {p.year === null ? "" : `, ${p.year}`}
                </span>
              </th>
              <td>{year(p.periodD)}</td>
              <td>{size(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="star-panel__quiet">From the NASA Exoplanet Archive. Some sizes and weights there are estimates.</p>
    </section>
  );
}
