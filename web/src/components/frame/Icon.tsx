// Study tier: PLUMBING
//
// The few line icons the frame needs, drawn as inline SVG so no file is fetched.
const PATHS = {
  search: "M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13Zm5.2-1.3L20 20",
  menu: "M4 7h16M4 12h16M4 17h16",
  filter: "M4 7h16M7 12h10M10 17h4",
  close: "M6 6l12 12M18 6L6 18",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
