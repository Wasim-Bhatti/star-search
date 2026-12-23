// Study tier: PLUMBING
//
// The WebGL2 drawing: compiles the two shaders, puts the star buffers on the graphics card
// once, and draws every star in a single call. After set-up, drawing a frame is: set a few
// uniforms (the camera is two numbers), one `drawArraysInstanced`. Nothing is allocated and
// no star is visited by JavaScript.
//
// A phone can drop its WebGL context when it sleeps. The `webglcontextlost` and
// `webglcontextrestored` events are handled here: on loss the loop stops, on restore the
// program and buffers are built again from the arrays kept in memory, and a frame is drawn.
import type { StarBuffers } from "./buffers";
import { INFO_KEPT, INFO_OUT } from "./buffers";
import { FRAGMENT_SOURCE, MAX_LABEL_RECTS, VERTEX_SOURCE } from "./shaders";

/** The map's background, `--sky` (#0c0c0b), as 0 to 1. */
const SKY = [12 / 255, 12 / 255, 11 / 255] as const;

export type FrameState = {
  /** CSS pixels. */
  width: number;
  height: number;
  cx: number;
  cy: number;
  pxPerLy: number;
  outerRingPx: number;
  /** 0 for Around us; F6 drives it to 1 for the next arrangement. */
  blend: number;
  /** How strongly the single stars show: 1 near home, 0 far out. */
  fade: number;
  /** How bright a star is where they crowd together, up to 1. */
  crowd: number;
  /** How far every star but the kept ones steps back while a few are compared; 1 is not at all. */
  quiet: number;
  /** Label rectangles for dimming: left, top, right, bottom per label, `labelCount` of them. */
  labelRects: Float32Array;
  labelCount: number;
};

type Locations = {
  [K in "uViewport" | "uCentre" | "uPxPerLy" | "uRingPx" | "uBlend" | "uFade" | "uCrowd" | "uQuiet" | "uLabel" | "uLabelCount" | "uAa"]: WebGLUniformLocation | null;
};

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (shader === null) throw new Error("no shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "";
    gl.deleteShader(shader);
    throw new Error(`shader did not compile: ${log}`);
  }
  return shader;
}

export class StarRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private readonly stars: StarBuffers;
  private readonly info: Uint8Array; // our copy of the flags: the "kept" bit changes
  private readonly target: Float32Array; // the next arrangement's positions (zeros until F6 supplies them)
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private infoBuffer: WebGLBuffer | null = null;
  private targetBuffer: WebGLBuffer | null = null;
  private loc!: Locations;
  private lost = false;
  private readonly kept = new Int32Array(MAX_LABEL_RECTS + 8); // the labelled stars, and room for the chosen one
  private keptCount = 0;
  private dpr = 1;
  private readonly one = new Uint8Array(1);
  private last: FrameState | null = null;
  /** Called after the context is rebuilt, so the owner can draw again. */
  onRestored: (() => void) | null = null;
  /** Called when the context is lost. */
  onLost: (() => void) | null = null;

  /** Throws if WebGL2 or the shaders are not available; the caller then uses the Canvas 2D fallback. */
  constructor(canvas: HTMLCanvasElement, stars: StarBuffers) {
    const gl = canvas.getContext("webgl2", {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance",
    });
    if (gl === null) throw new Error("WebGL2 is not available");
    this.canvas = canvas;
    this.gl = gl;
    this.stars = stars;
    this.info = stars.info.slice();
    this.target = new Float32Array(stars.count * 2);
    canvas.addEventListener("webglcontextlost", this.handleLost);
    canvas.addEventListener("webglcontextrestored", this.handleRestored);
    this.build();
  }

  private readonly handleLost = (e: Event): void => {
    e.preventDefault(); // without this the browser never restores the context
    this.lost = true;
    this.onLost?.();
  };

  private readonly handleRestored = (): void => {
    this.lost = false;
    this.build();
    this.onRestored?.();
  };

  /** The drawing context and the pixels per CSS pixel, for the layers drawn on top of the stars. */
  get context(): WebGL2RenderingContext {
    return this.gl;
  }
  get pixelRatio(): number {
    return this.dpr;
  }

  get isLost(): boolean {
    return this.lost || this.gl.isContextLost();
  }

  /** Compiles the program and puts every buffer on the card. Run at start and after a restore. */
  private build(): void {
    const gl = this.gl;
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE);
    const program = gl.createProgram();
    if (program === null) throw new Error("no program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`shaders did not link: ${gl.getProgramInfoLog(program) ?? ""}`);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.program = program;
    this.loc = {
      uViewport: gl.getUniformLocation(program, "uViewport"),
      uCentre: gl.getUniformLocation(program, "uCentre"),
      uPxPerLy: gl.getUniformLocation(program, "uPxPerLy"),
      uRingPx: gl.getUniformLocation(program, "uRingPx"),
      uBlend: gl.getUniformLocation(program, "uBlend"),
      uFade: gl.getUniformLocation(program, "uFade"),
      uCrowd: gl.getUniformLocation(program, "uCrowd"),
      uQuiet: gl.getUniformLocation(program, "uQuiet"),
      uLabel: gl.getUniformLocation(program, "uLabel"),
      uLabelCount: gl.getUniformLocation(program, "uLabelCount"),
      uAa: gl.getUniformLocation(program, "uAa"),
    };

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.vao = vao;
    const attach = (name: string, data: ArrayBufferView, size: number, type: number, normalised: boolean, integer: boolean, usage: number): WebGLBuffer => {
      const location = gl.getAttribLocation(program, name);
      const buffer = gl.createBuffer();
      if (buffer === null || location < 0) throw new Error(`no attribute ${name}`);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(location);
      if (integer) gl.vertexAttribIPointer(location, size, type, 0, 0);
      else gl.vertexAttribPointer(location, size, type, normalised, 0, 0);
      gl.vertexAttribDivisor(location, 1); // one value per star, not per corner
      return buffer;
    };
    attach("aPos", this.stars.pos, 2, gl.FLOAT, false, false, gl.STATIC_DRAW);
    this.targetBuffer = attach("aTarget", this.target, 2, gl.FLOAT, false, false, gl.STATIC_DRAW);
    attach("aColour", this.stars.colour, 4, gl.UNSIGNED_BYTE, true, false, gl.STATIC_DRAW);
    attach("aSize", this.stars.size, 1, gl.FLOAT, false, false, gl.STATIC_DRAW);
    this.infoBuffer = attach("aInfo", this.info, 1, gl.UNSIGNED_BYTE, false, true, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // stars add light: where they overlap it is brighter
  }

  /** Sets the canvas's drawing size for a map of `width` x `height` CSS pixels. */
  resize(width: number, height: number, devicePixelRatio: number): void {
    this.dpr = Math.min(Math.max(devicePixelRatio, 1), 2);
    const w = Math.max(1, Math.round(width * this.dpr));
    const h = Math.max(1, Math.round(height * this.dpr));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  /**
   * Tells the card which stars are labelled or chosen, so the level-of-detail rule leaves
   * them alone. Changes only the bytes that changed.
   */
  setKept(rows: Int32Array, count: number): void {
    const gl = this.gl;
    const live = !this.isLost;
    if (live) gl.bindBuffer(gl.ARRAY_BUFFER, this.infoBuffer);
    const next = Math.min(count, this.kept.length);
    // Switch off only the stars that lost their label, then switch on the new ones: a star that keeps its label costs nothing.
    for (let i = 0; i < this.keptCount; i++) {
      let stays = false;
      for (let j = 0; j < next; j++) if (rows[j] === this.kept[i]) stays = true;
      if (!stays) this.writeKept(this.kept[i], false, live);
    }
    this.keptCount = next;
    for (let i = 0; i < next; i++) {
      this.kept[i] = rows[i];
      this.writeKept(rows[i], true, live);
    }
  }

  private writeKept(row: number, on: boolean, live: boolean): void {
    const v = on ? this.info[row] | INFO_KEPT : this.info[row] & ~INFO_KEPT;
    if (v === this.info[row]) return;
    this.info[row] = v;
    if (!live) return;
    this.one[0] = v;
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, row, this.one);
  }

  /** The answer to a filter, one byte a star (1 fits), or null for none: the others are drawn very faint. */
  setFits(fits: Uint8Array | null): void {
    for (let i = 0; i < this.info.length; i++) this.info[i] = fits !== null && fits[i] === 0 ? this.info[i] | INFO_OUT : this.info[i] & ~INFO_OUT;
    if (this.isLost) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.infoBuffer);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.info);
  }

  /**
   * F6's hook: positions for the next arrangement, two numbers per star, in CSS pixels from
   * the centre. Drive `blend` from 0 to 1 to glide there.
   */
  setTargetPositions(positions: Float32Array): void {
    if (positions.length !== this.target.length) throw new Error("one position per star is needed");
    this.target.set(positions);
    if (this.isLost) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.targetBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.target);
  }

  /** Draws every star in one call. Does nothing while the context is lost. */
  draw(s: FrameState): void {
    this.last = s;
    if (this.isLost) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(SKY[0], SKY[1], SKY[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform2f(this.loc.uViewport, s.width, s.height);
    gl.uniform2f(this.loc.uCentre, s.cx, s.cy);
    gl.uniform1f(this.loc.uPxPerLy, s.pxPerLy);
    gl.uniform1f(this.loc.uRingPx, s.outerRingPx);
    gl.uniform1f(this.loc.uBlend, s.blend);
    gl.uniform1f(this.loc.uFade, s.fade);
    gl.uniform1f(this.loc.uCrowd, s.crowd);
    gl.uniform1f(this.loc.uQuiet, s.quiet);
    gl.uniform1f(this.loc.uAa, 1 / this.dpr);
    gl.uniform1i(this.loc.uLabelCount, s.labelCount);
    if (s.labelCount > 0) gl.uniform4fv(this.loc.uLabel, s.labelRects, 0, Math.min(s.labelCount, MAX_LABEL_RECTS) * 4);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.stars.count);
  }

  /** Draws the last frame again (after a restore, or a resize). */
  redraw(): void {
    if (this.last !== null) this.draw(this.last);
  }

  dispose(): void {
    this.canvas.removeEventListener("webglcontextlost", this.handleLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleRestored);
  }
}
