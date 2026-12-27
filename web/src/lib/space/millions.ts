// Study tier: SUPPORTING
//
// A trial, reached only from the measuring page: how many millions of stars can this computer's graphics card draw in one
// picture? It makes up to 48 million stars on the card itself and draws them in three ways, and gives back lines of text.
// Nothing of it is part of the ordinary page. It is here to decide, with numbers, how our stars should be drawn next.
//
// Approach and trade-offs:
//   A card is built to draw triangles, and an ordinary point takes that whole road: placed, cut to the screen, blended. The
//   newer way (WebGPU's compute shaders) lets a small program read each star and add its light straight to a list with one
//   entry for each pixel. Several may add to one pixel at once, so the adding has to be "atomic": one after the other, none
//   lost. That works only with whole numbers here, so light is counted in 4,096ths, and what is over is rounded up or down by
//   chance, the same for a star in every picture, so that many faint stars together keep their light and none twinkles.
//   One pixel for each star jumps from pixel to pixel as one turns. Shared out over four it glides. So both are timed.
//   The stars are made up: a spiral of many small clouds of stars, in 8 bytes a star as in our
//   own files. Loading 48 million real ones would be 400 MB. What the card has to do is the same.
//   A card works later than the page, so a clock round one call says nothing. We hand over some pictures at once and wait
//   until the card reports that all are done. A lone picture can be slower than that, since the card's stages then overlap less.
const IN_CUBE = 16_384;
const IN_GROUP = 256;
/** 128 MiB, the largest list that every browser with WebGPU must allow a shader to read. */
const IN_LIST = 2 ** 24;
export const TRIED = [1, 4, 16, 48].map((n) => n * 2 ** 20);
/** A way that takes longer than this is not asked to draw more. */
const ENOUGH_MS = 120;
// The numbers behind GPUBufferUsage and GPUTextureUsage, which the types of our compiler do not know as values.
const [COPY_SRC, COPY_DST, UNIFORM, STORAGE] = [4, 8, 64, 128];
const PICTURE = { copySrc: 1, read: 4, drawn: 16 };
const WAYS = ["points", "one", "four"] as const;
type Way = (typeof WAYS)[number];

const SHARED = /* wgsl */ `
struct View { right: vec4f, up: vec4f, ahead: vec4f, eye: vec4f, screen: vec4f }
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> stars: array<vec2u>;
@group(0) @binding(2) var<storage, read> cubes: array<vec4f>;
struct Seen { at: vec3f, light: vec3f }
// Its place in pixels from the left lower corner with its distance ahead, and its light.
fn seen(star: vec2u, cube: vec4f) -> Seen {
  let inside = vec3f(vec3u(star.x & 0xffffu, star.x >> 16u, star.y & 0xffffu)) / 65535.0 - 0.5;
  let to = cube.xyz + inside * cube.w - view.eye.xyz;
  let ahead = dot(to, view.ahead.xyz);
  let at = vec2f(dot(to, view.right.xyz), dot(to, view.up.xyz)) * view.screen.z / max(ahead, 1e-6) + view.screen.xy * 0.5;
  let warmth = f32(star.y >> 24u) / 510.0 + select(0.5, 0.0, cube.w < 1.6); // old and orange in the bulge, blue in the arms
  let colour = mix(vec3f(1.0, 0.62, 0.34), vec3f(0.62, 0.76, 1.0), warmth);
  let power = exp2(f32((star.y >> 16u) & 0xffu) / 255.0 * 9.0) * view.screen.w;
  return Seen(vec3f(at, ahead), colour * min(power / max(dot(to, to), 1e-6), 8.0));
}`;

const MAKING = /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> made: array<vec2u>;
@group(0) @binding(1) var<uniform> first: vec4u;
fn next(s: ptr<function, u32>) -> f32 { // PCG, a small and good source of chance
  *s = *s * 747796405u + 2891336453u;
  let w = ((*s >> ((*s >> 28u) + 4u)) ^ *s) * 277803737u;
  return f32((w >> 22u) ^ w) / 4294967296.0;
}
@compute @workgroup_size(${IN_GROUP}) fn make(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * ${IN_CUBE}u + id.x;
  var s = i + first.x + 1u;
  _ = next(&s);
  var p = vec3f(0.0);
  for (var k = 0; k < 3; k++) { p += vec3f(next(&s), next(&s), next(&s)) / 3.0; } // three throws together make a bell
  let q = vec3u(clamp(p, vec3f(0.0), vec3f(1.0)) * 65535.0);
  let bright = pow(next(&s), 6.0); // few bright ones, very many faint ones
  made[i] = vec2u(q.x | (q.y << 16u), q.z | (u32(bright * 255.0) << 16u) | (u32(next(&s) * 255.0) << 24u));
}`;

const ADDING = /* wgsl */ `${SHARED}
@group(0) @binding(3) var<storage, read> list: array<u32>;
@group(0) @binding(4) var<storage, read_write> light: array<atomic<u32>>;
fn add(x: i32, y: i32, c: vec3f, chance: f32) {
  if (x < 0 || y < 0 || x >= i32(view.screen.x) || y >= i32(view.screen.y)) { return; }
  let n = vec3u(c * 4096.0 + chance);
  let k = 3u * (u32(y) * u32(view.screen.x) + u32(x));
  if (n.x > 0u) { atomicAdd(&light[k], n.x); }
  if (n.y > 0u) { atomicAdd(&light[k + 1u], n.y); }
  if (n.z > 0u) { atomicAdd(&light[k + 2u], n.z); }
}
fn chance(i: u32) -> f32 { return f32((i * 2654435769u) >> 8u) / 16777216.0; }
@compute @workgroup_size(${IN_GROUP}) fn one(@builtin(global_invocation_id) id: vec3u) {
  let cube = list[id.y];
  let i = cube * ${IN_CUBE}u + id.x;
  let s = seen(stars[i], cubes[cube]);
  if (s.at.z <= 0.0) { return; }
  add(i32(floor(s.at.x)), i32(floor(s.at.y)), s.light, chance(i));
}
@compute @workgroup_size(${IN_GROUP}) fn four(@builtin(global_invocation_id) id: vec3u) {
  let cube = list[id.y];
  let i = cube * ${IN_CUBE}u + id.x;
  let s = seen(stars[i], cubes[cube]);
  if (s.at.z <= 0.0) { return; }
  let at = s.at.xy - 0.5;
  if (any(at < vec2f(-1.0)) || any(at >= view.screen.xy)) { return; }
  let low = floor(at);
  let f = at - low;
  let c = chance(i);
  let x = i32(low.x);
  let y = i32(low.y);
  add(x, y, s.light * (1.0 - f.x) * (1.0 - f.y), c);
  add(x + 1, y, s.light * f.x * (1.0 - f.y), fract(c + 0.25));
  add(x, y + 1, s.light * (1.0 - f.x) * f.y, fract(c + 0.5));
  add(x + 1, y + 1, s.light * f.x * f.y, fract(c + 0.75));
}`;

const POINTS = /* wgsl */ `${SHARED}
struct Out { @builtin(position) at: vec4f, @location(0) @interpolate(flat) light: vec3f }
@vertex fn place(@builtin(vertex_index) i: u32, @builtin(instance_index) cube: u32) -> Out {
  let s = seen(stars[i], cubes[cube]);
  let gone = s.at.z <= 0.0;
  return Out(vec4f(select(s.at.xy / view.screen.xy * 2.0 - 1.0, vec2f(9.0), gone), 0.5, 1.0), s.light);
}
@fragment fn shine(in: Out) -> @location(0) vec4f { return vec4f(in.light, 1.0); }`;

const SHOWING = /* wgsl */ `
@group(0) @binding(0) var<uniform> screen: vec4f;
@group(0) @binding(1) var<storage, read> light: array<u32>;
@group(0) @binding(2) var sum: texture_2d<f32>;
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
fn film(x: vec3f) -> vec4f { return vec4f(pow(1.0 - exp(-x), vec3f(1.0 / 2.2)), 1.0); }
@fragment fn added(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let k = 3u * (u32(screen.y - at.y) * u32(screen.x) + u32(at.x));
  return film(vec3f(f32(light[k]), f32(light[k + 1u]), f32(light[k + 2u])) / 4096.0);
}
@fragment fn blended(@builtin(position) at: vec4f) -> @location(0) vec4f { return film(textureLoad(sum, vec2u(at.xy), 0).rgb); }`;

/** Middles and widths of the made-up clouds of stars, a bulge and two arms, in thousands of light years: x, y, z and width for each. The same for each number. */
export function cubesOf(count: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(count * 4);
  let s = 20_261_227;
  const next = (): number => (s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0) / 2 ** 32;
  for (let i = 0; i < count; i++) {
    const bulge = next() < 0.2, far = -Math.log(1 - next() * 0.98) * (bulge ? 1 : 8);
    const turn = bulge ? next() * 2 * Math.PI : Math.PI * Math.floor(next() * 2) + 2.6 * Math.log(1 + far / 2) + (next() + next() - 1) * 1.1; // two arms
    out.set([Math.cos(turn) * far, (next() - 0.5) * (bulge ? 1.6 : 0.5), Math.sin(turn) * far, bulge ? 1.5 : 3 + far * 0.2], i * 4);
  }
  return out;
}

type Eye = { readonly at: readonly [number, number, number]; readonly down: number };
/** From outside every star is in the picture and thousands share a pixel; from inside most lie behind, and the rest are spread. */
export const EYES: Readonly<Record<string, Eye>> = { "all in view": { at: [0, 26, -34], down: 0.65 }, "from inside": { at: [0, 0.2, 4], down: 0 } };

/** The camera for one picture as the shaders want it: right, up, ahead, eye, and the screen. */
export function viewOf({ at, down }: Eye, turn: number, width: number, height: number, stars: number): Float32Array<ArrayBuffer> {
  const [c, s, cd, sd] = [Math.cos(turn), Math.sin(turn), Math.cos(down), Math.sin(down)];
  const eye = [at[0] * c + at[2] * s, at[1], at[2] * c - at[0] * s];
  // The more stars, the fainter each: the picture is as bright with 48 million as with one.
  return new Float32Array([c, 0, -s, 0, s * sd, cd, c * sd, 0, s * cd, -sd, c * cd, 0, ...eye, 0, width, height, height * 0.9, (0.5 * TRIED[0]) / stars]);
}
/** Numbers of the cubes that reach into the picture. Cost: O(cubes), some thousands. */
export function inView(cubes: Float32Array, v: Float32Array): Uint32Array<ArrayBuffer> {
  const [w, h, focal] = [v[16], v[17], v[18]], edge = [Math.hypot(w / 2, focal), Math.hypot(h / 2, focal)];
  const found: number[] = [];
  for (let i = 0; i < cubes.length / 4; i++) {
    const to = [0, 1, 2].map((k) => cubes[i * 4 + k] - v[12 + k]), reach = cubes[i * 4 + 3] * 0.87; // half the diagonal
    const along = (row: number): number => to[0] * v[row] + to[1] * v[row + 1] + to[2] * v[row + 2];
    const ahead = along(8);
    if (ahead > -reach && (Math.abs(along(0)) * focal - ahead * (w / 2)) / edge[0] < reach && (Math.abs(along(4)) * focal - ahead * (h / 2)) / edge[1] < reach) found.push(i);
  }
  return new Uint32Array(found);
}

/** The card with its shaders and as many stars as were last made. */
export class Millions {
  readonly device: GPUDevice;
  /** One entry for red, green and blue of each pixel. */
  readonly light: GPUBuffer;
  readonly sum: GPUTexture;
  private readonly size: readonly [number, number];
  private readonly view: GPUBuffer;
  private readonly screen: GPUBuffer;
  private readonly make: GPUComputePipeline;
  private readonly add: Readonly<Record<"one" | "four", GPUComputePipeline>>;
  private readonly points: GPURenderPipeline;
  private readonly show: Readonly<Record<"added" | "blended", GPURenderPipeline>>;
  private lists: { readonly count: number; readonly stars: GPUBuffer; readonly places: Float32Array; readonly cubes: GPUBuffer; readonly seen: GPUBuffer }[] = [];
  stars = 0;

  constructor(device: GPUDevice, format: GPUTextureFormat, width: number, height: number) {
    this.device = device;
    this.size = [width, height];
    const module = (code: string): GPUShaderModule => device.createShaderModule({ code });
    const [adding, points, showing] = [ADDING, POINTS, SHOWING].map(module);
    this.view = device.createBuffer({ size: 80, usage: UNIFORM | COPY_DST });
    this.screen = device.createBuffer({ size: 16, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(this.screen, 0, new Float32Array([width, height, 0, 0]));
    this.light = device.createBuffer({ size: width * height * 12, usage: STORAGE | COPY_DST | COPY_SRC });
    this.sum = device.createTexture({ size: [width, height], format: "rgba16float", usage: PICTURE.drawn | PICTURE.read | PICTURE.copySrc });
    this.make = device.createComputePipeline({ layout: "auto", compute: { module: module(MAKING) } });
    const compute = (entryPoint: string): GPUComputePipeline => device.createComputePipeline({ layout: "auto", compute: { module: adding, entryPoint } });
    this.add = { one: compute("one"), four: compute("four") };
    const plus: GPUBlendComponent = { srcFactor: "one", dstFactor: "one" };
    this.points = device.createRenderPipeline({ layout: "auto", vertex: { module: points }, primitive: { topology: "point-list" }, fragment: { module: points, targets: [{ format: "rgba16float", blend: { color: plus, alpha: plus } }] } });
    const whole = (entryPoint: string): GPURenderPipeline => device.createRenderPipeline({ layout: "auto", vertex: { module: showing }, fragment: { module: showing, entryPoint, targets: [{ format }] } });
    this.show = { added: whole("added"), blended: whole("blended") };
  }

  /** Throws the last stars away and makes this many. False when the card has no room for them. */
  async fill(stars: number): Promise<boolean> {
    this.clear();
    const { device } = this;
    device.pushErrorScope("out-of-memory");
    const all = cubesOf(stars / IN_CUBE), most = IN_LIST / IN_CUBE;
    for (let from = 0; from < all.length / 4; from += most) {
      const places = all.slice(from * 4, (from + most) * 4), count = places.length / 4;
      const storage = STORAGE | COPY_DST;
      const list = {
        count, places,
        stars: device.createBuffer({ size: count * IN_CUBE * 8, usage: STORAGE }),
        cubes: device.createBuffer({ size: places.byteLength, usage: storage }),
        seen: device.createBuffer({ size: count * 4, usage: storage }),
      };
      this.lists.push(list);
      device.queue.writeBuffer(list.cubes, 0, places);
      const first = device.createBuffer({ size: 16, usage: UNIFORM | COPY_DST });
      device.queue.writeBuffer(first, 0, new Uint32Array([from * IN_CUBE, 0, 0, 0]));
      const work = device.createCommandEncoder(), pass = work.beginComputePass();
      pass.setPipeline(this.make);
      pass.setBindGroup(0, this.bind(this.make, [list.stars, first]));
      pass.dispatchWorkgroups(IN_CUBE / IN_GROUP, count);
      pass.end();
      device.queue.submit([work.finish()]);
    }
    await device.queue.onSubmittedWorkDone();
    this.stars = stars;
    return (await device.popErrorScope()) === null;
  }
  private bind(to: GPUComputePipeline | GPURenderPipeline, buffers: readonly GPUBuffer[]): GPUBindGroup {
    return this.device.createBindGroup({ layout: to.getBindGroupLayout(0), entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })) });
  }

  /** Hands one picture to the card. Gives how many stars were in reach of it. */
  draw(way: Way, eye: Eye, turn: number, into: GPUTextureView): number {
    const { device, size: [w, h] } = this, { queue } = device;
    const v = viewOf(eye, turn, w, h, this.stars);
    queue.writeBuffer(this.view, 0, v);
    const work = device.createCommandEncoder();
    let near = 0;
    const lists = this.lists.map((l) => ({ ...l, found: inView(l.places, v) }));
    for (const l of lists) near += l.found.length * IN_CUBE;
    if (way === "points") {
      const pass = work.beginRenderPass({ colorAttachments: [{ view: this.sum.createView(), loadOp: "clear", storeOp: "store" }] });
      pass.setPipeline(this.points);
      for (const l of lists) {
        pass.setBindGroup(0, this.bind(this.points, [this.view, l.stars, l.cubes]));
        for (const cube of l.found) pass.draw(IN_CUBE, 1, cube * IN_CUBE, cube);
      }
      pass.end();
    } else {
      work.clearBuffer(this.light);
      const pass = work.beginComputePass();
      pass.setPipeline(this.add[way]);
      for (const l of lists) {
        if (l.found.length === 0) continue;
        queue.writeBuffer(l.seen, 0, l.found);
        pass.setBindGroup(0, this.bind(this.add[way], [this.view, l.stars, l.cubes, l.seen, this.light]));
        pass.dispatchWorkgroups(IN_CUBE / IN_GROUP, l.found.length);
      }
      pass.end();
    }
    const last = work.beginRenderPass({ colorAttachments: [{ view: into, loadOp: "clear", storeOp: "store" }] });
    const show = way === "points" ? this.show.blended : this.show.added;
    last.setPipeline(show);
    const layout = show.getBindGroupLayout(0);
    last.setBindGroup(0, device.createBindGroup({ layout, entries: way === "points" ? [{ binding: 2, resource: this.sum.createView() }] : [{ binding: 0, resource: { buffer: this.screen } }, { binding: 1, resource: { buffer: this.light } }] }));
    last.draw(3);
    last.end();
    queue.submit([work.finish()]);
    return near;
  }
  clear(): void {
    for (const l of this.lists) for (const b of [l.stars, l.cubes, l.seen]) b.destroy();
    this.lists = [];
  }
}

/** Draws them all, on a canvas of its own over the page, and says what it took. `frames` waits through some pictures of the browser and gives the times between them. */
export async function tryMillions(over: HTMLCanvasElement, say: (text: string) => void, frames: (ms: number, each: (i: number) => void) => Promise<number[]>, spread: (list: readonly number[]) => string): Promise<string[]> {
  const head = ["", "How many stars the card could draw (made-up stars, by WebGPU)"];
  const adapter = "gpu" in navigator ? await navigator.gpu.requestAdapter({ powerPreference: "high-performance" }) : null;
  if (adapter === null) return [...head, "  This browser has no WebGPU here."];
  // A sheet over 11 million pixels needs a longer list than every card must allow.
  const long = Math.min(adapter.limits.maxStorageBufferBindingSize, Math.max(2 ** 27, over.width * over.height * 12));
  const device = await adapter.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: long } });
  const canvas = Object.assign(document.createElement("canvas"), { width: over.width, height: over.height });
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%";
  const context = canvas.getContext("webgpu") as unknown as GPUCanvasContext | null;
  const format = navigator.gpu.getPreferredCanvasFormat();
  if (context === null) return [...head, "  This browser gives WebGPU no canvas."];
  context.configure({ device, format, alphaMode: "opaque" });
  let fault = "";
  device.onuncapturederror = (e) => (fault ||= e.error.message.slice(0, 200));
  void device.lost.then((e) => (fault ||= e.message.slice(0, 200)));
  over.after(canvas);
  const lines = [...head, `  Card: ${[adapter.info.vendor, adapter.info.architecture, adapter.info.description].filter((x) => x !== "").join(", ") || "not told"}; ${canvas.width} x ${canvas.height} pixels`,
    "  Milliseconds of the card for a picture: as ordinary points / added up, one pixel each / added up, four pixels each. Then the time between pictures with four."];
  try {
    const sky = new Millions(device, format, canvas.width, canvas.height);
    const slow = new Set<string>(), all = WAYS.length * Object.keys(EYES).length;
    for (const n of TRIED) {
      if (slow.size === all || fault !== "") break;
      say(`Last: ${Math.round(n / 1e6)} million made-up stars.`);
      if (!(await sky.fill(n))) {
        lines.push(`  ${Math.round(n / 1e6)} million: the card has no room for them.`);
        break;
      }
      for (const [name, eye] of Object.entries(EYES)) {
        if (WAYS.every((way) => slow.has(name + way))) continue;
        let near = 0;
        const cost = async (way: Way, pictures: number): Promise<number> => {
          const from = performance.now();
          for (let i = 0; i < pictures; i++) near = sky.draw(way, eye, i * 0.01, context.getCurrentTexture().createView());
          await device.queue.onSubmittedWorkDone();
          return (performance.now() - from) / pictures;
        };
        const costs: string[] = [];
        for (const way of WAYS) {
          if (slow.has(name + way)) {
            costs.push("not tried");
            continue;
          }
          const first = await cost(way, 2); // also makes ready what is made ready only at its first use
          const ms = first > ENOUGH_MS ? first : await cost(way, first > 20 ? 5 : 30);
          if (ms > ENOUGH_MS) slow.add(name + way);
          costs.push(ms.toFixed(1));
        }
        const gaps = slow.has(name + "four") ? null : await frames(1000, (i) => void sky.draw("four", eye, i * 0.004, context.getCurrentTexture().createView()));
        lines.push(`  ${Math.round(n / 1e6)} million, ${name} (${(near / 1e6).toFixed(1)} million in reach): ${costs.join(" / ")}${gaps === null ? "" : `; between pictures ${spread(gaps)}`}`);
      }
    }
  } catch (e) {
    // why every fault: this comes last in a measurement of minutes, whose other lines must not be lost with it. The text says what happened.
    fault ||= String(e).slice(0, 200);
  } finally {
    canvas.remove();
    device.destroy();
  }
  if (fault !== "") lines.push(`  It stopped: ${fault}`);
  return lines;
}
