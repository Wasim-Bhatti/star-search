// Study tier: SUPPORTING
//
// Plays a `Voice`: a low chord that never repeats exactly, with bells over it. Loaded and started only
// when somebody turns the sound on, because browsers and people both want to be asked first.
//
// Approach and trade-offs:
//   Everything is made on the spot by the browser's own audio machinery, so there is no file to
//   fetch and no recording to credit. Four plain tones, each drifting a little against the others,
//   sound alive where one steady tone sounds like a fridge. The echo is four seconds of noise that
//   fades: the cheapest hall there is. Changes glide over seconds, as the flight does.
import type { Voice } from "./voice";

const PARTS = [[1, 0.5], [1.5, 0.28], [2, 0.2], [3, 0.07]] as const;
const LOUD = 0.16;

export class Sound {
  private readonly ctx = new AudioContext();
  private readonly out = this.ctx.createGain();
  private readonly soft = this.ctx.createBiquadFilter();
  private readonly wet = this.ctx.createGain();
  private readonly tones: { osc: OscillatorNode; times: number }[] = [];
  private voice: Voice | null = null;
  private timer = 0;

  constructor() {
    const { ctx } = this;
    this.out.gain.value = 0;
    const guard = ctx.createDynamicsCompressor(); // no sum of tones may ever startle somebody with headphones on
    this.out.connect(guard).connect(ctx.destination);
    this.soft.type = "lowpass";
    this.soft.frequency.value = 400;
    this.soft.connect(this.out);
    const hall = ctx.createConvolver();
    const noise = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = noise.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
    }
    hall.buffer = noise;
    this.wet.connect(hall).connect(this.out);
    PARTS.forEach(([times, level], i) => {
      const [osc, gain, drift, depth] = [ctx.createOscillator(), ctx.createGain(), ctx.createOscillator(), ctx.createGain()];
      osc.type = i === 0 ? "triangle" : "sine";
      gain.gain.value = level;
      drift.frequency.value = 0.05 + 0.023 * i;
      depth.gain.value = 4; // hundredths of a semitone
      drift.connect(depth).connect(osc.detune);
      osc.connect(gain);
      gain.connect(this.soft);
      gain.connect(this.wet);
      osc.start();
      drift.start();
      this.tones.push({ osc, times });
    });
  }

  play(voice: Voice): void {
    const now = this.ctx.currentTime;
    const first = this.voice === null;
    this.voice = voice;
    for (const { osc, times } of this.tones) osc.frequency.setTargetAtTime(voice.root * times, now, first ? 0.01 : 1.2);
    this.soft.frequency.setTargetAtTime(220 * 2 ** (3.2 * voice.bright), now, 1.5);
    this.wet.gain.setTargetAtTime(voice.echo * 0.35, now, 1.5);
    if (first) {
      void this.ctx.resume();
      this.out.gain.setTargetAtTime(LOUD, now, 1.5);
      this.next();
    }
  }
  /** Bells come at random, as often on average as the voice asks: that is how neighbours are spread in space. */
  private next(): void {
    const wait = -Math.log(1 - Math.random()) / Math.max(0.02, this.voice!.bells);
    this.timer = window.setTimeout(() => {
      if (!document.hidden) this.bell();
      this.next();
    }, Math.min(30, Math.max(0.08, wait)) * 1000);
  }
  private bell(): void {
    const { ctx, voice } = this;
    const [osc, gain, side] = [ctx.createOscillator(), ctx.createGain(), ctx.createStereoPanner()];
    osc.frequency.value = voice!.root * 8 * [1, 1.125, 1.25, 1.5, 1.6667, 2][Math.floor(Math.random() * 6)];
    side.pan.value = Math.random() * 1.6 - 0.8;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05 + 0.05 * Math.random(), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    osc.connect(gain).connect(side);
    side.connect(this.wet);
    side.connect(this.out);
    osc.start(now);
    osc.stop(now + 2.3);
  }
  stop(): void {
    clearTimeout(this.timer);
    this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    setTimeout(() => void this.ctx.close(), 1200);
  }
}
