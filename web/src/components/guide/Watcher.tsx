// Study tier: SUPPORTING
//
// Watches where you are, fills in the logbook, and says so when a mission is done or a new kind of
// thing is seen.
//
// Approach and trade-offs:
//   It looks at the same report the rest of the page gets, so nothing else has to know that missions
//   exist. A message goes away by itself, because it lies over the picture; what it says stays in
//   the logbook. The place you start from fills in the field guide in silence: a message about
//   something nobody did would only be in the way.
import { useEffect, useRef, useState } from "react";
import type { Report } from "../../lib/space/engine";
import { kindHere, KINDS } from "../../lib/guide/kinds";
import { doneNow, MISSIONS, type Mission } from "../../lib/guide/missions";
import type { World } from "../../lib/guide/subject";
import { Icon, RoundButton } from "../frame";
import { RefLinks } from "./Logbook";
import { change, now } from "./state";

type News = { readonly mission: Mission } | { readonly kind: string };
/** `quiet`: on a journey nothing may talk over the story. What was done still goes into the logbook. */
export function Watcher({ world, report, quiet }: { world: World; report: Report; quiet: boolean }) {
  const [news, setNews] = useState<News | null>(null);
  const first = useRef(JSON.stringify(report.target));
  useEffect(() => {
    if (report.flying) return;
    const { logbook } = now();
    const done = doneNow({ report, world }, logbook.missions);
    const kind = kindHere(report, world);
    const fresh = kind !== null && !logbook.kinds.has(kind) ? kind : null;
    if (done.length === 0 && fresh === null) return;
    change({ logbook: { ...logbook, missions: new Set([...logbook.missions, ...done.map((m) => m.id)]), kinds: fresh === null ? logbook.kinds : new Set([...logbook.kinds, fresh]) } });
    if (quiet) return;
    if (done.length > 0) setNews({ mission: done[0] });
    else if (fresh !== null && JSON.stringify(report.target) !== first.current) setNews({ kind: fresh });
  }, [report, world, quiet]);
  useEffect(() => {
    if (news === null) return;
    const timer = setTimeout(() => setNews(null), "mission" in news ? 14_000 : 5_000);
    return () => clearTimeout(timer);
  }, [news]);
  const { logbook } = now();
  return (
    <div className="guide__news" role="status">
      {news === null ? null : "mission" in news ? (
        <section>
          <RoundButton label="Close this message" onClick={() => setNews(null)}><Icon name="close" /></RoundButton>
          <p className="guide__done">Mission done: {logbook.missions.size} of {MISSIONS.length}</p>
          <h2>{news.mission.name}</h2>
          <p>{news.mission.learnt}</p>
          <RefLinks refs={news.mission.refs} page={news.mission.page} />
        </section>
      ) : (
        <p>New in your field guide: <strong>{KINDS.find((k) => k.id === news.kind)?.name}</strong>. That makes {logbook.kinds.size} of {KINDS.length}.</p>
      )}
    </div>
  );
}
