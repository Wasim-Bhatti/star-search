// Study tier: PLUMBING
//
// The still frame drawn with Canvas 2D when WebGL2 is not available. It draws the same
// marks from the same rules (`markFor`) at the same positions (`placeOnScreen`), once per
// change of zoom, with no glide. It is slower per star than the card, which is fine for a
// fallback that draws only when something changes. Under reduced motion this is also what
// a still map looks like.
import type { Catalogue } from "../data";
import { GLOW_MAG_LIMIT } from "../data";
import type { Layout } from "./camera";
import { isDust, DUST_RADIUS_PX } from "./lod";
import { markFor, placeOnScreen, GLOW_STRENGTH } from "./marks";

const SKY = "#0c0c0b";

const p = { x: 0, y: 0 };

export class StillFrame {
  private readonly ctx: CanvasRenderingContext2D;
  private dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement, private readonly stars: Pick<Catalogue, "rows" | "derived" | "column">) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx === null) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
  }

  resize(width: number, height: number, devicePixelRatio: number): void {
    this.dpr = Math.min(Math.max(devicePixelRatio, 1), 2);
    this.canvas.width = Math.max(1, Math.round(width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(height * this.dpr));
  }

  /** `kept` rows (labelled or chosen) are never dust. */
  draw(layout: Layout, pxPerLy: number, kept: ReadonlySet<number> | null = null, fits: Uint8Array | null = null): void {
    const { ctx, stars } = this;
    const d = stars.derived;
    const mag = stars.column("mag");
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = SKY;
    ctx.fillRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);
    ctx.lineWidth = 1;
    for (let i = 0; i < stars.rows; i++) {
      if (fits !== null && fits[i] === 0) continue;
      placeOnScreen(d, i, layout, pxPerLy, p);
      const away = Math.hypot(p.x - layout.cx, p.y - layout.cy);
      const dust = isDust(away, kept?.has(i) ?? false, d.distClass[i]) && away < DUST_RADIUS_PX;
      const m = markFor(d.distClass[i], d.dotRadiusPx[i], mag[i], dust, false);
      const colour = `rgb(${d.colourRgba[4 * i]},${d.colourRgba[4 * i + 1]},${d.colourRgba[4 * i + 2]})`;
      if (m.glowRadiusPx > 0 && mag[i] <= GLOW_MAG_LIMIT) {
        ctx.globalAlpha = GLOW_STRENGTH * 0.5;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, m.glowRadiusPx * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = m.opacity;
      ctx.beginPath();
      ctx.arc(p.x, p.y, m.radiusPx, 0, Math.PI * 2);
      if (m.kind === "hollow") {
        ctx.strokeStyle = colour;
        ctx.stroke();
      } else {
        ctx.fillStyle = colour;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
