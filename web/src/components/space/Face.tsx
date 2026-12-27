// Study tier: SUPPORTING
//
// What lies over the picture: the search and the menu at the top, the card, the depth rail, the dock with
// the way on, and a journey while one is under way.
//
// Approach and trade-offs:
//   The picture is the page, so each thing here has to earn its place on it. One button is lit at a
//   time, and it always leads on: to the next wonder, or to the next stop. What used to be a row of
//   buttons (journeys, tonight, the logbook) is one Atlas; what only makes sense in some
//   places (the clock, the constellations) is there only in those places; what is for experts
//   (the science view, the flat map, a table of one's own) is in the menu, in full. On a journey all
//   of it steps back. Both ways of reading, simple and scientific, look at the same numbers, so a
//   figure cannot say one thing here and another there.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { fetchSource } from "../../lib/data";
import type { DeepSky } from "../../lib/deep";
import { formatLy } from "../../lib/render";
import { length } from "../../lib/space/frame";
import { loadAbroad, loadCloudEntries, loadQuasarEntries, withNicknames } from "../../lib/guide/nicknames";
import { PAIR_COLUMNS, pairCard } from "../../lib/guide/pairs";
import { buildEntries, hostEntries, voidEntries, keysFor, type Entry } from "../../lib/search";
import type { Stories } from "../../lib/space/stories";
import { SCENES3, type Report, type SceneId, type Target } from "../../lib/space/engine";
import { BODIES } from "../../lib/space/worlds";
import { SPACE_BASE } from "../../lib/space/universe";
import { Icon, PillButton, RoundButton } from "../frame";
import { SearchBox } from "../search/SearchBox";
import { auraOf, css } from "./aura";
import { Card } from "./Card";
import { Crowd } from "./Crowd";
import type { Journey } from "./journeys";
import { useLife } from "./life";
import { cardFor, countedFor, insideOf, isCluster, resolve, where, type DeepNames, type Names, type Ready } from "./look";
import type { Opened } from "./OwnTable";
import { isNew, markFar, markFound, markStop, useProgress } from "./progress";
import { Rail } from "./Rail";
import { readings } from "./readings";
import type { Guide } from "./SpaceApp";
import { dateOf, Timeline } from "./Timeline";
import { voiceOf, type Voice } from "./voice";
import { Voyage } from "./Voyage";

const OwnTable = lazy(() => import("./OwnTable").then((o) => ({ default: o.OwnTable }))); // few people ever open a table of their own
const StarPanel = lazy(() => import("../panel").then((p) => ({ default: p.StarPanel })));
const popover = { popover: "auto" } as Record<string, string>;
const opens = (id: string) => ({ popoverTarget: id }) as Record<string, string>;
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** The figures on the sky mean something among the near stars, and from the ground of any world or star. */
const hasFigures = (r: Report): boolean => r.standing || r.target.kind === "star" || (r.target.kind === "scene" && (r.target.id === "neighbours" || r.target.id === "sky"));

type Props = {
  readonly ready: Ready | null; readonly report: Report | null; readonly names: Names | null; readonly deep: DeepSky | null; readonly deepNames: DeepNames | null;
  readonly stories: Stories; readonly guide: Guide | null; readonly canvas: RefObject<HTMLCanvasElement | null>;
  /** True when the address asked for a place. */ readonly sent: boolean; readonly onProblem: (words: string) => void;
};

export default function Face({ ready, report, names, deep, deepNames, stories, guide, canvas, sent, onProblem }: Props) {
  const [science, setScience] = useState(false);
  const [figures, setFigures] = useState(false);
  const [trip, setTrip] = useState<{ journey: Journey; at: number } | null>(null);
  const [shut, setShut] = useState(false);
  const [more, setMore] = useState(false);
  const [clock, setClock] = useState(false);
  const [own, setOwn] = useState<Opened | null>(null);
  const [dropped, setDropped] = useState<File | null>(null);
  const [atlas, setAtlas] = useState(false);
  const [tab, setTab] = useState("wonders");
  const [fresh, setFresh] = useState(isNew); // decided once: finding something must not take the greeting away
  const { found } = useProgress();
  const universe = ready?.universe ?? null;

  const go = useCallback((t: Target, stand = false) => {
    if (universe === null) return;
    setShut(false);
    setFresh(false);
    setMore(false); // a new place shows itself first
    universe.go(t);
    if (stand) universe.stand(true);
  }, [universe]);
  const showFigures = useCallback((on: boolean) => {
    setFigures(on);
    universe?.setFigures(on);
  }, [universe]);
  /** Leaves whatever is open, and goes. */
  const inward = useRef(false);
  const hop = useCallback((t: Target, heart = false) => {
    inward.current = heart; // on arrival the trip goes on, to the black hole in its middle
    setTrip(null);
    document.querySelector<HTMLElement>(".space [popover]:popover-open")?.hidePopover();
    go(t);
  }, [go]);
  const visit = (journey: Journey, at: number) => {
    if (ready === null) return;
    document.querySelector<HTMLElement>(".space [popover]:popover-open")?.hidePopover();
    setTrip({ journey, at });
    setFresh(false);
    if (at >= 0) markStop(journey.id, at + 1);
    const stop = journey.stops[at];
    if (stop === undefined) return; // the title and the end stay where they are
    showFigures(stop.stand === true);
    const t = resolve(stop, ready);
    if (t !== null) go(t, stop.stand);
  };
  const openAtlas = (at: string) => {
    setTab(at);
    document.getElementById("atlas")?.showPopover();
  };

  const target = report?.target ?? null;
  const picked = report?.picked ?? null;
  const alive = useLife(ready, (target?.kind === "star" || target?.kind === "far") && report?.standing === false ? target : null);
  useEffect(() => { if (picked !== null) { setTrip(null); setShut(false); setFresh(false); } }, [picked]);
  useEffect(() => {
    // A file may be dropped anywhere on the page.
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (file === undefined) return;
      setDropped(file);
      document.getElementById("own-table")?.showPopover();
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); };
  }, []);

  const load = useCallback(async () => {
    if (ready === null) return new Promise<never>(() => undefined); // still loading: a new `load` follows when it is ready
    const { landmarks } = ready.space.index;
    const { near } = ready.space.measured;
    const holes = near.map((s, i): Entry => ({ target: { kind: "landmark", index: landmarks.length - near.length + i }, label: s.name, note: `${s.feeds === null ? "sleeping " : ""}black hole, about ${formatLy(Number(s.ly.toPrecision(2)))} light years`, keys: keysFor(s.name, s.name.replace("Gaia ", ""), s.feeds?.also ?? "", "black hole"), rank: 10 }));
    const worlds = BODIES.map((b): Entry => ({ target: { kind: "body", name: b.name }, label: b.name === "Moon" ? "The Moon" : b.name, note: b.name === "Pluto" ? "dwarf planet" : b.orbit === undefined ? "planet of the Sun" : b.name === "Moon" ? "our moon" : `moon of ${b.orbit.of}`, keys: keysFor(b.name, b.orbit === undefined && b.name !== "Pluto" ? "planet" : ""), rank: -40 }));
    const sun: Entry = { target: { kind: "body", name: "Sun" }, label: "The Sun", note: "our own star", keys: keysFor("Sun"), rank: -40 };
    const wholes = (Object.keys(SCENES3) as SceneId[]).map((id): Entry => ({ target: { kind: "scene", id }, label: SCENES3[id].name, note: "a wide view", keys: keysFor(SCENES3[id].name, SCENES3[id].name.replace(/^(The|Our) /, ""), id === "deep" ? "Hubble Ultra Deep Field" : ""), rank: 0 }));
    const entries = [sun, ...worlds, ...await buildEntries(ready.stars, deep, ready.planets, true, ready.universe.planetNames), ...holes, ...wholes, ...hostEntries(ready.universe.hosts, ready.universe.planetNames), ...voidEntries(ready.universe.voids)];
    if (guide === null) return entries;
    const space = fetchSource(SPACE_BASE);
    const more = await Promise.all([loadCloudEntries(space), loadAbroad(space, landmarks), loadQuasarEntries(space)].map((list) => list.catch(() => []))); // the rest can be found without them
    const all = [...entries, ...more.flat()];
    return guide.knownThings(guide.guideSource).then((known) => withNicknames(all, known, { stars: ready.stars, deepNames }), () => all);
  }, [ready, names, deep, deepNames, guide]);
  /** A galaxy by its number in the PGC catalogue: 463,752 of them, looked up when somebody asks for one. */
  const beyond = (text: string): Entry | "wait" | null => {
    const number = /^\s*pgc\s*([1-9]\d{0,7})\s*$/i.exec(text)?.[1];
    if (universe === null || number === undefined) return null;
    const found = universe.lookUp({ list: "pgc", number });
    if (found === "wait" || found === null) return found;
    return { target: { kind: "listed", list: "pgc", number }, label: `PGC ${number}`, note: `galaxy, about ${formatLy(Number(length(universe.placeOf(found)).toPrecision(2)))} light years`, keys: [], rank: 0 };
  };
  const choose = (entry: Entry) => {
    const t = entry.target;
    if (t.kind === "landmark") hop({ kind: "mark", index: t.index });
    else if (t.kind === "deep") hop({ kind: "deep", layer: t.layer, index: t.index });
    else if (t.kind === "body" && t.name === "Sun") hop({ kind: "sun" });
    else if (t.kind === "nebula" || t.kind === "void" || t.kind === "listed" || t.kind === "planet" || t.kind === "host" || t.kind === "world" || t.kind === "body" || t.kind === "scene") hop(t);
    else if (ready !== null && ready.stars.derived.distLy[t.row] > 0) hop({ kind: "star", row: t.row });
    else onProblem("Nobody knows how far away that star is, so it has no place in this view. You can find it on the flat map.");
  };

  // Names in the picture make room for the words on the rail. On a phone the rail lies at the foot, and the engine leaves it alone.
  const railed = report !== null && trip === null;
  useEffect(() => {
    if (universe === null) return;
    universe.free = railed ? [136, 368] : null;
    universe.wake();
  }, [universe, railed]);

  /** The card is about what you have picked, or else about what you look at. */
  const shown = picked ?? target;
  // A tap on nothing gets an answer too, for as long as it takes to read.
  const [lost, setLost] = useState(false);
  const missed = report?.missed ?? 0;
  useEffect(() => {
    if (missed === 0) return;
    setLost(true);
    const timer = setTimeout(() => setLost(false), 4000);
    return () => clearTimeout(timer);
  }, [missed]);
  useEffect(() => setLost(false), [picked, target]);
  const near = report?.heart === "near" && picked === null;
  const among = report?.heart === "among" && picked === null ? universe!.heartCard : null;
  const [pairs, setPairs] = useState(false);
  useEffect(() => {
    if (ready === null || guide === null) return;
    let live = true;
    ready.stars.loadColumns([...PAIR_COLUMNS, "teff_source", "radius_source"]).then(() => { if (live) setPairs(true); }, (e: unknown) => console.warn("double stars keep the card of one", e));
    return () => { live = false; };
  }, [ready, guide]);
  // What Gaia calls a far star comes with its cube's list of numbers, a moment later than the star.
  const [named, setTold] = useState(0);
  const farCode = shown?.kind === "far" ? `${shown.in ?? ""}/${shown.key}/${shown.row}` : "";
  useEffect(() => {
    if (universe === null || shown?.kind !== "far") return;
    let live = true;
    universe.farAbout(shown).then(() => { if (live) setTold((n) => n + 1); }, (e: unknown) => console.warn("no name for this star", e));
    return () => { live = false; };
  }, [universe, farCode, shown?.kind === "far" && universe?.farNumbers(shown) !== null]); // asked again when its cube has come
  const loaded = (report?.loaded ?? 0) + 100 * named + 1e6 * (universe?.hosts.length ?? 0); // what is told is told again when more has come
  const card = useMemo(() => {
    if (ready === null || shown === null) return null;
    const one = among ?? cardFor(shown, ready, names, deepNames, near);
    return shown.kind === "star" && !near && pairs && guide !== null && ready.universe.sleeper(shown) === null ? pairCard(one, ready.stars, shown.row) : one;
  }, [ready, shown, names, deepNames, near, among, loaded, pairs, guide]);
  const counted = useMemo(() => (ready === null || shown === null || near ? null : countedFor(shown, ready)), [ready, shown, near, loaded]);
  const list = useMemo(() => (ready === null || shown === null ? [] : readings(shown, ready.universe, ready.stars, ready.universe.days, near || among !== null)), [ready, shown, near, among, loaded, pairs]);
  const colour = useMemo(() => (universe === null || shown === null ? null : auraOf(shown, universe, near)), [universe, shown, near, loaded]);
  const aura = colour === null ? null : css(colour);
  // The sound, off until somebody wants it. One player lives from "on" to "off".
  const [sound, setSound] = useState(false);
  const player = useRef<{ play: (v: Voice) => void; stop: () => void } | null>(null);
  const voice = report === null || colour === null ? null : voiceOf(report.fromSunLy, colour, report.around.ratio);
  const latest = useRef(voice);
  latest.current = voice;
  useEffect(() => {
    if (!sound) return;
    let live = true;
    import("./sound").then(({ Sound }) => {
      if (!live) return;
      player.current = new Sound();
      if (latest.current !== null) player.current.play(latest.current);
    }, () => setSound(false));
    return () => { live = false; player.current?.stop(); player.current = null; };
  }, [sound]);
  useEffect(() => { if (voice !== null) player.current?.play(voice); }, [voice?.root, voice?.bright, voice?.bells, voice?.echo]);
  const world = useMemo(() => (ready === null ? null : { ...ready, names, deepNames }), [ready, names, deepNames]);
  const wonders = useMemo(() => (world === null || names === null || guide === null || stories.size === 0 ? [] : guide.wonders(stories, world)), [world, names, stories, guide, loaded]);
  const mine = useMemo(() => new Set(wonders.map((x) => x.name)), [wonders]);
  if (import.meta.env.MODE === "look") Object.assign(window, { wonders }); // for scripts/glitches.mjs; no other build has this line

  const there = report !== null && !report.flying && picked === null;
  const title = card?.title ?? null;
  useEffect(() => {
    if (!inward.current || !there || report?.heart !== "there") return;
    inward.current = false;
    universe?.toHeart();
  }, [there, report?.heart, title]);
  useEffect(() => {
    if (!there || report === null) return;
    markFar(report.fromSunLy);
    if (title !== null && mine.has(title)) markFound(title);
  }, [there, title, mine, report?.fromSunLy]);

  const greeting = fresh && !sent && trip === null && report !== null;
  const next = wonders.length === 0 || report === null || guide === null ? null : guide.nextWonder(wonders, new Set(found), report.fromSunLy, title);
  const starRow = shown !== null && (shown.kind === "star" || shown.kind === "planet") ? shown.row : -1;
  const layers = ready !== null && report?.inside === true && picked === null ? insideOf(ready, target!, title ?? "") : null;
  const showPanel = science && starRow >= 0 && !shut && trip === null;
  // Tells the picture what lies over it, so that what one looks at stands in the open. Not in flight, where the
  // card is only a name, and not under the open card of a phone, which covers everything.
  const face = useRef<HTMLDivElement>(null);
  const told = useRef("");
  useEffect(() => {
    if (universe === null || report === null || report.flying || face.current === null) return;
    const all = face.current.getBoundingClientRect();
    const box = (what: string): DOMRect | undefined => face.current!.querySelector(what)?.getBoundingClientRect();
    const narrow = all.width < 700;
    let sides = { top: 0, right: 0, bottom: 0, left: 0 };
    const [panel, voyage, greet, one] = [box(".star-panel"), box(".voyage__say"), box(".greet"), box(".space__card")];
    if (panel !== undefined) sides = narrow ? { ...sides, bottom: all.height - panel.top } : { ...sides, right: all.right - panel.left };
    else if (voyage !== undefined) sides = { ...sides, bottom: all.height - voyage.top + 24 };
    else if (greet !== undefined) sides = all.width < 1100 ? { ...sides, top: 56, bottom: all.height - greet.top } : { ...sides, left: greet.right };
    else if (one !== undefined && narrow) {
      if (more) return;
      sides = { ...sides, top: 56, bottom: all.height - one.top };
    } else if (one !== undefined && all.width < 1180) sides = { ...sides, left: one.right, right: all.right - (box(".rail")?.left ?? all.right) };
    const now = JSON.stringify(sides);
    if (now === told.current) return;
    told.current = now;
    universe.setClear(Object.values(sides).some((x) => x > 0) ? sides : null);
  });
  useEffect(() => { universe?.setQuiet(trip !== null); }, [universe, trip !== null]);
  const solar = report?.timed === true;
  const timing = solar && (clock || report?.clock.live === false);
  const tabs = (plain: boolean) => (guide !== null && world !== null && report !== null && shown !== null && layers === null && !near && !report.standing
    ? <guide.CardTabs plain={plain} world={world} target={shown} title={title ?? ""} go={hop} report={report} /> : null);

  // The card stands on the foot where both do not fit side by side, and the foot is as high as what is in it.
  const foot = useRef<HTMLElement>(null);
  const [high, setHigh] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setHigh(Math.round(e.borderBoxSize[0].blockSize)));
    watch.observe(foot.current!);
    return () => watch.disconnect();
  }, []);
  // Said where you have flown to a thing: a wide view looks from far outside, and a star cluster is a crowd that the smooth law leaves out. It leaves out the crowd round our own black hole too, which is far denser than it says.
  const crowded = report !== null && target !== null && !report.flying && report.stage === "off" && !report.standing && report.heart !== "among" && report.heart !== "near" && !(report.lock.on && (target.kind === "scene" || target.kind === "void" || isCluster(target, universe!)));
  // The wheel turns the view also where a word or a button happens to lie over it. What scrolls by itself keeps its wheel.
  const wheel = (e: React.WheelEvent) => {
    if ((e.target as Element).closest(".space__card, .star-panel, [popover]") === null) canvas.current?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent));
  };
  return (
    <div ref={face} className="face" onWheel={wheel} data-panel={showPanel ? "open" : "closed"} data-voyage={trip !== null || undefined} style={{ "--foot": `${high}px`, ...(aura === null ? {} : { "--aura": aura }) } as React.CSSProperties}>
      <div className="space__top">
        <div className="search" role="search">
          <RoundButton className="search__open" label="Find something" {...opens("search-field")}><Icon name="search" /></RoundButton>
          <div id="search-field" className="search__field" {...popover}
            onToggle={(e) => { if (e.newState === "open") e.currentTarget.querySelector("input")?.focus(); }}>
            <SearchBox load={load} onChoose={choose} beyond={beyond} />
          </div>
        </div>
        <nav aria-label="More about Star Search">
          <RoundButton label="Menu" {...opens("space-links")}><Icon name="menu" /></RoundButton>
          <div id="space-links" className="space__links" {...popover}>
            <button type="button" aria-pressed={science} onClick={() => { setScience(!science); setShut(false); }}>Science view <span>{science ? "on" : "off"}</span></button>
            <button type="button" aria-pressed={sound} onClick={() => setSound(!sound)}>Sound <span>{sound ? "on" : "off"}</span></button>
            {sound ? <p>Space is silent. This is made from numbers: farther from home is lower, blue is brighter than red, and each bell is a neighbour.</p> : null}
            <a href={starRow >= 0 && ready !== null ? `/map#star=${ready.stars.column("star_id")[starRow]}` : "/map"}>See it in 2D, on the flat map</a>
            <button type="button" {...opens("own-table")}>Open your own table</button>
            <a href="/how-it-works">How it works</a>
            <a href="/about-the-data">About the data</a>
            <a href="/how-accurate">How accurate is it?</a>
          </div>
        </nav>
        <div id="own-table" className="space__own" {...popover}><Suspense fallback={null}><OwnTable universe={universe} dropped={dropped} onOpened={setOwn} /></Suspense></div>
      </div>

      {trip !== null ? (
        <Voyage journey={trip.journey} at={trip.at} flying={report?.flying === true} onStep={(at) => visit(trip.journey, at)} sound={sound} onSound={() => setSound(!sound)} onLeave={() => setTrip(null)} onOthers={() => { setTrip(null); openAtlas("journeys"); }} />
      ) : greeting ? (
        <section className="greet" aria-label="Welcome">
          <h2>This is home.</h2>
          <p>Everything else is farther away. Each star, planet and galaxy here stands where astronomers have measured it.</p>
          <div className="space__acts">
            <PillButton className="pill--go" onClick={() => { void import("./journeys").then(({ JOURNEYS }) => visit(JOURNEYS[0], -1)); }}>Take me to the edge <Icon name="go" /></PillButton>
            <PillButton onClick={() => setFresh(false)}>Look around by myself</PillButton>
          </div>
        </section>
      ) : showPanel || shut || card === null || ready === null || report === null || shown === null ? null : (
        <Card key={near ? "near" : "far"} ready={ready} report={report} shown={shown} card={card} layers={layers} alive={alive} list={list} stories={stories} wonders={mine} counted={counted} own={own} science={science} more={more} onMore={setMore}
          onScience={() => setScience(true)} go={go} onClose={() => { setShut(true); universe?.pick(null); }}>{more ? tabs(false) : null}</Card>
      )}

      {showPanel && ready !== null ? (
        <Suspense fallback={null}>
          <StarPanel stars={ready.stars} source={ready.source} row={starRow} onClose={() => setShut(true)} returnFocus={canvas}
            alike={null} onAlike={(a) => a !== null && a.rows.length > 0 && go({ kind: "star", row: a.rows[0] })} onChoose={(row) => go({ kind: "star", row })} onCompare={() => undefined}>{tabs(true)}</StarPanel>
        </Suspense>
      ) : null}

      {report === null || trip !== null ? null : <Rail fromSunLy={report.fromSunLy} go={hop} />}
      <footer ref={foot} className="space__foot">
        {trip !== null ? null : (
          <aside aria-label="Lock and time" className="space__aids">
            {ready !== null && report !== null && !report.lock.on && report.lock.target.kind !== "scene" && !report.standing && !report.flying && report.stage === "off"
              ? <PillButton onClick={() => ready.universe.lockOn()} aria-keyshortcuts="F"><Icon name="lock" /> Lock on {ready.universe.nameOf(report.lock.target) || "it"} again</PillButton> : null}
            {timing && universe !== null && report !== null ? <Timeline universe={universe} clock={report.clock} /> : null}
          </aside>
        )}
        {trip !== null || greeting ? null : (
          <div className="dock">
            {next !== null ? <PillButton className="pill--go" onClick={() => hop(next.target, next.heart)}>Next wonder <Icon name="go" /></PillButton> : null}
            <PillButton {...opens("atlas")}><Icon name="atlas" /> Atlas</PillButton>
            {shut && title !== null && target !== null ? <RoundButton label={`About ${title}`} onClick={() => setShut(false)}><Icon name="card" /></RoundButton> : null}
            {report !== null && hasFigures(report) ? <RoundButton label="Constellations" aria-pressed={figures} onClick={() => showFigures(!figures)}><Icon name="figures" /></RoundButton> : null}
            {solar && report !== null ? <PillButton className="dock__time" aria-expanded={timing} aria-label={`Time: ${DATE.format(dateOf(report.clock.days))}`} onClick={() => { if (timing) universe?.setNow(); setClock(!timing); }}><Icon name="time" /><span>{DATE.format(dateOf(report.clock.days))}</span></PillButton> : null}
          </div>
        )}
        <p className="space__where"><span role="status">{lost ? "Nothing we know of is there. Try a point of light." : ""}</span>{report === null || lost ? "" : where(report)}{crowded ? <Crowd around={report.around} /> : null}</p>
      </footer>
      {/* why the target: React hands on the opening and shutting of a chapter inside too, and one that shut emptied the whole Atlas. */}
      <div id="atlas" className="atlas" role="dialog" aria-label="Atlas" {...popover} onToggle={(e) => { if (e.target === e.currentTarget) setAtlas(e.newState === "open"); }}>
        <RoundButton className="space__shut" label="Close the Atlas" onClick={() => document.getElementById("atlas")?.hidePopover()}><Icon name="close" /></RoundButton>
        {!atlas ? null : guide === null || world === null ? <p>One moment…</p> : (
          <guide.Atlas world={world} wonders={wonders} go={hop} target={target} tab={tab} onTab={setTab} onJourney={visit} setTime={(days) => { hop({ kind: "body", name: "Earth" }); universe?.setTime(days, 1 / 24); }} />
        )}
      </div>
      {guide !== null && world !== null && report !== null ? <guide.Watcher world={world} report={report} quiet={trip !== null} /> : null}
    </div>
  );
}
