// Study tier: PLUMBING
//
// Writes on a flat canvas over the 3D picture: names, the ring round what you point at or have
// picked, and the captions of a world cut open. Names that would run into one already written
// are left out, in order of importance, so the picture never fills with text. A name fades in and
// out over a fifth of a second, because names that blink look like a fault.
import { project, type Look } from "./camera";
import type { Vec3 } from "./frame";

export type Label = {
  readonly text: string; readonly at: Vec3;
  /** The thing we look at: written larger. */
  readonly strong: boolean;
  /** Pixels to keep clear of the middle, for a thing that is wide on the screen. */
  readonly offset: number;
  /** A small ring marks the place, for things too small to see. */
  readonly dot?: boolean;
  /** The colour of a world too small to see: a spot of it stands inside the ring. */
  readonly fill?: string;
  readonly home?: boolean;
  readonly faint?: boolean;
  /** Only the ring, no words. */
  readonly quiet?: boolean;
};
export type Paper = {
  readonly ink: CanvasRenderingContext2D; readonly look: Look; readonly focal: number;
  readonly width: number; readonly height: number; readonly shift: readonly [number, number];
};
export const onPaper = (p: Paper, at: Vec3): { x: number; y: number; depth: number } => {
  const s = project(p.look, p.focal, at);
  const half = p.height / 2;
  return { x: (p.width / 2) * (1 + p.shift[0]) + s.x * half, y: half * (1 - p.shift[1]) - s.y * half, depth: s.depth };
};
const FONT = "Satoshi, system-ui, sans-serif";

function write(ink: CanvasRenderingContext2D, text: string, x: number, y: number, colour: string): void {
  // A dark edge keeps the words readable over a bright star or galaxy.
  ink.lineWidth = 5;
  ink.lineJoin = "round";
  ink.strokeStyle = "rgba(6, 6, 8, 0.85)";
  ink.strokeText(text, x, y + 0.5);
  ink.fillStyle = colour;
  ink.fillText(text, x, y + 0.5);
}

/** How far each name has faded in; kept between pictures. */
export type Fades = Map<string, { share: number; label: Label; wanted: boolean }>;

/** Draws the names. True while one is still fading. */
export function drawLabels(p: Paper, fades: Fades, wanted: readonly Label[], seconds: number, share: number, ball: { at: Vec3; radiusLy: number } | null): boolean {
  const { ink, width, height } = p;
  const b = ball === null ? null : onPaper(p, ball.at);
  const cover = ball === null || b === null || !(b.depth > 0) ? 0 : (ball.radiusLy / b.depth) * p.focal * (height / 2);
  for (const f of fades.values()) f.wanted = false;
  for (const l of wanted) {
    const f = fades.get(l.text);
    if (f === undefined) fades.set(l.text, { share: 0, label: l, wanted: true });
    else Object.assign(f, { label: l, wanted: true });
  }
  const taken: [number, number, number, number][] = [];
  let alive = false;
  ink.textBaseline = "middle";
  // Wanted ones first and in their order, so a name on its way out never pushes one aside.
  const order = [...wanted.map((l) => fades.get(l.text)!), ...[...fades.values()].filter((f) => !f.wanted)];
  for (const f of order) {
    const l = f.label;
    const s = onPaper(p, l.at);
    const { x, y } = s;
    let show = f.wanted && s.depth > 0 && l.text !== "";
    if (b !== null && cover > 6 && s.depth > b.depth && Math.hypot(x - b.x, y - b.y) < cover * 1.04) show = false;
    if (x < -20 || x > width + 20 || y < 60 || y > height - 40) show = false;
    ink.font = `${l.strong ? 600 : 500} ${l.strong ? 15 : l.faint ? 12 : 13}px ${FONT}`;
    const w = ink.measureText(l.text).width;
    const clear = 11 + l.offset;
    const left = l.faint ? x - w / 2 : x + clear + w > width - 8 ? x - clear - w : x + clear;
    const box: [number, number, number, number] = [left - 4, y - 10, left + w + 4, y + 10];
    const words = l.quiet !== true && !taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
    if (!words && l.dot !== true) show = false;
    const goal = show ? 1 : 0;
    if (f.share !== goal) {
      f.share = seconds <= 0 ? goal : Math.max(0, Math.min(1, f.share + (goal > f.share ? 1 : -1) * (seconds / 0.2)));
      alive ||= f.share !== goal;
    }
    if (f.share <= 0 || !(s.depth > 0)) {
      if (!f.wanted) fades.delete(l.text);
      continue;
    }
    if (words && show) taken.push(box);
    ink.globalAlpha = f.share * share * (l.strong ? 1 : l.faint ? 0.5 : 0.82);
    if (l.dot) {
      ink.strokeStyle = l.home ? "#e3c58a" : l.fill ?? "#a9a59d";
      ink.lineWidth = 1.25;
      ink.beginPath();
      ink.arc(x, y, l.fill === undefined ? 5 : 7.5, 0, 2 * Math.PI);
      ink.stroke();
      if (l.fill !== undefined) {
        ink.fillStyle = l.fill;
        ink.beginPath();
        ink.arc(x, y, 4, 0, 2 * Math.PI);
        ink.fill();
      }
      if (show) taken.push([x - 6, y - 6, x + 6, y + 6]);
    }
    if (words) write(ink, l.text, left, y, l.home ? "#e3c58a" : l.strong ? "#edebe6" : "#c9c5bd");
  }
  ink.globalAlpha = 1;
  return alive;
}

/** A ring round a thing, with its name and how far it is. `size` is its radius on the screen. */
/** The outline of a ball that is only in a list, as a dashed line. Nothing when the eye is inside it. */
export function drawEdge(p: Paper, at: Vec3, radius: number, share: number): void {
  const { ink } = p;
  const s = onPaper(p, at);
  const from = Math.hypot(at[0] - p.look.eye[0], at[1] - p.look.eye[1], at[2] - p.look.eye[2]);
  if (!(s.depth > 0) || from <= radius * 1.02 || share <= 0) return;
  ink.save();
  ink.globalAlpha = 0.8 * share * Math.min(1, (from / radius - 1.02) * 4);
  ink.strokeStyle = "#8fb4ff";
  ink.lineWidth = 1.25;
  ink.setLineDash([3, 7]);
  ink.beginPath();
  ink.arc(s.x, s.y, (radius / Math.sqrt(from * from - radius * radius)) * p.focal * (p.height / 2), 0, 2 * Math.PI);
  ink.stroke();
  ink.restore();
}

export function drawRing(p: Paper, at: Vec3, size: number, name: string, far: string, picked: boolean, turn: number): void {
  const { ink } = p;
  const s = onPaper(p, at);
  if (!(s.depth > 0)) return;
  const r = Math.min(Math.max(13, size + 8), 0.46 * Math.min(p.width, p.height));
  ink.strokeStyle = picked ? "#e3c58a" : "#edebe6";
  ink.lineWidth = picked ? 1.75 : 1.25;
  ink.globalAlpha = picked ? 1 : 0.8;
  // Four arcs, slowly turning when picked.
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2;
    ink.beginPath();
    ink.arc(s.x, s.y, r, a + 0.35, a + Math.PI / 2 - 0.35);
    ink.stroke();
  }
  ink.textBaseline = "middle";
  ink.font = `600 14px ${FONT}`;
  const w = Math.max(ink.measureText(name).width, 40);
  const right = s.x + r + 10 + w < p.width - 8;
  const x = right ? s.x + r + 10 : s.x - r - 10 - w;
  write(ink, name, x, s.y - (far === "" ? 0 : 8), "#edebe6");
  if (far !== "") {
    ink.font = `500 12px ${FONT}`;
    write(ink, far, x, s.y + 9, "#c9c5bd");
  }
  ink.globalAlpha = 1;
}

/** Captions for the layers of a world cut open: a thin line from each layer to its name. */
export function drawCaptions(p: Paper, items: readonly { readonly at: Vec3; readonly name: string; readonly more: string }[], edgeX: number, share: number): void {
  const { ink } = p;
  const wide = p.width - edgeX > 260;
  const step = wide ? 40 : 24;
  const spots = items.map((i) => ({ ...i, ...onPaper(p, i.at) })).filter((s) => s.depth > 0).sort((a, b) => a.y - b.y);
  if (spots.length === 0) return;
  // Spread the captions evenly round the middle of the places they point at.
  const middle = spots.reduce((s, i) => s + i.y, 0) / spots.length;
  const top = Math.max(84, Math.min(p.height - 90 - step * (spots.length - 1), middle - (step * (spots.length - 1)) / 2));
  ink.font = `600 14px ${FONT}`;
  const widest = Math.max(...spots.map((s) => ink.measureText(s.name).width));
  const x = Math.min(edgeX + 26, p.width - (wide ? 234 : widest + 12));
  ink.textBaseline = "middle";
  spots.forEach((s, i) => {
    const y = top + i * step;
    ink.globalAlpha = share * 0.75;
    ink.strokeStyle = "#edebe6";
    ink.lineWidth = 1;
    ink.beginPath();
    ink.arc(s.x, s.y, 2.5, 0, 2 * Math.PI);
    ink.moveTo(s.x + 2.5, s.y);
    ink.lineTo(x - 22, y);
    ink.lineTo(x - 7, y);
    ink.stroke();
    ink.globalAlpha = share;
    ink.font = `600 14px ${FONT}`;
    write(ink, s.name, x, y - (wide ? 7 : 0), "#edebe6");
    if (!wide) return;
    ink.font = `500 12px ${FONT}`;
    write(ink, s.more, x, y + 9, "#c9c5bd");
  });
  ink.globalAlpha = 1;
}
