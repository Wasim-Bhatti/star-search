// Study tier: PLUMBING
//
// "From Paris. Change": the place whose sky is meant, by the name of a city or by latitude and
// longitude. The browser's own location is not asked for (see tonight.ts).
import { useState } from "react";
import { cityOf, guessSpot } from "../../lib/guide/tonight";
import { PillButton } from "../frame";
import { choosePlace, spotAt, useGuide } from "./state";

export function PlacePicker() {
  const { spot, zones } = useGuide();
  const [problem, setProblem] = useState("");
  if (spot === null || zones === null) return null;
  const cities = [...zones.keys()].filter((z) => z.includes("/")).map((zone) => ({ zone, city: cityOf(zone) })).sort((a, b) => a.city.localeCompare(b.city));
  return (
    <details className="guide__place">
      <summary>Seen from {spot.label}. <span>Change</span></summary>
      <label>City
        <select value={cities.some((c) => c.zone === spot.zone && c.city === spot.label) ? spot.zone : ""} onChange={(e) => { if (e.currentTarget.value !== "") choosePlace(guessSpot(zones, e.currentTarget.value), e.currentTarget.value); }}>
          <option value="">Pick the nearest one</option>
          {cities.map((c) => <option key={c.zone} value={c.zone}>{c.city}</option>)}
        </select>
      </label>
      <form onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const [lat, lon] = [f.get("lat"), f.get("lon")].map((x) => (typeof x === "string" && x.trim() !== "" ? Number(x) : NaN));
        const at = spotAt(lat, lon);
        setProblem(at === null ? "Latitude goes from -90 to 90, and longitude from -180 to 180." : "");
        if (at !== null) choosePlace(at, `${Number(lat.toFixed(1))},${Number(lon.toFixed(1))}`);
      }}>
        <label>Latitude <input name="lat" inputMode="text" placeholder="51.5" size={6} maxLength={8} /></label>
        <label>Longitude <input name="lon" inputMode="text" placeholder="-0.1" size={6} maxLength={8} /></label>
        <PillButton type="submit">Use it</PillButton>
      </form>
      {problem !== "" ? <p role="alert">{problem}</p> : null}
      <p>It is worked out here in your browser. Your place is sent nowhere.</p>
    </details>
  );
}
