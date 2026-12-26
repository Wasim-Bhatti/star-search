// Study tier: SUPPORTING
//
// Draws costly things well by being patient: rough while you move, and sharper with every picture
// once you hold still, as a camera on a stand gathers light.
//
// Approach and trade-offs:
//   Walking a line of sight through a galaxy takes hundreds of sums for each pixel. Doing that well
//   sixty times a second is out of reach for a phone. But an eye cannot see fine detail in a moving
//   picture, and a still one leaves time. So a moving view gets fewer pixels, and a still one gets
//   all of them, `ENOUGH` times over, each time with the samples in slightly different places.
//   Their mean is smooth and sharp. When it is done nothing more is worked out.
import { bind, freeTarget, makeTarget, Program, SCREEN_VERTEX, type GL, type Target } from "./kit";

const LAY = `
in vec2 vUv; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uSoft, uPart;
void main() {
  vec4 c = texture(uFrom, vUv);
  if (uSoft > 0.5) {
    c *= 4.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) if (x != 0 || y != 0) c += texture(uFrom, vUv + vec2(x, y) * uStep) * (x == 0 || y == 0 ? 2.0 : 1.0);
    c /= 16.0;
  }
  o = c * uPart;
}`;
export const ENOUGH = 14;
/** On a machine that needs longer than this for a picture (milliseconds), a still view gets only a few samples. */
const LONG = 150;
const FEW = 3;

export class Patient {
  private readonly gl: GL;
  private readonly lay: Program;
  private store: Target | null = null;
  private key = "";
  private taken = 0;
  private enough = ENOUGH;
  private last = 0;

  constructor(gl: GL) {
    this.gl = gl;
    this.lay = new Program(gl, SCREEN_VERTEX, LAY);
  }

  /** True while a still view can get better yet. Nothing is owed for a view that is no longer drawn. */
  get busy(): boolean {
    return this.taken > 0 && this.taken < this.enough;
  }
  rest(): void {
    this.taken = 0;
    this.key = "";
  }

  /** `key` names the view: when it changes we start again. `paint` adds one sample; its number moves the samples about.
   *  What it paints is light, with how much of what lies behind it hides in the fourth number. */
  draw(into: Target, key: string, rough: number, fine: number, paint: (sample: number, width: number, height: number) => void): void {
    const { gl } = this;
    const still = key === this.key;
    this.key = key;
    const share = still ? fine : rough;
    const [w, h] = [Math.max(2, Math.round(into.width * share)), Math.max(2, Math.round(into.height * share))];
    if (this.store?.width !== w || this.store.height !== h) {
      freeTarget(gl, this.store);
      this.store = makeTarget(gl, w, h, true);
      this.taken = 0;
    }
    if (!still) this.taken = 0;
    if (this.taken < this.enough) {
      const now = performance.now();
      if (this.taken > 1) this.enough = now - this.last > LONG ? FEW : ENOUGH;
      this.last = now;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.store.frame);
      gl.viewport(0, 0, w, h);
      if (this.taken === 0) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      paint(this.taken, w, h);
      this.taken++;
      gl.bindFramebuffer(gl.FRAMEBUFFER, into.frame);
      gl.viewport(0, 0, into.width, into.height);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.lay.use({ uFrom: bind(gl, 0, this.store.texture), uStep: [1 / w, 1 / h], uSoft: this.taken < 3 || share < 0.99 ? 1 : 0, uPart: 1 / this.taken });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
}
