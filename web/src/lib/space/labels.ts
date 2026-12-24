// Study tier: PLUMBING
//
// Writes names over the 3D picture on a flat canvas of its own. Names that would run into one
// already written are left out, in order of importance, so the picture never fills with text.
import { project, type Look } from "./camera";
import type { Vec3 } from "./frame";

export type Label = {
  readonly text: string; readonly at: Vec3;
  /** The thing we look at: written larger. */
  readonly strong: boolean;
  readonly offset: number;
  /** A small ring marks the place, for things too small to see. */
  readonly dot?: boolean;
  readonly home?: boolean;
  readonly faint?: boolean;
  /** Only the ring, no words. */
  readonly quiet?: boolean;
};

export function drawLabels(ink: CanvasRenderingContext2D, labels: readonly Label[], look: Look, f: number, width: number, height: number, share: number, ball: { at: Vec3; radiusLy: number } | null = null, shift: readonly [number, number] = [0, 0]): void {
  ink.clearRect(0, 0, width, height);
  const half = height / 2;
  const [midX, midY] = [(width / 2) * (1 + shift[0]), half * (1 - shift[1])];
  const taken: [number, number, number, number][] = [];
  const b = ball === null ? null : project(look, f, ball.at);
  const cover = ball === null || b === null || !(b.depth > 0) ? 0 : (ball.radiusLy / b.depth) * f * half;
  ink.textBaseline = "middle";
  for (const l of labels) {
    const s = project(look, f, l.at);
    if (!(s.depth > 0) || l.text === "") continue;
    const x = midX + s.x * half;
    const y = midY - s.y * half;
    if (b !== null && cover > 6 && s.depth > b.depth && Math.hypot(x - midX - b.x * half, y - midY + b.y * half) < cover * 1.04) continue;
    if (x < -20 || x > width + 20 || y < 60 || y > height - 40) continue;
    ink.font = `${l.strong ? 600 : 500} ${l.strong ? 15 : l.faint ? 12 : 13}px Satoshi, system-ui, sans-serif`;
    const w = ink.measureText(l.text).width;
    const left = l.faint ? x - w / 2 : x + 11 + w > width - 8 ? x - 11 - w : x + 11;
    const box: [number, number, number, number] = [left - 4, y - 10, left + w + 4, y + 10];
    const words = l.quiet !== true && !taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]);
    if (!words && l.dot !== true) continue;
    if (words) taken.push(box);
    ink.globalAlpha = share * (l.strong ? 1 : l.faint ? 0.5 : 0.82);
    if (l.dot) {
      ink.strokeStyle = l.home ? "#e3c58a" : "#a9a59d";
      ink.lineWidth = 1.25;
      ink.beginPath();
      ink.arc(x, y, 5, 0, 2 * Math.PI);
      ink.stroke();
      taken.push([x - 6, y - 6, x + 6, y + 6]);
    }
    if (!words) continue;
    // A dark edge keeps the words readable over a bright star or galaxy.
    ink.lineWidth = 3.5;
    ink.lineJoin = "round";
    ink.strokeStyle = "rgba(6, 6, 8, 0.75)";
    ink.strokeText(l.text, left, y + 0.5);
    ink.fillStyle = l.home ? "#e3c58a" : l.strong ? "#edebe6" : "#c9c5bd";
    ink.fillText(l.text, left, y + 0.5);
  }
  ink.globalAlpha = 1;
}
