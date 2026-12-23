// Study tier: PLUMBING
//
// Keeps the limits, asks the catalogue whenever they change, and hands the answer to the map. The extra
// columns and files are fetched the first time there is something to ask.
import { useEffect, useMemo, useState } from "preact/hooks";
import type { Catalogue, LightFeatures, Planets, Source } from "../../lib/data";
import { FILTER_COLUMNS, ask, isEmpty, toCsv, type Answer, type Limits } from "../../lib/filter";
import type { MapControls } from "../map";
import { loadPanelData, planetsOf } from "../panel";
import { inWords } from "./FilterPanel";

type Loaded = { stars: Catalogue; features: LightFeatures | null; planets: Planets | null };

export function useFilter(stars: Catalogue | null, source: Source, controls: MapControls, first: Limits, open: boolean) {
  const [limits, setLimits] = useState(first);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [problem, setProblem] = useState("");
  const wanted = open || !isEmpty(limits);

  useEffect(() => {
    if (stars === null || !wanted || loaded?.stars === stars) return;
    let live = true;
    Promise.all([stars.loadColumns(FILTER_COLUMNS), loadPanelData(stars, source), planetsOf(source).catch(() => null)]).then(
      ([, panel, planets]) => {
        if (!live) return;
        setProblem("");
        setLoaded({ stars, features: panel.features, planets });
      },
      () => live && setProblem("The numbers could not be loaded just now."),
    );
    return () => {
      live = false;
    };
  }, [stars, source, wanted]);

  const answer: Answer | null = useMemo(() => (loaded === null ? null : ask(loaded.stars, loaded.features, loaded.planets, limits)), [loaded, limits]);
  useEffect(() => {
    controls.handle?.setFits(answer === null || isEmpty(limits) ? null : answer.fits);
  }, [answer, limits, controls]);

  const download = async () => {
    if (loaded === null || answer === null || answer.count === 0) return;
    const on = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const csv = toCsv(loaded.stars, await loaded.stars.text(), loaded.features, loaded.planets, answer, inWords(limits), on);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `star-search-${answer.count}-stars.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return { limits, setLimits, answer, problem, download };
}
