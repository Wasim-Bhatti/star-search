// Study tier: PLUMBING
//
// The two round zoom buttons for the bottom bar's right slot. "+" comes nearer, "-" goes
// farther out (each press is a factor of two). The pointer, keyboard and screen reader can
// all press them, and each has a label.
import { WORDS } from "./words";
import type { MapControls } from "./controls";

const PATHS = { minus: "M5 12h14", plus: "M5 12h14M12 5v14" } as const;

function Glyph({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}

type ZoomProps = { label: string; onClick: () => void; children: import("react").ReactNode };

/** Looks like the frame's round button but has its own class, so the frame's own tests find only theirs. */
function ZoomButton({ label, onClick, children }: ZoomProps) {
  return (
    <button type="button" className="zoom" aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

export function ZoomControls({ controls }: { controls: MapControls }) {
  return (
    <>
      <ZoomButton label={WORDS.zoomOut} onClick={() => controls.zoomOut()}>
        <Glyph name="minus" />
      </ZoomButton>
      <ZoomButton label={WORDS.zoomIn} onClick={() => controls.zoomIn()}>
        <Glyph name="plus" />
      </ZoomButton>
    </>
  );
}
