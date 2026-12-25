// Study tier: PLUMBING
//
// The "Credits and data" list on the About the data page: every source the star files were built
// from, with its release and licence and the build date (from `manifest.json`), then the licence
// and credit text of `NOTICE.txt`. Everything is shown as text; web addresses in the notice are
// links only when they are https. If a file cannot be loaded the list says so in plain words, and
// the page's own text (which does not need script) still carries the sources and licences.
import { useEffect, useState } from "react";
import { fetchSource, DATA_BASE, type Source } from "../../lib/data";
import { loadManifest, plainDate, type Credits as CreditsData } from "./manifest";
import { loadNotice, withLinks, type NoticeBlock, type Piece } from "./notice";

type State = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; credits: CreditsData; notice: NoticeBlock[] | null };

function Linked({ text }: { text: string }) {
  const pieces: Piece[] = withLinks(text);
  return (
    <>
      {pieces.map((p, i) =>
        typeof p === "string" ? (
          p
        ) : (
          <a key={i} href={p.href}>
            {p.text}
          </a>
        ),
      )}
    </>
  );
}

const DEFAULT_SOURCE = fetchSource(DATA_BASE);

export function Credits({ source = DEFAULT_SOURCE }: { source?: Source }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    Promise.all([loadManifest(source), loadNotice().catch(() => null)]).then(
      ([credits, notice]) => live && setState({ kind: "ready", credits, notice }),
      () => live && setState({ kind: "failed" }),
    );
    return () => {
      live = false;
    };
  }, [source]);

  if (state.kind === "loading") return <p className="credits__quiet">Loading the list of sources.</p>;
  if (state.kind === "failed") {
    return (
      <p className="credits__quiet" role="alert">
        The list of sources could not be loaded just now. The sources and their licences are also written out above, and you can try this page again later.
      </p>
    );
  }
  const { credits, notice } = state;
  return (
    <div className="credits" data-state="ready">
      <p>
        The star files were built on {plainDate(credits.builtOn)}
        {credits.stars !== null ? `. The catalogue they come from holds ${credits.stars.toLocaleString("en-GB")} stars` : ""}.
        {credits.selection !== null ? ` It was chosen like this: ${credits.selection}.` : ""}
      </p>
      <ul className="credits__sources" aria-label="Sources of the star files">
        {credits.sources.map((s) => (
          <li key={s.name} data-source={s.name}>
            <span className="credits__name">{s.name}</span>
            {s.release !== null ? <span>Release {s.release}.</span> : <span>No release number is recorded.</span>}
            {s.licence !== null ? <span>Licence: <Linked text={s.licence} />.</span> : null}
          </li>
        ))}
      </ul>
      {notice !== null ? (
        <div className="credits__notice" data-part="notice">
          <h3>The licence and credit text that comes with the star files</h3>
          {notice.map((b, i) =>
            b.kind === "title" ? null : b.kind === "paragraph" ? (
              <p key={i}>
                <Linked text={b.text} />
              </p>
            ) : (
              <ul key={i}>
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Linked text={item} />
                  </li>
                ))}
              </ul>
            ),
          )}
        </div>
      ) : (
        <p className="credits__quiet">The licence and credit text could not be loaded just now.</p>
      )}
    </div>
  );
}
