// Study tier: PLUMBING
//
// The panel for something beyond the stars: what it is, how far, how well that is known, and
// where the figure comes from.
import { useEffect, useRef, useState } from "react";
import type { DeepSky } from "../../lib/deep";
import { formatLy } from "../../lib/render";
import { Panel } from "../frame";
import type { DeepHit } from "../map/controller";
import "./deep.css";

export type DeepChoice = DeepHit & { readonly name?: string; readonly what?: string };

export const KINDS = {
  clusters: {
    kind: "Star cluster",
    text: "A family of stars that were born together from one cloud of gas, and still travel together.",
    sure: "Worked out from the parallaxes of its stars, measured by the Gaia telescope.",
    source: "Hunt & Reffert 2023, from Gaia DR3",
  },
  globulars: {
    kind: "Globular cluster",
    text: "A ball of very old stars, often hundreds of thousands of them, circling our Galaxy.",
    sure: "Several ways of measuring it, put together. For most it is good to about one part in twenty.",
    source: "Baumgardt & Vasiliev 2021",
  },
  galaxies: {
    kind: "Galaxy",
    text: "A whole galaxy, held together by gravity. A big one has billions of stars, the smallest only about a thousand.",
    sure: "Measured without using its speed. For one galaxy it is good to about one part in five.",
    source: "Tully et al. 2023, Cosmicflows-4",
  },
} as const;

/** How long the light took, in words. Only near home, where it is simply the distance. */
const lightTime = (ly: number): string =>
  ly < 5e8 ? `The light you would see left it about ${formatLy(Number(ly.toPrecision(2)))} years ago.` : "Space has stretched since the light set out, so this is the distance today.";

export function DeepPanel({ choice, sky, onClose }: { choice: DeepChoice; sky: DeepSky; onClose: () => void }) {
  const [name, setName] = useState(choice.name ?? "");
  const root = useRef<HTMLDivElement>(null);
  const info = KINDS[choice.layer];
  const added = sky.index.layers.get(choice.layer)?.added;
  const other = added !== undefined && choice.index >= added.from ? added.source : null;
  useEffect(() => {
    let live = true;
    setName(choice.name ?? "");
    if (choice.name === undefined) sky.names().then((n) => live && setName(n[choice.layer][choice.index]), () => undefined);
    root.current?.focus({ preventScroll: true });
    return () => {
      live = false;
    };
  }, [choice, sky]);
  return (
    <Panel open title={name === "" ? info.kind : name} onClose={onClose}>
      <div className="deep" ref={root} tabIndex={-1} onKeyDown={(e) => e.key === "Escape" && onClose()}>
        <p className="deep__kind">{info.kind}</p>
        <p>{choice.what === undefined ? info.text : `${choice.what[0].toUpperCase()}${choice.what.slice(1)}. ${info.text}`}</p>
        <dl className="deep__facts">
          <dt>How far away</dt>
          <dd>
            {formatLy(Number(choice.ly.toPrecision(3)))} light years
            <span className="deep__quiet">{other === null ? info.sure : "Worked out from how bright its stars look. For most it is good to about one part in ten."}</span>
          </dd>
          <dt>Looking back</dt>
          <dd>{lightTime(choice.ly)}</dd>
          <dt>Source</dt>
          <dd>{other ?? info.source}</dd>
        </dl>
      </div>
    </Panel>
  );
}
