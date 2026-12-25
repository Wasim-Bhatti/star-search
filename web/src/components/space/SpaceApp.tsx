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
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DATA_BASE, fetchSource, loadCatalogue, plainMessage, type Catalogue, type Planets, type Source } from "../../lib/data";
import { DIST_ROUGH } from "../../lib/data";
import { DEEP_BASE, loadDeepSky, type DeepSky } from "../../lib/deep";
import { formatLy } from "../../lib/render";
import { buildEntries, keysFor, type Entry } from "../../lib/search";
import { loadStories, standsOut, type Stories } from "../../lib/space/stories";
import { sameTarget, Universe, SCENES3, type Report, type SceneId, type Target } from "../../lib/space/engine";
import { loadField } from "../../lib/space/field";
import { length } from "../../lib/space/frame";
import { massGuess } from "../../lib/space/starlook";
import { loadSpace, SPACE_BASE, type Space } from "../../lib/space/universe";
import { bodyNamed, bodyPlace, EARTH_RADIUS_LY, KM_PER_LY, orbitLy } from "../../lib/space/worlds";
import { LY_PER_AU } from "../../lib/space/planets";
import { Icon, PillButton, RoundButton } from "../frame";
import { planetsOf, StarPanel } from "../panel";
import { SearchBox } from "../search/SearchBox";
import { fromCode, toCode } from "./address";
import { cloudCard } from "./cloudcard";
import { bodyCard, fieldCard, galaxyCard, insideCard, planetCard, SCENE_WORDS, starCard, SUN_CARD, type Card, clusterCard, holeCard, sleeperCard } from "./facts";
import { JOURNEYS, type Journey, type Stop } from "./journeys";
import { OwnTable, type Opened } from "./OwnTable";
import { Timeline } from "./Timeline";
import "./space.css";

const LightStrip = lazy(() => import("./LightStrip"));
const popover = { popover: "auto" } as Record<string, string>;
const opens = (id: string) => ({ popoverTarget: id }) as Record<string, string>;
/** What is most unusual about a thing among its kind on our own map. */
function countedFor(t: Target, r: Ready): string | null {
  if (t.kind === "star") {
    const { stars } = r;
    return standsOut([
      { values: stars.column("mag").map((m) => -m), more: "brighter in our sky", less: "fainter in our sky" },
      { values: stars.column("lum_lsun"), more: "giving out more light", less: "giving out less light" },
      { values: stars.column("radius_rsun"), more: "wider", less: "narrower" },
      { values: stars.derived.distLy, more: "farther away", less: "nearer to us" },
    ], t.row, "stars");
  }
  if (t.kind !== "deep" || t.layer !== "galaxies" || !r.universe.has("galaxies")) return null;
  const { wide, far } = r.universe.galaxyScales();
  return standsOut([{ values: wide, more: "wider", less: "narrower" }, { values: far, more: "farther away", less: "nearer to us" }], t.index, "galaxies");
}

/** A wonder by its name: where to go to see it. */
function wonderAt(name: string, r: Ready, proper: readonly string[]): Target | null {
  if (name === "The Sun") return { kind: "sun" };
  if (bodyNamed(name) !== undefined) return { kind: "body", name };
  const index = r.space.index.landmarks.findIndex((m) => m.name === name);
  if (index >= 0) return { kind: "mark", index };
  for (let i = 0, c = r.universe.cloud(0); c !== null; c = r.universe.cloud(++i)) if (c.name === name) return { kind: "nebula", index: i };
  const row = proper.indexOf(name);
  return row >= 0 && r.stars.derived.distLy[row] > 0 ? { kind: "star", row } : null; // a black hole is found by going to its galaxy
}

const COLUMNS = ["glon_deg", "glat_deg", "dist_pc", "dist_class", "mag", "teff_k", "star_id", "radius_rsun", "lum_lsun", "hip"] as const;
const NONE: Stories = new Map();
const STEPS: readonly SceneId[] = ["solar", "neighbours", "sky", "galaxy", "group", "web", "deep", "all"];
const STEP_WORDS: Record<SceneId, string> = { solar: "Planets", neighbours: "Near stars", sky: "Stars", galaxy: "Milky Way", group: "Galaxies", web: "Cosmic web", deep: "Deep field", all: "Everything" };

/** The guide (story, sky, sources, logbook) is fetched once the first picture is up. */
type Guide = typeof import("../guide");
type Ready = { universe: Universe; stars: Catalogue; space: Space; planets: Planets | null; source: Source };

export function SpaceApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const worlds = useRef<HTMLCanvasElement>(null);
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
  const [webgpu, setWebgpu] = useState(false);
  const [cloudy, setCloudy] = useState(true);
  const [ultra, setUltra] = useState(false);
  /** On a phone the card starts short, so that the picture can be seen. */
  const [more, setMore] = useState(false);
  const [own, setOwn] = useState<Opened | null>(null);
  const [dropped, setDropped] = useState<File | null>(null);
  const [stories, setStories] = useState<Stories>(NONE);
  const [guide, setGuide] = useState<Guide | null>(null);
  /** Which of the two panels at the bottom is open. */
  const [panel, setPanel] = useState<"tonight" | "logbook" | null>(null);

  useEffect(() => {
    // The flat map used to live at this address. Its links still work.
    if (/^#[a-z]+=/.test(location.hash)) return location.replace(`/map${location.hash}`);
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
      u.source = fetchSource(SPACE_BASE);
      u.bringField = () => loadField(fetchSource(SPACE_BASE));
      // Three.js and WebGPU come after the first picture, and only where they can work. The first
      // renderer goes on drawing the worlds until then, on phones, and wherever this fails.
      let asked3 = false;
      const askWorlds = () => {
        if (asked3 || !("gpu" in navigator) || Math.min(screen.width, screen.height) < 700) return;
        asked3 = true;
        import("../../lib/space/three/worlds").then(({ Worlds3 }) => (live && worlds.current !== null ? Worlds3.start(worlds.current, () => u.wake(), () => { u.useWorlds(null); setWebgpu(false); }) : null))
          .then((w) => { if (live) u.useWorlds(w); setWebgpu(w !== null); }, (e: unknown) => console.warn("WebGPU worlds are not available", e));
      };
      const fit = new ResizeObserver(([box]) => {
        u.resize(box.contentRect.width, box.contentRect.height);
        if (shown) askWorlds(); // why: a window that is still opening can say its screen is tiny, like a phone's
      });
      let shown = false;
      fit.observe(canvas.current);
      const box = canvas.current.getBoundingClientRect();
      u.resize(box.width, box.height);
      setReady({ universe: u, stars, space, planets, source });
      const asked = fromCode(location.hash.slice(1), stars, space.index.landmarks.length, planets, (layer) => space.index.counts.get(layer) ?? 0);
      if (asked !== null) u.go(asked);
      shown = true;
      askWorlds();
      import("../guide").then((g) => { if (live) setGuide(() => g); }, (e: unknown) => console.warn("The guide did not load", e)); // the cards work without it
      loadStories(fetchSource(SPACE_BASE)).then((s) => { if (live) setStories(s); }, () => undefined); // the cards work without them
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
  const target = report?.target ?? null;
  const picked = report?.picked ?? null;
  useEffect(() => { if (picked !== null) { setTrip(null); setShut(false); } }, [picked]);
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
    const { landmarks } = ready.space.index;
    const { near } = ready.space.measured;
    const holes = near.map((s, i): Entry => ({ target: { kind: "landmark", index: landmarks.length - near.length + i }, label: s.name, note: `${s.feeds === null ? "sleeping " : ""}black hole, about ${formatLy(Number(s.ly.toPrecision(2)))} light years`, keys: keysFor(s.name, s.name.replace("Gaia ", ""), s.feeds?.also ?? "", "black hole"), rank: 10 }));
    const entries = [...await buildEntries(ready.stars, deep, ready.planets), ...holes];
    if (guide === null) return entries;
    const clouds = await guide.loadCloudEntries(fetchSource(SPACE_BASE)).catch(() => []); // the rest can be found without them
    const all = [...entries, ...clouds];
    return guide.knownThings(guide.guideSource).then((known) => guide.withNicknames(all, known, { stars: ready.stars, deepNames }), () => all);
  }, [ready, deep, deepNames, guide]);
  const choose = (entry: Entry) => {
    setTrip(null);
    const t = entry.target;
    if (t.kind === "landmark") go({ kind: "mark", index: t.index });
    else if (t.kind === "deep") go({ kind: "deep", layer: t.layer, index: t.index });
    else if (t.kind === "nebula") go(t);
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

  /** The card is about what you have picked, or else about what you look at. */
  const shown = picked ?? target;
  const near = report?.heart === "near" && picked === null;
  const [pairs, setPairs] = useState(false);
  useEffect(() => {
    if (ready === null || guide === null) return;
    let live = true;
    ready.stars.loadColumns(guide.PAIR_COLUMNS).then(() => { if (live) setPairs(true); }, (e: unknown) => console.warn("double stars keep the card of one", e));
    return () => { live = false; };
  }, [ready, guide]);
  const card = useMemo(() => {
    if (ready === null || shown === null) return null;
    const one = cardFor(shown, ready, names, deepNames, near);
    return shown.kind === "star" && !near && pairs && guide !== null && ready.universe.sleeper(shown) === null ? guide.pairCard(one, ready.stars, shown.row) : one;
  }, [ready, shown, names, deepNames, near, report?.loaded, pairs, guide]);
  const counted = useMemo(() => (ready === null || shown === null || near ? null : countedFor(shown, ready)), [ready, shown, near, report?.loaded]);
  const world = useMemo(() => (ready === null ? null : { ...ready, names, deepNames }), [ready, names, deepNames]);
  /** From a list: close whatever it stood in, and go. */
  const hop = (t: Target) => {
    setTrip(null);
    document.querySelector<HTMLElement>(".space__panel:popover-open")?.hidePopover();
    go(t);
  };
  const nextWonder = (found: ReadonlySet<string>) => {
    if (ready === null) return;
    const open = [...stories.keys()].map((n) => ({ n, t: wonderAt(n, ready, names?.proper ?? []) })).filter((w) => w.t !== null && w.n !== card?.title);
    const fresh = open.filter((w) => !found.has(w.n));
    const from = fresh.length > 0 ? fresh : open;
    if (from.length > 0) go(from[Math.floor(Math.random() * from.length)].t!);
  };
  const ownRow = shown !== null && shown.kind === "own" && own?.placed ? { row: own.placed.row[shown.index], table: own.table } : null;
  const starRow = shown !== null && (shown.kind === "star" || shown.kind === "planet") ? shown.row : -1;
  const layers = ready !== null && report?.inside === true && picked === null ? insideOf(ready, target!, card?.title ?? "") : null;
  const opens3 = ready !== null && target !== null && picked === null && report?.standing !== true && ready.universe.interior(target) !== null;
  const showPanel = science && starRow >= 0 && !shut && trip === null;
  useEffect(() => {
    const panel = showPanel ? document.querySelector(".space .star-panel") : null;
    ready?.universe.covered(panel === null ? 0 : panel.getBoundingClientRect().width);
  }, [ready, showPanel]);
  const step = stepAt(report);
  useEffect(() => {
    // On a phone the row of steps is wider than the screen: keep the current one in sight.
    // why not scrollIntoView: it also slides every parent, and so pushed the whole page sideways.
    const button = step === null ? null : document.getElementById(`step-${step}`);
    const row = button?.parentElement;
    if (button && row) row.scrollLeft += button.getBoundingClientRect().left + button.offsetWidth / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
  }, [step]);
  const standable = target !== null && picked === null && report?.inside !== true && (target.kind === "sun" || target.kind === "star" || target.kind === "planet" || target.kind === "body");
  const stop = trip === null ? null : trip.journey.stops[trip.at];

  return (
    <div className="space" data-worlds={webgpu ? "webgpu" : "webgl"} data-panel={showPanel ? "open" : "closed"} onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer?.files[0];
        if (file === undefined) return;
        setDropped(file);
        document.getElementById("own-table")?.showPopover();
      }}>
      <canvas ref={canvas} className="space__picture" tabIndex={0} role="application"
        aria-label="The universe in three dimensions. Arrow keys turn the view, plus and minus zoom, W, A, S and D fly. Enter picks the thing in the middle, and Enter again flies there. Or use the search." />
      <canvas ref={worlds} className="space__over" aria-hidden="true" />
      <canvas ref={ink} className="space__names" aria-hidden="true" />
      <header className="space__top">
        <h1 className="name">Star Search</h1>
        <div className="search" role="search">
          <RoundButton className="search__open" label="Find something" {...opens("search-field")}><Icon name="search" /></RoundButton>
          <div id="search-field" className="search__field" {...popover}
            onToggle={(e) => { if (e.newState === "open") e.currentTarget.querySelector("input")?.focus(); }}>
            <SearchBox load={load} onChoose={choose} />
          </div>
        </div>
        <div className="space__modes" role="group" aria-label="How to read it">
          <button type="button" aria-pressed={!science} onClick={() => setScience(false)}>Explore</button>
          <button type="button" aria-pressed={science} onClick={() => { setScience(true); setShut(false); }}>Science</button>
        </div>
        <a className="space__flat tool" href={starRow >= 0 && ready !== null ? `/map#star=${ready.stars.column("star_id")[starRow]}` : "/map"} aria-label="See it in 2D, on the flat map"><Icon name="flat" />2D</a>
        <nav aria-label="More about Star Search">
          <RoundButton label="Menu" {...opens("space-links")}><Icon name="menu" /></RoundButton>
          <div id="space-links" className="space__links" {...popover}>
            <button type="button" {...opens("own-table")}>Open your own table</button>
            <a href="/map">The flat map</a>
            <a href="/how-it-works">How it works</a>
            <a href="/about-the-data">About the data</a>
            <a href="/how-accurate">How accurate is it?</a>
          </div>
        </nav>
        <div id="own-table" className="space__own" {...popover}><OwnTable universe={ready?.universe ?? null} dropped={dropped} onOpened={setOwn} /></div>
      </header>

      {problem !== null ? (
        <div className="space__problem" role="alert">
          <p>{problem}</p>
          <p><a href="/map">Open the flat map</a> {ready !== null ? <button type="button" onClick={() => setProblem(null)}>Close</button> : null}</p>
        </div>
      ) : null}
      {ready === null && problem === null ? <p className="space__wait" role="status">Placing the stars…</p> : null}

      {trip !== null && stop !== null ? (
        <section className="space__card" aria-live="polite" aria-label={trip.journey.name}>
          <p className="space__what">{trip.journey.name}, stop {trip.at + 1} of {trip.journey.stops.length}</p>
          <p className="space__say">{stop.say}</p>
          <div className="space__acts">
            {trip.at > 0 ? <PillButton onClick={() => visit(trip.journey, trip.at - 1)}>Back</PillButton> : null}
            {trip.at + 1 < trip.journey.stops.length ? <PillButton className="pill--go" onClick={() => visit(trip.journey, trip.at + 1)}>Next</PillButton> : null}
            <PillButton onClick={() => setTrip(null)}>{trip.at + 1 < trip.journey.stops.length ? "Leave" : "Explore from here"}</PillButton>
          </div>
        </section>
      ) : showPanel || shut || card === null ? null : (
        <section className={`space__card${more ? "" : " is-short"}`} aria-live="polite">
          <RoundButton className="space__shut" label="Close" onClick={() => { setShut(true); ready?.universe.pick(null); }}><Icon name="close" /></RoundButton>
          {ready !== null && report !== null && report.choices.length > 1 && picked !== null ? (
            <div className="space__which" role="group" aria-label="Which one did you mean?">
              {report.choices.map((t) => {
                const name = ready.universe.nameOf(t) || "A galaxy";
                return <button key={toCode(t, ready.stars)} type="button" aria-pressed={sameTarget(t, picked)} onClick={() => ready.universe.pick(t, report.choices)}>{name}</button>;
              })}
            </div>
          ) : null}
          <h2>{layers?.title ?? card.title}</h2>
          <p className="space__what">{layers?.what ?? card.what}</p>
          {layers !== null ? (
            <ol className="space__layers">{layers.layers.map((l) => <li key={l.name}><strong>{l.name}</strong> {l.what}{science ? <span>{l.span}</span> : null}</li>)}</ol>
          ) : ownRow !== null ? (
            <dl className="space__cells">{ownRow.table.columns.slice(0, 40).map((c, i) => <div key={i}><dt>{c.name}{c.unit !== "" ? ` (${c.unit})` : ""}</dt><dd>{c.text?.[ownRow.row] ?? c.numbers?.[ownRow.row]?.toString() ?? ""}</dd></div>)}</dl>
          ) : card.lines.length > 0 ? <ul>{card.lines.map((l) => <li key={l}>{l}</li>)}</ul> : null}
          {ready !== null && starRow >= 0 && picked === null && layers === null ? <PlanetButtons ready={ready} row={starRow} current={target} go={go} /> : null}
          <div className="space__acts">
            {picked !== null ? <PillButton className="pill--go" onClick={() => go(picked)}>Fly there <Icon name="go" /></PillButton> : null}
            {opens3 ? <PillButton aria-pressed={report?.inside === true} onClick={() => ready?.universe.lookInside(report?.inside !== true)}><Icon name="inside" /> {report?.inside === true ? "Close it" : "Look inside"}</PillButton> : null}
            {near || (report?.heart === "there" && picked === null && !report.flying) ? <PillButton onClick={() => (near ? go(target!) : ready?.universe.toHeart())}><Icon name="inside" /> {near ? "Back out" : "Go to its black hole"}</PillButton> : null}
            {standable ? <PillButton aria-pressed={report?.standing === true} onClick={() => ready?.universe.stand(report?.standing !== true)}><Icon name="eye" /> {report?.standing === true ? "Step back" : "Look at the sky from here"}</PillButton> : null}
            {target?.kind === "body" && target.name === "Earth" && picked === null && layers === null ? <PillButton aria-pressed={cloudy} onClick={() => { setCloudy(!cloudy); if (ready !== null) { ready.universe.cloudy = !cloudy; ready.universe.wake(); } }}><Icon name="cloud" /> Clouds</PillButton> : null}
            <PillButton className="space__more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Less" : "More"}</PillButton>
            {target?.kind === "sun" && picked === null && layers === null && report?.standing !== true ? <PillButton aria-pressed={ultra} onClick={() => { setUltra(!ultra); if (ready !== null) { ready.universe.ultra = !ultra; ready.universe.wake(); } }}><Icon name="solar" /> Ultraviolet</PillButton> : null}
          </div>
          {guide !== null && world !== null && report !== null && layers === null && !near && !report.standing ? <guide.CardTabs world={world} target={shown!} title={card.title} go={hop} report={report} stories={stories} counted={counted} here={picked === null && !report.flying} onNext={nextWonder} /> : null}
          {report?.standing === true && picked === null ? (
            <p className="space__honest">Each star is where you would see it from here, and as bright. The glow behind them is the Gaia spacecraft's map of the Milky Way as seen from home, made stronger than your eyes could see it.</p>
          ) : (layers ?? card).honest !== "" ? <p className="space__honest">{(layers ?? card).honest}</p> : null}
        </section>
      )}

      {showPanel && ready !== null ? (
        <StarPanel stars={ready.stars} source={ready.source} row={starRow} onClose={() => setShut(true)} returnFocus={canvas}
          alike={null} onAlike={(a) => a !== null && a.rows.length > 0 && go({ kind: "star", row: a.rows[0] })} onChoose={(row) => go({ kind: "star", row })} onCompare={() => undefined}>
          {guide !== null && world !== null && report !== null ? <guide.CardTabs plain world={world} target={shown!} title={card?.title ?? ""} go={hop} report={report} stories={stories} counted={counted} here={false} onNext={nextWonder} /> : null}
        </StarPanel>
      ) : null}

      <aside aria-label="Lock and time" className="space__aids pointer-events-none absolute inset-x-0 z-10 flex flex-col items-center gap-2 *:pointer-events-auto">
        {ready !== null && report !== null && report.lock.target.kind !== "scene" && !report.standing && !report.flying && report.stage === "off" ? (
          report.lock.on
            ? <p className="m-0 flex items-center gap-1.5 text-sm text-muted [text-shadow:0_0_4px_#000]"><Icon name="lock" /> Locked on {lockName(ready, report)}</p>
            : <PillButton className="pill--go" onClick={() => ready.universe.lockOn()} aria-keyshortcuts="F"><Icon name="lock" /> Lock on {lockName(ready, report)} again</PillButton>
        ) : null}
        {ready !== null && target?.kind === "star" && picked === null && report?.standing !== true ? <Suspense fallback={null}><LightStrip universe={ready.universe} stars={ready.stars} source={ready.source} row={target.row} /></Suspense> : null}
        {ready !== null && report !== null && inSolarSystem(report) ? <Timeline universe={ready.universe} clock={report.clock} /> : null}
      </aside>
      <footer className="space__foot">
        <p className="space__where">{report === null ? "" : where(report)}</p>
        <div className="space__steps" role="group" aria-label="How far out">
          {STEPS.map((id) => <button key={id} id={`step-${id}`} type="button" aria-pressed={step === id} title={STEP_WORDS[id]} data-small={id === "all" ? "" : undefined}
            onClick={() => { setTrip(null); go({ kind: "scene", id }); }}><Icon name={id} /><span>{STEP_WORDS[id]}</span></button>)}
        </div>
        <div className="space__tools">
          <PillButton onClick={() => { setTrip(null); go({ kind: "body", name: "Earth" }); }}><Icon name="home" /> <span>Home</span></PillButton>
          <PillButton aria-pressed={figures} onClick={() => figuresOn(!figures)}><Icon name="figures" /> <span>Constellations</span></PillButton>
          <PillButton {...opens("journeys")}><Icon name="journeys" /> <span>Journeys</span></PillButton>
          <div id="journeys" className="space__journeys" {...popover}>
            {JOURNEYS.map((j) => (
              <button key={j.id} type="button" onClick={(e) => { e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); visit(j, 0); }}>
                <strong>{j.name}</strong> <span>{j.line}</span>
              </button>
            ))}
          </div>
          <PillButton {...opens("tonight")}><Icon name="tonight" /> <span>Tonight</span></PillButton>
          <PillButton {...opens("logbook")}><Icon name="logbook" /> <span>Logbook</span></PillButton>
          {(["tonight", "logbook"] as const).map((id) => (
            <div key={id} id={id} className="space__panel" {...popover} onToggle={(e) => { const open = e.newState === "open"; setPanel((p) => (open ? id : p === id ? null : p)); }}>
              {panel !== id ? null : guide === null || world === null ? <p>One moment…</p> : id === "tonight" ? <guide.Tonight world={world} go={hop} /> : <guide.Logbook world={world} go={hop} target={target} />}
            </div>
          ))}
        </div>
      </footer>
      {guide !== null && world !== null && report !== null ? <guide.Watcher world={world} report={report} /> : null}
    </div>
  );
}

const lockName = (ready: Ready, r: Report): string => ready.universe.nameOf(r.lock.target) || "it";
/** Is anything that the clock moves in view? */
const inSolarSystem = (r: Report): boolean => r.stage === "off" && !r.flying && r.fromSunLy < 0.02 && (r.standing || r.reachLy < 0.02);

function PlanetButtons({ ready, row, current, go }: { ready: Ready; row: number; current: Target | null; go: (t: Target) => void }) {
  const planets = ready.universe.planetsOf(row);
  if (planets.length === 0) return null;
  return (
    <div className="space__worlds" role="group" aria-label="Its planets">
      <button type="button" aria-pressed={current?.kind === "star"} onClick={() => go({ kind: "star", row })}>Star</button>
      {planets.map((p, index) => (
        <button key={p.name} type="button" aria-pressed={current?.kind === "planet" && current.index === index} onClick={() => go({ kind: "planet", row, index })}>{p.name.split(" ").at(-1)}</button>
      ))}
    </div>
  );
}

/** Which step of the scale the view is nearest to. */
function stepAt(r: Report | null): SceneId | null {
  if (r !== null && r.stage !== "off") return "deep";
  if (r === null || r.standing || r.target.kind !== "scene") return null;
  let best: SceneId | null = null;
  let gap = Math.log(6);
  for (const id of STEPS) {
    if (id === "deep") continue; // a place to go, not a distance
    const d = Math.abs(Math.log(r.reachLy / SCENES3[id].dist));
    if (d < gap) [gap, best] = [d, id];
  }
  return best;
}

/** One line on where the eye is: "You are 4.2 light years from the Sun." */
function where(r: Report): string {
  if (r.stage === "in" && r.fromSunLy < 1e8) return "You are at home, looking through the telescope.";
  if (r.stage === "aim") return "Looking ever closer at one small, dark spot of sky.";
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

function cardFor(t: Target, r: Ready, names: { proper: readonly string[]; name: readonly string[] } | null, deepNames: { readonly [k: string]: readonly string[] } | null, near: boolean): Card {
  const u = r.universe;
  const sleeper = u.sleeper(t);
  if (sleeper !== null) return sleeperCard(sleeper, near);
  const hole = near ? u.hole(t) : null;
  if (hole !== null) return holeCard(hole.where, hole.suns, hole.source, hole.off);
  const year = new Date().getFullYear();
  if (t.kind === "scene") return { title: SCENES3[t.id].name, what: SCENE_WORDS[t.id].what, lines: [], honest: SCENE_WORDS[t.id].honest };
  if (t.kind === "sun")
    return SUN_CARD;
  if (t.kind === "body") {
    const b = bodyNamed(t.name)!;
    return bodyCard(b, length(bodyPlace(b, u.days)) / LY_PER_AU, (b.radiusKm / KM_PER_LY) / EARTH_RADIUS_LY);
  }
  if (t.kind === "mark") {
    const m = r.space.index.landmarks[t.index];
    const row = u.clusterRow(t.index);
    if (row !== null) return clusterCard(m.name, row.layer === "globulars", m.ly, u.clusterNumbers(row.layer, row.index));
    return { title: m.name, what: `${m.what[0].toUpperCase()}${m.what.slice(1)}.`, lines: [`About ${formatLy(Number(m.ly.toPrecision(2)))} light years away.`], honest: `Distance from ${m.source}.` };
  }
  if (t.kind === "deep") {
    const name = u.nameOf(t) || deepNames?.[t.layer]?.[t.index] || "A galaxy";
    if (!u.has(t.layer)) return { title: name, what: "Looking up where it is…", lines: [], honest: "" };
    const ly = length(u.placeOf(t));
    if (t.layer === "galaxies") return galaxyCard(name, u.galaxyType(t.index), u.galaxyRadius(t.index), ly);
    return clusterCard(name, t.layer === "globulars", ly, u.clusterNumbers(t.layer, t.index));
  }
  if (t.kind === "nebula") return cloudCard(u.cloud(t.index));
  if (t.kind === "own") return { title: u.nameOf(t), what: `About ${formatLy(Number(length(u.placeOf(t)).toPrecision(3)))} light years from the Sun.`, lines: [], honest: "This comes from the table you opened. We have not checked it." };
  if (t.kind === "field") return fieldCard(u.nameOf(t), u.fieldFacts(t.index));
  const star = names === null ? "This star" : names.proper[t.row] || names.name[t.row];
  const n = u.starNumbers(t.row);
  if (t.kind === "planet") {
    const p = u.planetsOf(t.row)[t.index];
    return planetCard(p, u.warmth(t.row, t.index), orbitLy(p.periodD ?? 30, massGuess(n)) / LY_PER_AU, star);
  }
  return starCard(star, n, r.stars.derived.distLy[t.row], u.planetsOf(t.row).length, r.stars.derived.distClass[t.row] === DIST_ROUGH, year);
}

function insideOf(r: Ready, t: Target, title: string): ReturnType<typeof insideCard> | null {
  const i = r.universe.interior(t);
  if (i === null) return null;
  const km = t.kind === "body" ? bodyNamed(t.name)!.radiusKm : 695_700 * (t.kind === "star" ? r.universe.starNumbers(t.row).radiusSuns : 1);
  return insideCard(t.kind === "sun" ? "Sun" : title, i, km);
}
