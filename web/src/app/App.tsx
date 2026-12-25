// Study tier: PLUMBING
//
// The app: the frame, with everything inside it. Loads the stars, then the outer universe,
// and joins the parts: the map, the arrangement bar and its charts, the search, and the panel
// for whatever is chosen. One thing is chosen at a time, a star or something beyond them.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrangeChart, ArrangeSwitch, useArranger } from "../components/arrange";
import { DeepPanel, type DeepChoice } from "../components/deep/DeepPanel";
import { FilterPanel, inWords, useFilter } from "../components/filter";
import { Frame, Icon, PillButton, RoundButton, Tag } from "../components/frame";
import { StarMap, ZoomControls, createMapControls } from "../components/map";
import { Threads, type Alike } from "../components/matches";
import { PickLayer, StarPanel, planetsOf } from "../components/panel";
import { SearchBox } from "../components/search/SearchBox";
import { DATA_BASE, fetchSource, loadCatalogue, plainMessage, type Catalogue } from "../lib/data";
import { DEEP_BASE, loadDeepSky, unpack, type DeepSky } from "../lib/deep";
import { fromHash, isEmpty, toHash } from "../lib/filter";
import { buildEntries, type Entry } from "../lib/search";

export function App() {
  const [stars, setStars] = useState<Catalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deep, setDeep] = useState<DeepSky | null>(null);
  const [chosen, setChosen] = useState(-1);
  const [beyond, setBeyond] = useState<DeepChoice | null>(null);
  const [alike, setAlike] = useState<Alike | null>(null);
  const controls = useMemo(createMapControls, []);
  const source = useMemo(() => fetchSource(DATA_BASE), []);
  /** The map's box: where focus goes when the panel closes and nothing else had it. */
  const mapBox = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let live = true;
    loadCatalogue(source).then(
      (c) => live && setStars(c),
      (e: unknown) => live && setError(plainMessage(e)),
    );
    // Without it the map still shows every star, so a failure here is not the visitor's problem.
    loadDeepSky(fetchSource(DEEP_BASE)).then((d) => live && setDeep(d), () => undefined);
    return () => {
      live = false;
    };
  }, [source]);

  const arranger = useArranger(stars, source, controls);

  // A link to a view: read once, when the stars are there, and kept up to date after that.
  const first = useMemo(() => fromHash(location.hash), []);
  const [filtering, setFiltering] = useState(false);
  const filter = useFilter(stars, source, controls, first.limits, filtering);
  const [arrangement, setArrangement] = useState(first.arrangement);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (stars === null || arranger === null) return;
    const stop = arranger.subscribe(() => setArrangement(arranger.state().selected));
    if (first.arrangement !== "around") arranger.choose(first.arrangement);
    if (first.star === null) setOpened(true);
    else
      stars.loadColumns(["star_id"]).then(() => {
        const row = stars.column("star_id").indexOf(first.star!);
        if (row >= 0) {
          const ly = stars.derived.distLy[row];
          if (ly === ly) controls.handle?.goTo(Math.max(12, ly * 1.6));
          setChosen(row);
        }
        setOpened(true);
      }, () => setOpened(true));
    return stop;
  }, [stars, arranger]);
  useEffect(() => {
    if (!opened || stars === null) return;
    const write = () => {
      try {
        history.replaceState(null, "", toHash({ star: chosen >= 0 ? stars.column("star_id")[chosen] : null, arrangement, limits: filter.limits }) || location.pathname);
      } catch {
        // why: Safari refuses after 100 changes in 30 seconds. The view is right; only its address lags until the next change.
      }
    };
    // Typing changes the filter with every key, so the address waits for a pause.
    const timer = setTimeout(() => (chosen < 0 ? write() : void stars.loadColumns(["star_id"]).then(write, () => undefined)), 250);
    return () => clearTimeout(timer);
  }, [opened, chosen, arrangement, filter.limits]);

  const chooseStar = useCallback((row: number) => {
    setBeyond(null);
    setAlike(null);
    if (row >= 0) setFiltering(false);
    setChosen(row);
  }, []);
  const chooseBeyond = useCallback((choice: DeepChoice | null) => {
    setChosen(-1);
    setAlike(null);
    setFiltering(false);
    setBeyond(choice);
  }, []);
  const load = useCallback(
    async () => {
      if (stars === null) return new Promise<never>(() => undefined); // still loading: a new `load` follows when the stars are here
      return buildEntries(stars, deep, await planetsOf(source).catch(() => null)); // without the planets, names still work
    },
    [stars, deep],
  );
  /** Shows the stars like the chosen one, from far enough out to see where most of them are. */
  const showAlike = (next: Alike | null) => {
    setAlike(next);
    if (next === null || stars === null) return;
    const far = [next.row, ...next.rows].map((r) => stars.derived.distLy[r]).filter((ly) => ly === ly).sort((a, b) => a - b);
    controls.handle?.goTo(Math.max(12, (far[Math.floor(far.length * 0.8)] ?? 0) * 1.2));
  };
  /** Takes the visitor to an answer: far enough out that it sits well inside the view. */
  const go = (entry: Entry) => {
    if (stars === null) return;
    const map = controls.handle;
    arranger?.choose("around");
    const t = entry.target;
    if (t.kind === "star") {
      const ly = stars.derived.distLy[t.row];
      if (ly === ly) map?.goTo(Math.max(12, ly * 1.6));
      chooseStar(t.row);
    } else if (deep !== null && t.kind === "deep") {
      const pairs = deep.get(t.layer);
      if (pairs === null) return;
      const place = unpack(deep.index, pairs, t.index);
      map?.goTo(Math.max(1500, place.ly * 1.6));
      chooseBeyond({ layer: t.layer, index: t.index, name: entry.label, ...place });
    } else if (deep !== null && t.kind === "landmark") {
      const m = deep.index.landmarks[t.index];
      map?.goTo(Math.max(1000, m.ly * 1.6));
      setChosen(-1);
      setBeyond(null);
    }
  };

  const openFilter = () => {
    chooseBeyond(null);
    setFiltering(true);
  };
  const filterOn = !isEmpty(filter.limits);
  const filterWords = filterOn && filter.answer !== null ? `Filter: ${filter.answer.count.toLocaleString("en-GB")} fit` : "Filter";
  const closeFilter = () => {
    setFiltering(false);
    mapBox.current?.focus({ preventScroll: true });
  };

  const panel =
    stars !== null && filtering ? (
      <FilterPanel limits={filter.limits} answer={filter.answer} problem={filter.problem} onLimits={filter.setLimits} onDownload={() => void filter.download()} onClose={closeFilter} />
    ) : stars !== null && beyond === null ? (
      <StarPanel stars={stars} source={source} row={chosen} onClose={() => chooseStar(-1)} returnFocus={mapBox}
        alike={alike} onAlike={showAlike} onChoose={chooseStar} onCompare={() => arranger?.choose("light")}
      />
    ) : beyond !== null && deep !== null ? (
      <DeepPanel choice={beyond} sky={deep} onClose={() => { setBeyond(null); mapBox.current?.focus({ preventScroll: true }); }} />
    ) : null;

  return (
    <Frame
      tag={stars?.illustrative === true ? <Tag>Illustrative</Tag> : null}
      search={<SearchBox load={load} onChoose={go} />}
      tools={
        stars !== null ? (
          <>
            {filterOn && filter.answer !== null ? (
              <PillButton className="tool tool--words tool--quiet" onClick={() => filter.setLimits({})}>Show all</PillButton>
            ) : null}
            <PillButton className="tool tool--words" aria-pressed={filterOn} title={inWords(filter.limits)} onClick={openFilter}>{filterWords}</PillButton>
            <RoundButton className="tool tool--icon" aria-pressed={filterOn} label={filterWords} onClick={openFilter}><Icon name="filter" /></RoundButton>
          </>
        ) : null
      }
      bottomStart={arranger !== null ? <ArrangeSwitch arranger={arranger} /> : null}
      bottomEnd={stars !== null ? <ZoomControls controls={controls} /> : null}
      panel={panel}
      panelOpen={filtering || chosen >= 0 || beyond !== null}
    >
      <StarMap stars={stars} error={error} controls={controls} deep={deep} />
      {arranger !== null ? <ArrangeChart arranger={arranger} /> : null}
      {stars !== null ? <Threads stars={stars} controls={controls} alike={alike} /> : null}
      {stars !== null ? <PickLayer stars={stars} source={source} controls={controls} chosen={chosen} onChoose={chooseStar} onChooseDeep={chooseBeyond} anchor={mapBox} /> : null}
    </Frame>
  );
}
