// Study tier: SUPPORTING
//
// The 3D page: the picture, the card about what you are looking at, the search, the scale steps,
// the journeys, and the two ways of reading (Explore and Science).
//
// Approach and trade-offs:
//   The engine draws and this file talks. Both ways of reading look at the same picture and the
//   same numbers; Explore gives a few plain sentences, Science opens the full star panel the
//   flat map uses, with margins and sources. Sharing that panel means a figure cannot say one
//   thing in 3D and another on the map. What you look at is kept in the address after "#", so a
//   view can be sent to somebody. The address holds only our own short codes, and anything else
//   in it is ignored.
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { DATA_BASE, fetchSource, loadCatalogue, plainMessage, type Catalogue, type Planets, type Source } from "../../lib/data";
import { DIST_ROUGH } from "../../lib/data";
import { DEEP_BASE, loadDeepSky, type DeepSky } from "../../lib/deep";
import { formatLy } from "../../lib/render";
import { buildEntries, type Entry } from "../../lib/search";
import { Universe, SCENES3, type Report, type SceneId, type Target } from "../../lib/space/engine";
import { length } from "../../lib/space/frame";
import { massGuess } from "../../lib/space/starlook";
import { loadSpace, SPACE_BASE, type Space } from "../../lib/space/universe";
import { bodyNamed, bodyPlace, EARTH_RADIUS_LY, KM_PER_LY, orbitLy } from "../../lib/space/worlds";
import { LY_PER_AU } from "../../lib/space/planets";
import { Icon, PillButton, RoundButton } from "../frame";
import { planetsOf, StarPanel } from "../panel";
import { SearchBox } from "../search/SearchBox";
import { fromCode, toCode } from "./address";
import { galaxyCard, planetCard, SCENE_WORDS, starCard, SUN_CARD, type Card } from "./facts";
import { JOURNEYS, type Journey, type Stop } from "./journeys";
import "./space.css";

const popover = { popover: "auto" } as Record<string, string>;
const opens = (id: string) => ({ popovertarget: id }) as Record<string, string>;
const COLUMNS = ["glon_deg", "glat_deg", "dist_pc", "dist_class", "mag", "teff_k", "star_id", "radius_rsun", "lum_lsun", "hip"] as const;
const STEPS: readonly SceneId[] = ["solar", "neighbours", "sky", "galaxy", "group", "web", "all"];
const STEP_WORDS: Record<SceneId, string> = { solar: "Planets", neighbours: "Near stars", sky: "Stars", galaxy: "Milky Way", group: "Galaxies", web: "Cosmic web", all: "Everything" };

type Ready = { universe: Universe; stars: Catalogue; space: Space; planets: Planets | null; source: Source };

export function SpaceApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [science, setScience] = useState(false);
  const [names, setNames] = useState<{ proper: readonly string[]; name: readonly string[] } | null>(null);
  const [deep, setDeep] = useState<DeepSky | null>(null);
  const [deepNames, setDeepNames] = useState<{ readonly [k: string]: readonly string[] } | null>(null);
  const [figures, setFigures] = useState(false);
  const [trip, setTrip] = useState<{ journey: Journey; at: number } | null>(null);
  const [shut, setShut] = useState(false);

  useEffect(() => {
    let live = true;
    let universe: Universe | null = null;
    const source = fetchSource(DATA_BASE);
    const start = async () => {
      const [stars, space, planets] = await Promise.all([loadCatalogue(source, COLUMNS), loadSpace(fetchSource(SPACE_BASE)), planetsOf(source).catch(() => null)]);
      if (!live || canvas.current === null || ink.current === null) return;
      try {
        universe = new Universe(canvas.current, ink.current, stars, space, planets);
      } catch (e) {
        console.error(e);
        setProblem("This device or browser cannot draw the 3D view. The flat map works everywhere.");
        return;
      }
      const u = universe;
      u.onReport = setReport;
      const fit = new ResizeObserver(([box]) => u.resize(box.contentRect.width, box.contentRect.height));
      fit.observe(canvas.current);
      const box = canvas.current.getBoundingClientRect();
      u.resize(box.width, box.height);
      setReady({ universe: u, stars, space, planets, source });
      const asked = fromCode(location.hash.slice(1), stars, space.index.landmarks.length, planets);
      if (asked !== null) u.go(asked);
      stars.text().then((t) => { if (live) { u.setText(t); setNames(t); } }, () => undefined);
      loadDeepSky(fetchSource(DEEP_BASE)).then(async (d) => { const n = await d.names(); if (live) { u.deepNames = n; setDeep(d); setDeepNames(n); } }, () => undefined);
    };
    start().catch((e: unknown) => live && setProblem(plainMessage(e)));
    return () => {
      live = false;
      universe?.stop();
    };
  }, []);

  const go = useCallback((t: Target, stand = false) => {
    if (ready === null) return;
    setShut(false);
    ready.universe.go(t);
    if (stand) ready.universe.stand(true);
  }, [ready]);
  useEffect(() => {
    if (ready !== null) ready.universe.onPick = (t) => { if (t !== null) { setTrip(null); go(t); } };
  }, [ready, go]);

  const target = report?.target ?? null;
  useEffect(() => {
    if (ready === null || target === null) return;
    const code = toCode(target, ready.stars);
    const timer = setTimeout(() => {
      try {
        history.replaceState(null, "", `#${code}`);
      } catch {
        // why: Safari refuses after 100 changes in 30 seconds; only the address lags.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [ready, target && ready ? toCode(target, ready.stars) : ""]);

  const load = useCallback(async () => {
    if (ready === null) return new Promise<never>(() => undefined); // still loading: a new `load` follows when it is ready
    return buildEntries(ready.stars, deep, ready.planets);
  }, [ready, deep]);
  const choose = (entry: Entry) => {
    setTrip(null);
    const t = entry.target;
    if (t.kind === "landmark") go({ kind: "mark", index: t.index });
    else if (t.kind === "deep") go({ kind: "deep", layer: t.layer, index: t.index });
    else if (ready !== null && ready.stars.derived.distLy[t.row] > 0) go({ kind: "star", row: t.row });
    else setProblem("Nobody knows how far away that star is, so it has no place in this view. You can find it on the flat map.");
  };

  const visit = (journey: Journey, at: number) => {
    if (ready === null) return;
    const stop = journey.stops[at];
    const t = resolve(stop, ready);
    setTrip({ journey, at });
    const lines = stop.stand === true;
    setFigures(lines);
    ready.universe.setFigures(lines);
    if (t !== null) go(t, stop.stand);
  };
  const figuresOn = (on: boolean) => {
    setFigures(on);
    ready?.universe.setFigures(on);
  };

  const card = useMemo(() => (ready === null || target === null ? null : cardFor(target, ready, names, deepNames)), [ready, target, names, deepNames]);
  const starRow = target !== null && (target.kind === "star" || target.kind === "planet") ? target.row : -1;
  const showPanel = science && starRow >= 0 && !shut && trip === null;
  useEffect(() => {
    const panel = showPanel ? document.querySelector(".space .star-panel") : null;
    ready?.universe.covered(panel === null ? 0 : panel.getBoundingClientRect().width);
  }, [ready, showPanel]);
  const step = stepAt(report);
  useEffect(() => {
    // On a phone the row of steps is wider than the screen: keep the current one in sight.
    if (step !== null) document.getElementById(`step-${step}`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [step]);
  const standable = target !== null && (target.kind === "sun" || target.kind === "star" || target.kind === "planet" || target.kind === "body");
  const stop = trip === null ? null : trip.journey.stops[trip.at];

  return (
    <div class="space" data-panel={showPanel ? "open" : "closed"}>
      <canvas ref={canvas} class="space__picture" tabIndex={0} role="application"
        aria-label="The universe in three dimensions. Arrow keys turn the view, plus and minus zoom. Use the search to go somewhere." />
      <canvas ref={ink} class="space__names" aria-hidden="true" />
      <header class="space__top">
        <h1 class="name">Star Search</h1>
        <div class="search" role="search">
          <RoundButton class="search__open" label="Find something" {...opens("search-field")}><Icon name="search" /></RoundButton>
          <div id="search-field" class="search__field" {...popover}
            onToggle={(e) => { if ((e as ToggleEvent).newState === "open") e.currentTarget.querySelector("input")?.focus(); }}>
            <SearchBox load={load} onChoose={choose} />
          </div>
        </div>
        <div class="space__modes" role="group" aria-label="How to read it">
          <button type="button" aria-pressed={!science} onClick={() => setScience(false)}>Explore</button>
          <button type="button" aria-pressed={science} onClick={() => { setScience(true); setShut(false); }}>Science</button>
        </div>
        <nav class="space__menu" aria-label="More about Star Search">
          <RoundButton label="Menu" {...opens("space-links")}><Icon name="menu" /></RoundButton>
          <div id="space-links" class="space__links" {...popover}>
            <a href="/">The flat map</a>
            <a href="/how-it-works">How it works</a>
            <a href="/about-the-data">About the data</a>
            <a href="/how-accurate">How accurate is it?</a>
          </div>
        </nav>
      </header>

      {problem !== null ? (
        <div class="space__problem" role="alert">
          <p>{problem}</p>
          <p><a href="/">Open the flat map</a> {ready !== null ? <button type="button" onClick={() => setProblem(null)}>Close</button> : null}</p>
        </div>
      ) : null}
      {ready === null && problem === null ? <p class="space__wait" role="status">Placing the stars…</p> : null}

      {trip !== null && stop !== null ? (
        <section class="space__card" aria-live="polite" aria-label={trip.journey.name}>
          <p class="space__what">{trip.journey.name}, stop {trip.at + 1} of {trip.journey.stops.length}</p>
          <p class="space__say">{stop.say}</p>
          <div class="space__acts">
            {trip.at > 0 ? <PillButton onClick={() => visit(trip.journey, trip.at - 1)}>Back</PillButton> : null}
            {trip.at + 1 < trip.journey.stops.length ? <PillButton class="pill--go" onClick={() => visit(trip.journey, trip.at + 1)}>Next</PillButton> : null}
            <PillButton onClick={() => setTrip(null)}>{trip.at + 1 < trip.journey.stops.length ? "Leave" : "Explore from here"}</PillButton>
          </div>
        </section>
      ) : showPanel || shut || card === null ? null : (
        <section class="space__card" aria-live="polite">
          <RoundButton class="space__shut" label="Close" onClick={() => setShut(true)}><Icon name="close" /></RoundButton>
          <h2>{card.title}</h2>
          <p class="space__what">{card.what}</p>
          {card.lines.length > 0 ? <ul>{card.lines.map((l) => <li key={l}>{l}</li>)}</ul> : null}
          {ready !== null && starRow >= 0 ? <PlanetButtons ready={ready} row={starRow} current={target} go={go} /> : null}
          <div class="space__acts">
            {standable ? <PillButton aria-pressed={report?.standing === true} onClick={() => ready?.universe.stand(report?.standing !== true)}>{report?.standing === true ? "Step back" : "Look at the sky from here"}</PillButton> : null}
          </div>
          {report?.standing === true ? (
            <p class="space__honest">Each star is where you would see it from here, and as bright. The glow behind them is the Gaia spacecraft's map of the Milky Way as seen from home, made stronger than your eyes could see it.</p>
          ) : card.honest !== "" ? <p class="space__honest">{card.honest}</p> : null}
        </section>
      )}

      {showPanel && ready !== null ? (
        <StarPanel stars={ready.stars} source={ready.source} row={starRow} onClose={() => setShut(true)} returnFocus={canvas}
          alike={null} onAlike={(a) => a !== null && a.rows.length > 0 && go({ kind: "star", row: a.rows[0] })} onChoose={(row) => go({ kind: "star", row })} onCompare={() => undefined} />
      ) : null}

      <footer class="space__foot">
        <p class="space__where">{report === null ? "" : where(report)}</p>
        <div class="space__steps" role="group" aria-label="How far out">
          {STEPS.map((id) => <button key={id} id={`step-${id}`} type="button" aria-pressed={step === id} onClick={() => { setTrip(null); go({ kind: "scene", id }); }}>{STEP_WORDS[id]}</button>)}
        </div>
        <div class="space__tools">
          <PillButton onClick={() => { setTrip(null); go({ kind: "body", name: "Earth" }); }}>Home</PillButton>
          <PillButton aria-pressed={figures} onClick={() => figuresOn(!figures)}>Constellations</PillButton>
          <PillButton {...opens("journeys")}>Journeys</PillButton>
          <div id="journeys" class="space__journeys" {...popover}>
            {JOURNEYS.map((j) => (
              <button key={j.id} type="button" onClick={(e) => { e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); visit(j, 0); }}>
                <strong>{j.name}</strong> <span>{j.line}</span>
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

function PlanetButtons({ ready, row, current, go }: { ready: Ready; row: number; current: Target | null; go: (t: Target) => void }) {
  const planets = ready.universe.planetsOf(row);
  if (planets.length === 0) return null;
  return (
    <div class="space__worlds" role="group" aria-label="Its planets">
      <button type="button" aria-pressed={current?.kind === "star"} onClick={() => go({ kind: "star", row })}>Star</button>
      {planets.map((p, index) => (
        <button key={p.name} type="button" aria-pressed={current?.kind === "planet" && current.index === index} onClick={() => go({ kind: "planet", row, index })}>{p.name.split(" ").at(-1)}</button>
      ))}
    </div>
  );
}

/** Which step of the scale the view is nearest to. */
function stepAt(r: Report | null): SceneId | null {
  if (r === null || r.standing || r.target.kind !== "scene") return null;
  let best: SceneId | null = null;
  let gap = Math.log(6);
  for (const id of STEPS) {
    const d = Math.abs(Math.log(r.reachLy / SCENES3[id].dist));
    if (d < gap) [gap, best] = [d, id];
  }
  return best;
}

/** One line on where the eye is: "You are 4.2 light years from the Sun." */
function where(r: Report): string {
  if (r.flying && r.speed > 10) return `Flying at ${formatLy(r.speed)} times the speed of light. Nothing real can do this.`;
  const ly = r.fromSunLy;
  if (r.standing && r.target.kind === "sun") return "You are where the Sun is, with the Sun left out.";
  const au = ly / LY_PER_AU;
  const words = ly < 1e-3 ? (au < 0.02 ? `${Math.round((ly * KM_PER_LY) / 1000) * 1000}` : "") : "";
  if (words !== "") return `You are ${Number(words).toLocaleString("en-GB")} km from the Sun.`;
  if (Math.abs(au - 1) < 0.05) return "You are as far from the Sun as the Earth is.";
  if (ly < 0.02) return `You are ${au.toLocaleString("en-GB", { maximumSignificantDigits: 2 })} times as far from the Sun as the Earth is.`;
  return `You are ${formatLy(ly)} light years from the Sun.`;
}

function resolve(stop: Stop, ready: Ready): Target | null {
  const to = stop.to;
  if ("kind" in to) return to;
  if ("mark" in to) {
    const index = ready.space.index.landmarks.findIndex((m) => m.name === to.mark);
    return index < 0 ? null : { kind: "mark", index };
  }
  const row = ready.stars.column("hip").indexOf(to.hip);
  return row < 0 ? null : { kind: "star", row };
}

function cardFor(t: Target, r: Ready, names: { proper: readonly string[]; name: readonly string[] } | null, deepNames: { readonly [k: string]: readonly string[] } | null): Card {
  const u = r.universe;
  const year = new Date().getFullYear();
  if (t.kind === "scene") return { title: SCENES3[t.id].name, what: SCENE_WORDS[t.id].what, lines: [], honest: SCENE_WORDS[t.id].honest };
  if (t.kind === "sun")
    return SUN_CARD;
  if (t.kind === "body") {
    const b = bodyNamed(t.name)!;
    const au = length(bodyPlace(b, u.days)) / LY_PER_AU;
    const wide = (b.radiusKm / KM_PER_LY) / EARTH_RADIUS_LY;
    return {
      title: b.name,
      what: b.line,
      lines: [
        ...(b.name === "Earth" ? [] : [wide > 1 ? `It is ${wide.toLocaleString("en-GB", { maximumSignificantDigits: 2 })} times as wide as the Earth.` : `It is ${Math.round(wide * 100)}% as wide as the Earth.`]),
        `Sunlight takes ${lightTime(au)} to get here.`,
      ],
      honest: b.picture === null
        ? "Drawn to look as it does to the eye. The side in daylight is right for this moment."
        : `Made from spacecraft photographs. The side in daylight is right for this moment.${b.orbit !== undefined && b.name !== "Moon" ? " Where it is on its orbit today is not worked out." : ""}${b.name === "Earth" ? " The clouds are from one day in the past, not today's." : ""}`,
    };
  }
  if (t.kind === "mark") {
    const m = r.space.index.landmarks[t.index];
    return { title: m.name, what: `${m.what[0].toUpperCase()}${m.what.slice(1)}.`, lines: [`About ${formatLy(Number(m.ly.toPrecision(2)))} light years away.`], honest: `Distance from ${m.source}.` };
  }
  if (t.kind === "deep") {
    const name = u.nameOf(t) || deepNames?.[t.layer]?.[t.index] || "A galaxy";
    const ly = length(u.placeOf(t));
    if (t.layer === "galaxies") return galaxyCard(name, u.galaxyType(t.index), u.galaxyRadius(t.index), ly);
    return { title: name, what: t.layer === "clusters" ? "A family of stars, born together." : "A ball of old stars, held together by its own weight.", lines: [`About ${formatLy(Number(ly.toPrecision(2)))} light years away.`], honest: "Its place is measured. Its own stars are not drawn one by one yet." };
  }
  const star = names === null ? "This star" : names.proper[t.row] || names.name[t.row];
  const n = u.starNumbers(t.row);
  if (t.kind === "planet") {
    const p = u.planetsOf(t.row)[t.index];
    return planetCard(p, u.warmth(t.row, t.index), orbitLy(p.periodD ?? 30, massGuess(n)) / LY_PER_AU, star);
  }
  return starCard(star, n, r.stars.derived.distLy[t.row], u.planetsOf(t.row).length, r.stars.derived.distClass[t.row] === DIST_ROUGH, year);
}

function lightTime(au: number): string {
  const minutes = au * 8.3168;
  return minutes < 90 ? `about ${Math.round(minutes)} minutes` : `about ${(minutes / 60).toLocaleString("en-GB", { maximumSignificantDigits: 2 })} hours`;
}
