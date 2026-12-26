// Study tier: SUPPORTING
//
// The 3D page, as far as the first picture needs it: it loads the map, starts the engine, opens what
// the address asks for, and keeps the address up to date. What lies over the picture (the card,
// the search, the rail, the journeys) is `Face.tsx`.
//
// Approach and trade-offs:
//   The picture is what people come for, so nothing else may stand between them and it. This file and the
//   engine are fetched first; the face is asked for at the same moment but nobody waits for it, and the
//   guide, the names and the stories follow. What you look at is kept in the address after "#", so a
//   view can be sent to somebody. The address holds only our own short codes, and anything else
//   in it is ignored. Without one the page opens at the Earth, since that is where everybody
//   knows their way.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { DATA_BASE, fetchSource, loadCatalogue, loadPlanets, plainMessage } from "../../lib/data";
import { DEEP_BASE, loadDeepSky, type DeepSky } from "../../lib/deep";
import { somebodyStays } from "../../lib/space/stay";
import { loadPlanetNames, NO_PLANET_NAMES, renamed } from "../../lib/space/planetnames";
import { byNumber, loadQuasars } from "../../lib/space/quasarstories";
import { loadStories, type Stories } from "../../lib/space/stories";
import { Universe, type Report } from "../../lib/space/engine";
import { loadField } from "../../lib/space/field";
import { loadSpace, SPACE_BASE } from "../../lib/space/universe";
import { fromCode, toCode } from "./address";
import type { DeepNames, Names, Ready } from "./look";
import "./space.css";

const face = import("./Face"); // asked for now, so that it comes beside the map and not after it
const Face = lazy(() => face);
/** The guide (story, sky, sources, Atlas) is fetched once the first picture is up. */
export type Guide = typeof import("../guide");
const NONE: Stories = new Map();
const COLUMNS = ["glon_deg", "glat_deg", "dist_pc", "dist_class", "mag", "teff_k", "star_id", "radius_rsun", "lum_lsun", "hip"] as const;

export function SpaceApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const worlds = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [names, setNames] = useState<Names | null>(null);
  const [deep, setDeep] = useState<DeepSky | null>(null);
  const [deepNames, setDeepNames] = useState<DeepNames | null>(null);
  const [webgpu, setWebgpu] = useState(false);
  const [stories, setStories] = useState<Stories>(NONE);
  const [guide, setGuide] = useState<Guide | null>(null);
  /** Did the address ask for a place? Then nobody wants to be greeted. */
  const [sent, setSent] = useState(true);

  useEffect(() => {
    // The flat map used to live at this address. Its links still work.
    if (/^#[a-z]+=/.test(location.hash)) return location.replace(`/map${location.hash}`);
    let live = true;
    let universe: Universe | null = null;
    const source = fetchSource(DATA_BASE);
    const start = async () => {
      const [stars, space, planets] = await Promise.all([loadCatalogue(source, COLUMNS), loadSpace(fetchSource(SPACE_BASE)), loadPlanets(source).catch(() => null)]);
      if (!live || canvas.current === null || ink.current === null) return;
      try {
        universe = new Universe(canvas.current, ink.current, stars, space, planets);
      } catch (e) {
        console.error(e);
        setProblem("This device or browser cannot draw the 3D view. The flat map works everywhere.");
        return;
      }
      const u = universe;
      if (import.meta.env.MODE === "look") Object.assign(window, { universe: u }); // for scripts/glitches.mjs; no other build has this line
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
      const asked = fromCode(location.hash.slice(1), stars, space.index.landmarks.length, planets, (layer) => space.index.counts.get(layer) ?? 0);
      const measuring = location.hash === "#measure"; // read before the address is written anew
      setSent(asked !== null || measuring);
      setReady({ universe: u, stars, space, planets, source });
      // Whoever follows a link to one thing wants that thing; whoever only opens the map on a phone may be gone in a moment.
      if (u.small && (asked === null || /^(body|sun|scene)$/.test(asked.kind))) u.stays = somebodyStays(10_000);
      u.go(asked ?? { kind: "body", name: "Earth" });
      shown = true;
      askWorlds();
      if (measuring) import("../../lib/space/measure").then((m) => live && m.offerMeasuring(u, canvas.current!), (e: unknown) => console.warn("The measuring page did not load", e));
      import("../guide").then(async (g) => { await g.ready(); if (live) setGuide(() => g); }, (e: unknown) => console.warn("The guide did not load", e)); // the cards work without it
      loadQuasars(fetchSource(SPACE_BASE)).then((q) => { if (live) { u.quasars = byNumber(q); u.wake(); } }, (e: unknown) => console.warn("The quasars have no names now", e));
      loadStories(fetchSource(SPACE_BASE)).then((s) => { if (live) setStories(s); }, () => undefined); // the cards work without them
      u.picture.then(() => Promise.all([stars.text(), loadPlanetNames(source).catch(() => NO_PLANET_NAMES), stars.loadColumns(["star_id"])])).then(([t, known]) => {
        if (!live) return;
        const named = renamed(t, stars.column("star_id"), known);
        u.planetNames = known;
        u.setText(named);
        setNames(named);
      }, () => undefined);
      u.stays.then(() => loadDeepSky(fetchSource(DEEP_BASE))).then(async (d) => { const n = await d.names(); if (live) { u.deepNames = n; setDeep(d); setDeepNames(n); } }, () => undefined);
    };
    start().catch((e: unknown) => live && setProblem(plainMessage(e)));
    return () => {
      live = false;
      universe?.stop();
    };
  }, []);

  const target = report?.target ?? null;
  const code = ready === null || target === null ? "" : toCode(target, ready.stars, (t) => ready.universe.listed(t));
  useEffect(() => {
    if (code === "") return;
    const timer = setTimeout(() => {
      try {
        history.replaceState(null, "", `#${code}`);
      } catch {
        // why: Safari refuses after 100 changes in 30 seconds; only the address lags.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [code]);

  return (
    <div className="space" data-worlds={webgpu ? "webgpu" : "webgl"}>
      <canvas ref={canvas} className="space__picture" tabIndex={0} role="application"
        aria-label="The universe in three dimensions. Arrow keys turn the view, plus and minus zoom, W, A, S and D fly. Enter picks the thing in the middle, and Enter again flies there. Or use the search." />
      <canvas ref={worlds} className="space__over" aria-hidden="true" />
      <canvas ref={ink} className="space__names" aria-hidden="true" />
      <header><h1 className="name space__name">Star Search</h1></header>
      {problem !== null ? (
        <div className="space__problem" role="alert">
          <p>{problem}</p>
          <p><a href="/map">Open the flat map</a> {ready !== null ? <button type="button" onClick={() => setProblem(null)}>Close</button> : null}</p>
        </div>
      ) : null}
      {ready === null && problem === null ? <p className="space__wait" role="status">Placing the stars…</p> : null}
      <Suspense fallback={null}>
        <Face ready={ready} report={report} names={names} deep={deep} deepNames={deepNames} stories={stories} guide={guide} canvas={canvas} sent={sent} onProblem={setProblem} />
      </Suspense>
    </div>
  );
}
