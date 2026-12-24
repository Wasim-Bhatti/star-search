// Study tier: PLUMBING
//
// Keeps the words and lines over the picture in step with the camera: the rings and their
// labels, the dust circle, the scale bar, the ladder, the star labels and the range lines of
// hollow stars. Each function writes only what changed, and positions go through custom
// properties (`--w`, `--t`), the `transform` of the style object and SVG attributes, which the page's style policy
// allows, never through an inline style attribute.
import { MILKY_WAY_RADIUS_LY, milkyWayAt, sceneAt, starsAt } from "../../lib/deep";
import type { Camera, Layout, Placement } from "../../lib/render";
import {
  DUST_RADIUS_PX, dustCircleVisible, ladderFraction, reachLabel, ringsFor, scaleBarFor, formatLy,
} from "../../lib/render";
import { MAX_RINGS, type MapParts } from "./dom";
import { WORDS } from "./words";

/** What the overlay needs to know about stars that carry a label. */
export type LabelSource = {
  name(row: number): string;
  sub(row: number): string;
  isRough(row: number): boolean;
  dirX(row: number): number;
  dirY(row: number): number;
  /** The likely range of a rough star's distance in light years, or false if not known yet. */
  range(row: number, out: { lo: number; hi: number }): boolean;
};

/** From us to the middle of the Milky Way (GRAVITY Collaboration 2022: 8,277 parsecs). */
const GALACTIC_CENTRE_LY = 27_000;
const range = { lo: 0, hi: 0 };
const EACH_ZOOM = "Each zoom: about ten times farther.";
/** Roughly how wide one letter of a ring's small label is, and how tall the line. */
const RING_CHAR_PX = 6.6;
const RING_TEXT_H_PX = 16;
/** An edge ring smaller than this has its label beside it, not above it. */
const SMALL_EDGE_RING_PX = 60;
/** The edge ring's long label ("the edge of the full list") is only written when the ring is this big. */
const LONG_LABEL_RING_PX = 100;
/** ...and the ring must be at least this far inside the outermost circle that the caption sits above. */
const LONG_LABEL_HEADROOM_PX = 40;

function at(el: HTMLElement, x: number, y: number): void {
  el.style.transform = `translate(${x}px, ${y}px)`; // one write; a `translate` set in the stylesheet still adds its own offset
}
/** Is a line of small text `w` wide, centred at `cx` with its top at `y`, under any placed name? */
function covered(p: Placement, cx: number, y: number, w: number): boolean {
  for (let i = 0; i < p.count; i++) {
    if (p.x[i] < cx + w / 2 && p.x[i] + p.w[i] > cx - w / 2 && p.y[i] < y + RING_TEXT_H_PX && p.y[i] + p.h[i] > y) return true;
  }
  return false;
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
function show(el: Element, on: boolean): void {
  el.classList.toggle("is-off", !on);
}

export class Overlay {
  private readonly slotRow = new Int32Array(24).fill(-1);
  private readonly used = new Uint8Array(24);
  private lastReach = "";
  private lastDescribed = "";
  private lastBarPx = NaN;
  private lastFraction = NaN;
  private readonly ringState: { px: number; text: string; shown: boolean; left: boolean; edge: boolean; under: boolean }[] = Array.from(
    { length: MAX_RINGS },
    () => ({ px: NaN, text: "", shown: false, left: false, edge: false, under: false }),
  );
  // What each label slot last had written to it, so an unchanged value is not written again.
  private readonly slotX = new Float64Array(24).fill(NaN);
  private readonly slotY = new Float64Array(24).fill(NaN);
  private readonly slotSide = new Int8Array(24).fill(-1);
  private readonly slotLine = new Float64Array(24 * 4).fill(NaN);
  private dustShown: boolean | null = null;
  private scene = "";
  private homeShown: boolean | null = null;
  private oldestLy = 0;

  constructor(
    private readonly p: MapParts,
    private readonly counts: { sure: number; rough: number; unknown: number },
    private readonly describe: (counts: { sure: number; rough: number; unknown: number }, reach: string) => string,
  ) {}

  setOldestLight(ly: number): void {
    this.oldestLy = ly;
  }

  /** The map's size changed: everything that sits at a fixed place round the Earth moves. */
  setLayout(l: Layout, width: number, height: number): void {
    const p = this.p;
    p.svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const centre = (c: SVGCircleElement) => {
      c.setAttribute("cx", String(l.cx));
      c.setAttribute("cy", String(l.cy));
    };
    for (const c of [p.outerRing, p.oldestLight, p.dustCircle, p.earth, ...p.rings]) centre(c);
    p.outerRing.setAttribute("r", String(l.outerRingPx));
    p.dustCircle.setAttribute("r", String(DUST_RADIUS_PX));
    at(p.caption, l.cx, l.cy - l.radiusPx - 22);
    at(p.earthLabel, l.cx, l.cy + 12);
    this.ringState.forEach((r) => (r.px = NaN));
    this.slotX.fill(NaN);
    this.slotY.fill(NaN);
    this.slotLine.fill(NaN);
  }

  /**
   * Brings the rings, bar, ladder and labels up to date for this frame. Returns true when
   * something that labels must keep clear of has appeared or gone, so the caller measures
   * the page's rectangles again.
   */
  update(cam: Camera, placement: Placement, labels: LabelSource | null): boolean {
    const p = this.p;
    const l = cam.layout;
    const pxPerLy = cam.pxPerLy;
    const reach = cam.reachLy;

    // Rings: at their true radii, labelled in light years at the top of each.
    const rings = ringsFor(pxPerLy, l.radiusPx);
    for (let i = 0; i < MAX_RINGS; i++) {
      const ring = rings[i];
      const c = p.rings[i];
      const label = p.ringLabels[i];
      const st = this.ringState[i];
      if (ring === undefined) {
        if (st.shown) {
          show(c, false);
          show(label, false);
          st.shown = false;
          st.px = NaN;
        }
        continue;
      }
      // A small edge ring has its short label to its left; every other ring's label is at its top.
      const left = ring.edge && ring.px < SMALL_EDGE_RING_PX;
      // The long label is wide; it needs room above its ring that the caption does not use.
      const wide = ring.edge && !left && ring.px >= LONG_LABEL_RING_PX && ring.px <= l.radiusPx - LONG_LABEL_HEADROOM_PX;
      if (st.px !== ring.px) {
        c.setAttribute("r", String(ring.px));
        // The long label is wide, and a ring curves away from the text only on its outside, so it goes above the line.
        if (left) at(label, l.cx - ring.px - 6, l.cy);
        else at(label, l.cx, l.cy - ring.px + (wide ? -22 : 4));
        st.px = ring.px;
      }
      if (st.left !== left) {
        label.classList.toggle("ring-label--left", left);
        st.left = left;
      }
      const long = wide;
      const text = i === 0 || ring.edge ? `${formatLy(ring.ly)} light years${long ? `: ${WORDS.edgeRing}` : ""}` : formatLy(ring.ly);
      if (st.text !== text) {
        setText(label, text);
        st.text = text;
      }
      if (st.edge !== ring.edge) {
        c.classList.toggle("ring--edge", ring.edge);
        st.edge = ring.edge;
      }
      if (!st.shown) {
        show(c, true);
        show(label, true);
        st.shown = true;
      }
      // A name matters more than a ring's distance: the ring stays, its words step aside.
      const under = !left && covered(placement, l.cx, l.cy - ring.px + (wide ? -22 : 4), text.length * RING_CHAR_PX);
      if (st.under !== under) {
        label.classList.toggle("ring-label--under", under);
        st.under = under;
      }
    }

    // The dust circle (or, before it matters, the label for the Earth).
    const dust = dustCircleVisible(pxPerLy);
    const flipped = dust !== this.dustShown;
    if (flipped) {
      show(p.dustCircle, dust);
      show(p.earthLabel, !dust);
      this.dustShown = dust;
    }

    // Far out: what this scale is, our Galaxy's outline, and the ring the oldest light comes from.
    const scene = sceneAt(reach);
    if (scene.title !== this.scene) {
      setText(p.sceneTitle, scene.title);
      setText(p.sceneText, scene.text);
      this.scene = scene.title;
    }
    const home = starsAt(reach) > 0.35; // the ring of stars with no distance belongs to the stars
    const homeFlipped = home !== this.homeShown;
    if (homeFlipped) {
      show(p.outerRing, home);
      show(p.outerNote, home);
      show(p.legend, home); // it explains how stars are drawn
      this.homeShown = home;
    }
    const galaxy = milkyWayAt(reach);
    show(p.milkyWay, galaxy > 0.05);
    show(p.milkyWayLabel, galaxy > 0.3 && MILKY_WAY_RADIUS_LY * pxPerLy > 60);
    if (galaxy > 0.05) {
      const cy = l.cy - GALACTIC_CENTRE_LY * pxPerLy;
      p.milkyWay.setAttribute("cx", String(l.cx));
      p.milkyWay.setAttribute("cy", String(cy));
      p.milkyWay.setAttribute("r", String(MILKY_WAY_RADIUS_LY * pxPerLy));
      p.milkyWay.style.opacity = String(0.7 * galaxy);
      at(p.milkyWayLabel, l.cx, cy + MILKY_WAY_RADIUS_LY * pxPerLy + 4);
    }
    const oldest = this.oldestLy * pxPerLy;
    show(p.oldestLight, oldest > 0 && oldest < l.radiusPx * 1.3);
    if (oldest > 0 && oldest < l.radiusPx * 1.3) p.oldestLight.setAttribute("r", String(oldest));

    // Scale bar at its true length.
    const bar = scaleBarFor(pxPerLy);
    if (bar.px !== this.lastBarPx) {
      p.scaleLine.style.setProperty("--w", `${bar.px}px`);
      setText(p.scaleLabel, bar.label);
      this.lastBarPx = bar.px;
    }

    // Ladder: where this view sits between 1 light year and 100 billion.
    const label = reachLabel(reach);
    if (label !== this.lastReach) {
      setText(p.ladderReadout, `${label} light years out`);
      setText(p.viewLineA, `This view reaches ${label} light years.`);
      setText(p.viewLineB, ` ${EACH_ZOOM}`);
      this.lastReach = label;
    }
    // The sentence for screen readers is rewritten only when the camera has come to rest.
    if (cam.reachLy === cam.targetReachLy && this.lastDescribed !== label) {
      setText(p.description, this.describe(this.counts, label));
      this.lastDescribed = label;
    }
    const fraction = ladderFraction(reach);
    if (fraction !== this.lastFraction) {
      p.ladderDot.style.setProperty("--t", String(fraction));
      this.lastFraction = fraction;
    }

    this.updateLabels(placement, labels, l, pxPerLy);
    return flipped || homeFlipped;
  }

  private updateLabels(pl: Placement, src: LabelSource | null, l: Layout, pxPerLy: number): void {
    const p = this.p;
    const n = p.labels.length;
    this.used.fill(0);
    // Keep the slot a star already has, so a name does not jump between elements.
    for (let j = 0; j < n; j++) {
      const row = this.slotRow[j];
      if (row < 0) continue;
      let found = -1;
      for (let i = 0; i < pl.count; i++) if (pl.rows[i] === row) found = i;
      if (found < 0) {
        show(p.labels[j].root, false);
        show(p.ranges[j], false);
        this.slotRow[j] = -1;
        this.slotX[j] = NaN;
        this.slotLine[4 * j] = NaN;
      } else this.used[found] = 1;
    }
    for (let i = 0; i < pl.count; i++) {
      const row = pl.rows[i];
      let j = -1;
      if (this.used[i] === 1) {
        for (let k = 0; k < n; k++) if (this.slotRow[k] === row) j = k;
      } else {
        for (let k = 0; k < n; k++) if (this.slotRow[k] < 0) { j = k; break; }
        if (j < 0 || src === null) continue;
        this.slotRow[j] = row;
        const parts = p.labels[j];
        setText(parts.name, src.name(row));
        setText(parts.sub, src.sub(row));
        parts.root.style.setProperty("--w", `${pl.w[i]}px`);
        show(parts.root, true);
      }
      const parts = p.labels[j];
      if (this.slotSide[j] !== pl.side[i]) {
        parts.root.classList.toggle("label--left", pl.side[i] === 1);
        this.slotSide[j] = pl.side[i];
      }
      if (this.slotX[j] !== pl.x[i] || this.slotY[j] !== pl.y[i]) {
        at(parts.root, pl.x[i], pl.y[i]);
        this.slotX[j] = pl.x[i];
        this.slotY[j] = pl.y[i];
      }
      // A hollow star's likely range, drawn along its line of sight from the Earth.
      const line = p.ranges[j];
      if (src !== null && src.isRough(row) && src.range(row, range)) {
        const dx = src.dirX(row);
        const dy = src.dirY(row);
        const x1 = l.cx + dx * range.lo * pxPerLy;
        const y1 = l.cy + dy * range.lo * pxPerLy;
        const x2 = l.cx + dx * range.hi * pxPerLy;
        const y2 = l.cy + dy * range.hi * pxPerLy;
        const k = 4 * j;
        if (this.slotLine[k] !== x1 || this.slotLine[k + 1] !== y1 || this.slotLine[k + 2] !== x2 || this.slotLine[k + 3] !== y2) {
          line.setAttribute("x1", String(x1));
          line.setAttribute("y1", String(y1));
          line.setAttribute("x2", String(x2));
          line.setAttribute("y2", String(y2));
          this.slotLine[k] = x1;
          this.slotLine[k + 1] = y1;
          this.slotLine[k + 2] = x2;
          this.slotLine[k + 3] = y2;
          show(line, true);
        }
      } else if (!Number.isNaN(this.slotLine[4 * j])) {
        show(line, false);
        this.slotLine[4 * j] = NaN;
      }
    }
  }
}
