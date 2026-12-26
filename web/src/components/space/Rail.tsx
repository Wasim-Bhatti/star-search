// Study tier: PLUMBING
//
// The depth rail: how far from home you are, and a way to jump to any depth. Upright at the right on wide
// screens, along the bottom on phones. The scale itself is in `depth.ts`.
import { memo } from "react";
import type { Target } from "../../lib/space/engine";
import { Icon } from "../frame";
import { along, DEPTHS } from "./depth";

export const Rail = memo(function Rail({ fromSunLy, go }: { fromSunLy: number; go: (t: Target) => void }) {
  const at = along(fromSunLy);
  const here = Math.round(at);
  return (
    <nav className="rail" aria-label="How far from home" style={{ "--at": at } as React.CSSProperties}>
      <span className="rail__here" aria-hidden="true" />
      {DEPTHS.map((d, i) => (
        <button key={d.name} type="button" aria-current={i === here ? "location" : undefined} data-passed={i <= at} onClick={() => go(d.to)}>
          <Icon name={d.icon} /><span>{d.name}</span>
        </button>
      ))}
    </nav>
  );
});
