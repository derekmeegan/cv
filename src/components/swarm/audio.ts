/* ==========================================================================
   The swarm's music: one original dubstep track, 58 bars at 140 beats a
   minute, made from oscillators and noise as it plays. No samples.

   compose() schedules every note up front on the audio clock, so the same
   code renders in an OfflineAudioContext. pulseAt() tells the show what
   the music is doing at any beat, from the same pattern tables.
   ========================================================================== */

export const BPM = 140;
const BEAT = 60 / BPM; // seconds
const F1 = 43.65; // the sub's root: the key is F minor

export type Section = "prompt" | "build" | "drop" | "lull" | "drop2" | "crash";
type Drop = "drop" | "drop2";
type Out = AudioNode; // where a node sends its sound

/** The score, in order. Bars are 4 beats. Total 58 bars. */
export const SCORE: readonly { name: Section; bars: number }[] = [
  { name: "prompt", bars: 8 },
  { name: "build", bars: 8 },
  { name: "drop", bars: 16 },
  { name: "lull", bars: 8 },
  { name: "drop2", bars: 16 },
  { name: "crash", bars: 2 },
];
export const TOTAL_BEATS: number = SCORE.reduce((n, s) => n + s.bars, 0) * 4;

export interface Pulse {
  beat: number;
  bar: number;
  section: Section;
  sectionBar: number;
  into: number;
  kick: number;
  snare: number;
  wob: number;
  rate: number;
  heat: number;
  hole: boolean;
  over: boolean;
}

/* ==== The patterns: compose() plays them and pulseAt() reports them ==== */

/** Wobble cycles per beat, bar by bar, for each drop. */
export const WOBBLE_RATES: Record<Drop, readonly number[]> = {
  drop: [1, 2, 1, 0.5, 2, 2, 3, 1, 1, 2, 4, 0.5, 2, 3, 4, 2],
  drop2: [2, 4, 3, 2, 4, 3, 6, 4, 2, 6, 4, 3, 8, 4, 6, 8],
};

// The drops' drums, a sixteenth to a letter: k is a kick, s is a snare.
// Eight bars, played twice. Every fourth bar stops dead after two beats.
const DRUMS: Record<Drop, readonly string[]> = {
  drop: [
    "k.......s.......",
    "k.....k.s.......",
    "k.......s.....k.",
    "k...s.k.........",
    "k.......s.k.....",
    "k.....k.s......s",
    "k.....k.s.....ss",
    "k.k.s.ss........",
  ],
  drop2: [
    "k.....k.s.......",
    "k.....k.s.....ks",
    "k..k..k.s.....k.",
    "k...s.k.........",
    "k.....k.s.k.....",
    "k..k..k.s....sks",
    "k.....k.s.k.s.ss",
    "k.k.ssss........",
  ],
};

// The bass riff: a note a beat for four bars, in semitones above F. The
// second drop leans on the flat second, G flat.
const RIFF: Record<Drop, readonly number[]> = {
  drop: [0, 0, 0, 0, 0, 0, 3, 3, 0, 0, 0, -2, 5, 3, 3, 3],
  drop2: [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 3, 1, 1, 0, 0, 0],
};

// Screech stabs in the second drop: beats into each four-bar phrase.
const STABS = [6.5, 9.5, 11.5];

// The lull: four chords of two bars each (semitones above F3), and the order
// the pluck walks through each chord's notes.
const CHORDS = [
  [0, 3, 7, 14],
  [-4, 0, 3, 7],
  [-7, -4, 0, 3],
  [-5, -2, 2, 5],
];
const ARP = [0, 2, 1, 3, 2, 3, 1, 2];

// Where heat starts and ends in each section.
const HEAT: Record<Section, readonly [number, number]> = {
  prompt: [0, 0.2],
  build: [0.2, 0.9],
  drop: [1, 1],
  lull: [0.25, 0.6],
  drop2: [1, 1],
  crash: [1, 0],
};

interface Part {
  name: Section;
  first: number; // its first bar
  bars: number;
}
const PARTS: readonly Part[] = SCORE.map((s, i) => ({
  ...s,
  first: SCORE.slice(0, i).reduce((n, p) => n + p.bars, 0),
}));

/** The section a bar belongs to (bars past the end count as the crash). */
function where(bar: number): Part {
  for (let i = PARTS.length - 1; i > 0; i--) {
    if (bar >= PARTS[i].first) return PARTS[i];
  }
  return PARTS[0];
}

/** The first beat of a section. */
const startOf = (name: Section) =>
  (PARTS.find((p) => p.name === name) ?? PARTS[0]).first * 4;

/** Every `step` beats from the top of the bar, up to `until`. */
const grid = (step: number, until: number): number[] =>
  Array.from({ length: Math.round(until / step) }, (_, i) => i * step);

/** The beat in a bar where the band stops dead to leave a hole (4: no hole). */
function stopAt(bar: number): number {
  const s = where(bar);
  const r = bar - s.first;
  if (s.name === "drop" || s.name === "drop2") return r % 4 === 3 ? 2 : 4;
  if (s.name === "build" || s.name === "lull") return r === s.bars - 1 ? 2 : 4;
  return 4;
}

/** The beats in a bar of a drop where DRUMS holds `letter`. */
function drumsIn(bar: number, letter: string): number[] {
  const s = where(bar);
  if (s.name !== "drop" && s.name !== "drop2") return [];
  const row = DRUMS[s.name][(bar - s.first) % 8];
  return row.split("").flatMap((c, i) => (c === letter ? [i / 4] : []));
}

/** Kick steps in a bar, in beats from its top. */
export function kicksIn(bar: number): number[] {
  const s = where(bar);
  if (s.name === "prompt") return bar - s.first >= 4 ? [0] : []; // a heartbeat
  if (s.name === "build") return grid(1, stopAt(bar)); // four on the floor
  return drumsIn(bar, "k");
}

/** Snare steps in a bar. The build is a roll that keeps doubling. */
export function snaresIn(bar: number): number[] {
  const s = where(bar);
  const r = bar - s.first;
  if (s.name !== "build") return drumsIn(bar, "s");
  return grid(r < 2 ? 1 : r < 4 ? 0.5 : r < 7 ? 0.25 : 0.125, stopAt(bar));
}

/** Hat steps in a bar. */
function hatsIn(bar: number): number[] {
  const s = where(bar);
  const r = bar - s.first;
  let step = 0;
  if (s.name === "prompt") step = r >= 4 ? 0.5 : 0;
  else if (s.name === "build") step = r < 4 ? 0.5 : 0.25;
  else if (s.name === "drop") step = r % 2 ? 0.25 : 0.5;
  else if (s.name === "drop2") step = 0.25;
  else if (s.name === "lull") step = r >= 6 ? 0.5 : 0;
  return step ? grid(step, stopAt(bar)) : [];
}

/** The bass in a bar: wobble cycles per beat (0: no bass) and which voice.
    In the second drop the growl takes every other bar, from the first. */
function wobble(bar: number): { rate: number; growl: boolean } {
  const s = where(bar);
  const r = bar - s.first;
  if (s.name !== "drop" && s.name !== "drop2") return { rate: 0, growl: false };
  return {
    rate: WOBBLE_RATES[s.name][r],
    growl: s.name === "drop2" && !(r % 2),
  };
}

/** How open the bass filter is, `beat` beats into a bar wobbling at `rate`. */
const swing = (rate: number, beat: number) =>
  0.5 - 0.5 * Math.cos(2 * Math.PI * rate * beat);

/** What is left of a hit `dt` beats after it, if it lasts `len` beats. */
const fade = (dt: number, len: number) => (dt < len ? (1 - dt / len) ** 2 : 0);

/** Beats since the last hit at or before beat `b` (looks back one bar). */
function since(hits: (bar: number) => number[], bar: number, b: number) {
  let last = -Infinity;
  for (const k of [bar - 1, bar]) {
    for (const h of k < 0 ? [] : hits(k)) {
      if (k * 4 + h <= b) last = Math.max(last, k * 4 + h);
    }
  }
  return b - last;
}

/** PURE: what the music is doing at any beat. */
export function pulseAt(beat: number): Pulse {
  const over = beat >= TOTAL_BEATS;
  const b = beat > 0 ? beat : 0;
  const bar = Math.floor(b / 4);
  const s = where(bar);
  const inBar = b - bar * 4;
  const into = Math.min(1, (b - s.first * 4) / (s.bars * 4));
  // The whole prompt is a hole too, though not a silent one: a voice goes in.
  const hole = !over && (inBar >= stopAt(bar) || s.name === "prompt");
  const still = hole || over;
  const rate = still ? 0 : wobble(bar).rate;
  const [cold, hot] = HEAT[s.name];
  return {
    beat,
    bar,
    section: s.name,
    sectionBar: bar - s.first,
    into,
    kick: still ? 0 : fade(since(kicksIn, bar, b), 0.5),
    snare: still ? 0 : fade(since(snaresIn, bar, b), 1),
    wob: rate ? swing(rate, inBar) : 0,
    rate,
    heat: over ? 0 : cold + (hot - cold) * into,
    hole,
    over,
  };
}

/* ==== The synthesiser ==== */

/** A seeded random source, so every render comes out the same. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const drive = (x: number) => Math.tanh(3 * x);

/** Schedule the whole track on `ctx` into `out`, with beat 0 at time `t0`. */
export function compose(ctx: BaseAudioContext, out: AudioNode, t0: number) {
  const at = (beat: number) => t0 + beat * BEAT;
  const rand = seeded(1);
  const build = startOf("build");
  const cut = startOf("drop") - 2; // where the build goes silent

  // Small builders. Each connects itself onward, so chains read back to front.
  const gain = (value: number, to?: Out) => {
    const g = ctx.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, hz: number, q: number, to: Out) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(to);
    return f;
  };
  const shaper = (fn: (x: number) => number, to: Out) => {
    const w = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = fn(i / 1024 - 1);
    w.curve = curve;
    w.connect(to);
    return w;
  };
  const osc = (
    type: OscillatorType,
    hz: number,
    from: number,
    until: number,
    to: Out,
    cents = 0,
  ) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.detune.value = cents;
    o.connect(to);
    o.start(from);
    o.stop(until);
    return o;
  };
  /** Two seconds of noise, shaped by `fade` from start (0) to end (1). */
  const noiseBuffer = (channels: number, fade: (x: number) => number) => {
    const b = ctx.createBuffer(channels, ctx.sampleRate * 2, ctx.sampleRate);
    for (let ch = 0; ch < channels; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < d.length; i++) {
        d[i] = (rand() * 2 - 1) * fade(i / d.length);
      }
    }
    return b;
  };

  // Master: everything sums here, is soft-clipped so it can never pass full
  // scale, then turned down. `post` is the way in for what plays in the holes.
  const clip = shaper((x) => Math.tanh(4 * x), gain(0.7, out));
  const post = gain(0.25, clip);
  const mix = gain(1, post); // the band: shut during the holes
  const duck = gain(1, mix); // bass and drone: pushed down by the drums

  // One shared buffer of white noise for everything that hisses.
  const hiss = noiseBuffer(1, () => 1);
  const noise = (from: number, until: number, to: Out) => {
    const n = ctx.createBufferSource();
    n.buffer = hiss;
    n.loop = true;
    n.connect(to);
    n.start(from, rand() * 1.9);
    n.stop(until);
  };

  // A small room for the snares, the pad, the plucks and the stabs.
  const room = ctx.createConvolver();
  room.buffer = noiseBuffer(2, (x) => (1 - x) ** 5);
  room.connect(gain(1.5, mix));
  /** A bus into the mix that also sends `wet` of itself to the room. */
  const bus = (level: number, wet: number) => {
    const g = gain(level, mix);
    g.connect(gain(wet, room));
    return g;
  };

  /** Draw a param through (time, value) points: in straight lines, or with
      `bend` along the curve that pitch is heard on. */
  const draw =
    (bend: boolean) =>
    (p: AudioParam, ...tv: number[]) => {
      p.setValueAtTime(tv[1], tv[0]);
      for (let i = 2; i < tv.length; i += 2) {
        if (bend) p.exponentialRampToValueAtTime(tv[i + 1], tv[i]);
        else p.linearRampToValueAtTime(tv[i + 1], tv[i]);
      }
    };
  const line = draw(false);
  const slide = draw(true);
  /** One hit on a gain: up to `v` in `a` seconds, gone by `d`. No clicks. */
  const env = (p: AudioParam, t: number, v: number, a: number, d: number) => {
    line(p, t, 0, t + a, v);
    p.exponentialRampToValueAtTime(v * 0.001, t + d);
    p.linearRampToValueAtTime(0, t + d + 0.004);
  };
  /** Hold a gain at `level` from time a to time b, ramped at both ends. */
  const open = (p: AudioParam, a: number, b: number, level: number) =>
    line(p, a, 0, a + 0.006, level, b - 0.012, level, b, 0);
  /** Swing a filter between two detunes (cents) for `beats` beats from beat
      `b0`, in exactly the shape pulseAt reports as wob. */
  const sweep = (p: AudioParam, lo: number, hi: number, ...bar: number[]) => {
    const [b0, beats, rate] = bar;
    const span = beats - 0.01; // stop just short, so curves never touch
    const curve = new Float32Array(Math.round(beats * rate * 24) + 1);
    for (let i = 0; i < curve.length; i++) {
      curve[i] = lo + (hi - lo) * swing(rate, (i / (curve.length - 1)) * span);
    }
    p.setValueCurveAtTime(curve, at(b0), span * BEAT);
  };
  /** Sidechain: push the bass down just before a drum and let it back up. */
  const push = (t: number, depth: number) => {
    duck.gain.setTargetAtTime(depth, t - 0.01, 0.004);
    duck.gain.setTargetAtTime(1, t + 0.03, 0.05);
  };

  /* ---- Drums ---- */
  // Kick: a sine that drops from a knock to the sub.
  const kick = (t: number, vel: number, bright: number) => {
    const g = gain(0, mix);
    const o = osc("sine", 48, t, t + 0.46, g);
    slide(o.frequency, t, 100 + 260 * bright, t + 0.08, 48);
    env(g.gain, t, vel, 0.002, 0.42);
  };

  // Snare: a falling triangle for the body and bright noise for the crack.
  const snares = bus(1, 0.35);
  const snare = (t: number, vel: number, len: number) => {
    const body = gain(0, snares);
    const o = osc("triangle", 175, t, t + len, body);
    slide(o.frequency, t, 280, t + 0.05, 175);
    env(body.gain, t, vel * 0.5, 0.001, len * 0.6);
    const crack = gain(0, snares);
    noise(t, t + len + 0.01, filter("highpass", 1400, 0, crack));
    env(crack.gain, t, vel * 0.6, 0.001, len);
  };

  // Hats: one long noise voice, ticked open by its gain. Dull at first.
  const tick = gain(0, mix);
  const hatTone = filter("bandpass", 2400, 1.2, tick);
  noise(at(0), at(startOf("crash")), hatTone);
  slide(hatTone.frequency, at(build), 2400, at(cut + 2), 9500);
  const hat = (t: number, vel: number, len: number) =>
    env(tick.gain, t, vel, 0.002, len);

  /** Noise swept up through a bandpass from beat a to beat b; with `tone`,
      a saw climbing three octaves as well. */
  const riser = (a: number, b: number, amp: number, to: Out, tone: boolean) => {
    const g = gain(0, to);
    const band = filter("bandpass", 400, 1.5, g);
    noise(at(a), at(b) + 0.02, band);
    slide(band.frequency, at(a), 400, at(b), 8000);
    if (tone) {
      const o = osc("sawtooth", 110, at(a), at(b) + 0.02, gain(0.25, g));
      slide(o.frequency, at(a), 110, at(b), 880);
    }
    line(g.gain, at(a), 0, at(b) - 0.012, amp, at(b), 0);
  };

  // Bar by bar: the drums, the sidechain, and the gate that makes the holes.
  for (let bar = 0; bar < TOTAL_BEATS / 4; bar++) {
    const s = where(bar);
    const b0 = bar * 4;
    const drop = s.name === "drop" || s.name === "drop2";
    // How hard the drums hit: soft in the prompt, growing through the build.
    const hard = drop ? 1 : s.name === "build" ? (bar - s.first) / s.bars : 0;
    for (const k of kicksIn(bar)) {
      kick(at(b0 + k), 0.4 + 0.6 * hard, hard);
      push(at(b0 + k), 0.1);
    }
    for (const k of snaresIn(bar)) {
      const ghost = !drop || k % 1 !== 0; // rolls and fills are lighter
      const vel = drop ? (ghost ? 0.55 : 1) : 0.25 + 0.5 * hard;
      snare(at(b0 + k), vel, ghost ? 0.1 : 0.26);
      if (!ghost) push(at(b0 + k), 0.6);
    }
    for (const k of hatsIn(bar)) {
      const offbeat = k % 1 === 0.5; // the open one
      const level = 0.2 + 0.1 * hard;
      const accent = offbeat ? 1 : k % 0.5 === 0 ? 0.6 : 0.4;
      hat(at(b0 + k), level * accent, offbeat ? 0.08 : 0.04);
    }
    const stop = stopAt(bar);
    if (stop < 4) {
      const last = where(bar + 1).name === "crash";
      line(mix.gain, at(b0 + stop) - 0.012, 1, at(b0 + stop), 0);
      // It opens again on the next downbeat, except into the crash.
      if (!last) line(mix.gain, at(b0 + 4) - 0.004, 0, at(b0 + 4), 1);
      // A short swell leads out of each drop's hole: loudest into the crash.
      if (drop) riser(b0 + 3.5, b0 + 4, last ? 0.4 : 0.25, post, false);
    }
  }

  /* ---- Prompt and build: a drone, a sub swell, the riser ---- */
  const drone = gain(0, duck);
  const droneTone = filter("lowpass", 140, 4, drone);
  osc("sawtooth", F1 * 2, at(0), at(cut) + 0.05, droneTone, 7);
  osc("sawtooth", F1 * 2, at(0), at(cut) + 0.05, droneTone, -7);
  slide(droneTone.frequency, at(0), 140, at(build), 320, at(cut), 1800);
  line(drone.gain, at(0), 0, at(build), 0.1, at(cut) - 0.02, 0.16, at(cut), 0);
  // The sub swells under the prompt, then hands over to the build's kicks.
  const swell = gain(0, duck);
  osc("sine", F1, at(0), at(build + 8) + 0.05, swell);
  line(swell.gain, at(0), 0, at(build), 0.22, at(build + 8), 0);
  riser(build, cut, 0.5, mix, true);

  /* ---- The drops: sub, wobble, growl and stabs ---- */
  // The oscillators of the drop being built. They last as long as it does,
  // and the riff retunes them all together.
  let tuned: [OscillatorNode, number][] = [];
  let life = [0, 0];
  const voice = (type: OscillatorType, hz: number, to: Out, cents = 0) => {
    const o = osc(type, hz, life[0], life[1], to, cents);
    tuned.push([o, cents]);
    return o;
  };

  // Wobble: two detuned saws and a square an octave down, driven, into a
  // resonant lowpass that the sweep opens and shuts.
  const wobbleVoice = (top: number) => {
    const amp = gain(0, duck);
    const lowpass = filter("lowpass", 55, 10, filter("highpass", 85, 0, amp));
    const dirt = gain(0.4, shaper(drive, lowpass));
    voice("sawtooth", F1 * 2, dirt, 11);
    voice("sawtooth", F1 * 2, dirt, -11);
    voice("square", F1, dirt);
    return (b0: number, beats: number, rate: number) => {
      open(amp.gain, at(b0), at(b0 + beats), 0.5);
      sweep(lowpass.detune, 0, top, b0, beats, rate);
    };
  };

  // Growl: a saw bent by FM, through two formant bandpasses that the same
  // sweep moves like a mouth, then driven. It says "yoi" and "wow" in turn.
  const growlVoice = () => {
    const amp = gain(0, duck);
    const bite = shaper(drive, filter("highpass", 85, 0, amp));
    const mouth = filter("bandpass", 300, 4, bite);
    const teeth = filter("bandpass", 2300, 6, gain(2.5, bite));
    const saw = voice("sawtooth", F1 * 2, mouth);
    saw.connect(teeth);
    const bend = gain(60);
    bend.connect(saw.frequency);
    voice("sine", F1, bend);
    let said = 0;
    return (b0: number, beats: number, rate: number) => {
      const [lo, hi] = said++ % 2 ? [-2060, -1000] : [0, -1300];
      open(amp.gain, at(b0), at(b0 + beats), 0.62);
      sweep(mouth.detune, 0, 1600, b0, beats, rate);
      sweep(teeth.detune, lo, hi, b0, beats, rate);
    };
  };

  // Screech: a saw bent up a fifth through a tight bandpass that follows it.
  const stabs = bus(1, 0.5);
  const stab = (t: number, hz: number) => {
    const g = gain(0, stabs);
    const band = filter("bandpass", hz * 2, 5, g);
    const o = osc("sawtooth", hz, t, t + 0.24, band);
    slide(o.frequency, t, hz, t + 0.18, hz * 1.5);
    slide(band.frequency, t, hz * 2, t + 0.18, hz * 3);
    env(g.gain, t, 0.6, 0.004, 0.2);
  };

  for (const s of PARTS) {
    if (s.name !== "drop" && s.name !== "drop2") continue;
    const name = s.name;
    tuned = [];
    life = [at(s.first * 4), at((s.first + s.bars) * 4)];
    const sub = gain(0, duck); // a clean sine under everything
    voice("sine", F1, sub);
    const playWobble = wobbleVoice(name === "drop2" ? 8100 : 7800);
    const playGrowl = name === "drop2" ? growlVoice() : playWobble;

    for (let r = 0; r < s.bars; r++) {
      const bar = s.first + r;
      const beats = stopAt(bar);
      for (let beat = 0; beat < beats; beat++) {
        const cents = RIFF[name][(r % 4) * 4 + beat] * 100;
        for (const [o, own] of tuned) {
          o.detune.setTargetAtTime(cents + own, at(bar * 4 + beat), 0.01);
        }
      }
      open(sub.gain, at(bar * 4), at(bar * 4 + beats), 0.28);
      const w = wobble(bar);
      (w.growl ? playGrowl : playWobble)(bar * 4, beats, w.rate);
      if (name === "drop2" && r % 4 === 0) {
        // from F6, or G flat late in the phrase
        for (const b of STABS) stab(at(bar * 4 + b), b > 8 ? 1480 : 1397);
      }
    }
  }

  /* ---- Lull: a wide pad, a slow pluck, a riser ---- */
  const lull = startOf("lull");
  const hush = lull + 30; // where the lull goes silent
  // Pad: saws detuned apart, flat on the left and sharp on the right.
  const wide = ctx.createChannelMerger(2);
  const padTone = filter("lowpass", 800, 2, bus(0.13, 0.6));
  wide.connect(padTone);
  slide(padTone.frequency, at(lull), 800, at(hush), 3200);
  CHORDS.forEach((chord, i) => {
    const a = at(lull + i * 8);
    const b = at(Math.min(lull + i * 8 + 8, hush));
    const sides = [gain(0), gain(0)];
    sides.forEach((g, ch) => {
      g.connect(wide, 0, ch);
      line(g.gain, a, 0, a + 0.3, 1, b, 1, b + 0.5, 0);
      for (const n of chord) {
        osc("sawtooth", F1 * 4 * 2 ** (n / 12), a, b + 0.55, g, ch ? 9 : -9);
      }
    });
    // and its root an octave down, in the middle
    const root = F1 * 2 * 2 ** (chord[0] / 12);
    osc("sine", root, a, b + 0.55, sides[0]).connect(sides[1]);
  });
  // Pluck: one high note a beat, walking the chord, with a dotted echo.
  const plucks = bus(1, 0.7);
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.75 * BEAT;
  plucks.connect(echo);
  echo.connect(gain(0.45, echo));
  echo.connect(gain(0.5, mix));
  for (let k = 0; k < hush - lull; k++) {
    const hz = F1 * 16 * 2 ** (CHORDS[k >> 3][ARP[k % 8]] / 12);
    const g = gain(0, plucks);
    osc("triangle", hz, at(lull + k), at(lull + k) + 0.6, g);
    env(g.gain, at(lull + k), 0.2 + 0.003 * k, 0.004, 0.55);
  }
  riser(lull + 24, hush, 0.4, mix, true);

  /* ---- Crash: the machine dies ---- */
  // The band is already cut. One detuned chord winds down like a record
  // stopping, crushed to a few bits, with crackle after it.
  const crash = at(startOf("crash"));
  const dead = crash + 6 * BEAT;
  const crushed = shaper((x) => Math.round(x * 6) / 6, gain(0.9, post));
  const dying = gain(0, crushed);
  line(dying.gain, crash, 0, crash + 0.005, 0.4, dead, 0);
  for (const cents of [-14, 12, 705, -1200]) {
    const o = osc("sawtooth", F1 * 4, crash, dead + 0.05, dying, cents);
    line(o.frequency, crash, F1 * 4, dead, F1 * 0.08);
  }
  const crackle = gain(0, crushed);
  noise(crash, at(TOTAL_BEATS), crackle);
  for (let i = 0; i < 24; i++) {
    const t = crash + (0.15 + i * 0.3 + rand() * 0.2) * BEAT;
    env(crackle.gain, t, 0.2 + 0.5 * rand(), 0.001, 0.012);
  }
}

/* ==== The live player ==== */

const LEAD = 0.12; // seconds between starting and beat 0

/** Close a context without complaint. */
const shut = (ctx: AudioContext) =>
  void Promise.resolve()
    .then(() => ctx.close())
    .catch(() => {});

export class Engine {
  private ctx: AudioContext | null = null;
  private volume: GainNode | null = null;
  private scope: AnalyserNode | null = null;
  private t0 = 0; // when beat 0 is, on the audio clock
  private wall = -1; // when beat 0 is, on performance.now(), with no audio
  private run = 0; // goes up at every start and stop
  private on = false;
  private quiet = false;
  private lastHeard = 0;

  private looked = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!document.hidden) this.wake();
    else if (ctx.state === "running") void ctx.suspend().catch(() => {});
  };

  /** For a scope: null until started. It keeps moving while muted. */
  get analyser(): AnalyserNode | null {
    return this.scope;
  }
  get muted(): boolean {
    return this.quiet;
  }

  /** Call in a user gesture. Never throws: with no audio, a silent clock. */
  async start(): Promise<void> {
    if (this.on) return;
    this.on = true;
    const run = ++this.run;
    let ctx: AudioContext | null = null;
    try {
      // On an iPhone with its switch on silent, sound from a page is not
      // heard unless the page says it is something to be listened to.
      const session = (navigator as { audioSession?: { type: string } })
        .audioSession;
      if (session) session.type = "playback";
      const AC: typeof AudioContext | undefined =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        window.AudioContext || (window as any).webkitAudioContext;
      ctx = AC ? new AC() : null;
      if (ctx && ctx.state !== "running") {
        // Outside a gesture resume() may never settle: do not wait for ever.
        const patience = new Promise((done) => setTimeout(done, 1500));
        await Promise.race([ctx.resume(), patience]);
      }
      if (ctx && ctx.state === "running" && run === this.run) {
        const volume = ctx.createGain();
        volume.gain.value = this.quiet ? 0 : 1;
        volume.connect(ctx.destination);
        const scope = ctx.createAnalyser();
        scope.connect(volume);
        const t0 = ctx.currentTime + LEAD;
        compose(ctx, scope, t0);
        // A call or Siri can take the sound away: it is asked back as soon
        // as that is over, if anyone is looking. Paused from outside (a
        // headphone button, the lock screen), it is left paused.
        const live = ctx;
        let was = live.state as string;
        live.addEventListener("statechange", () => {
          const from = was;
          was = live.state as string;
          if (this.ctx !== live) return;
          if (was === "interrupted" || from === "interrupted") this.wake();
        });
        // Put away (another tab, another app, the phone locked), the music
        // waits with everything else, and goes on when it is looked at.
        document.addEventListener("visibilitychange", this.looked);
        this.ctx = ctx;
        this.volume = volume;
        this.scope = scope;
        this.t0 = t0;
        return;
      }
    } catch {
      // no audio here: the silent clock below
    }
    if (ctx) shut(ctx);
    if (run === this.run) this.wall = performance.now() + LEAD * 1000;
  }

  /** Song position in beats, now. 0 before start; goes on past the end. */
  beat(): number {
    if (this.ctx) return Math.max(0, (this.ctx.currentTime - this.t0) / BEAT);
    if (this.wall < 0) return 0;
    return Math.max(0, (performance.now() - this.wall) / 1000 / BEAT);
  }

  /**
   * The beat that is being heard now: behind beat() by however long the
   * sound takes to come out (a lot, in wireless headphones). Never goes
   * back.
   */
  heard(): number {
    const ctx = this.ctx;
    if (!ctx) return this.beat();
    // Stopped, a browser calls the latency nothing, and the clock jumps on
    // to where the sound will pick up; started again, it waits out the
    // silence while the speakers fill.
    const lag = (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
    const beat = Math.max(0, (ctx.currentTime - lag - this.t0) / BEAT);
    this.lastHeard = Math.max(this.lastHeard, beat);
    return this.lastHeard;
  }

  /** Has the sound been taken away, and the clock stopped with it? */
  get stalled(): boolean {
    return !!this.ctx && this.ctx.state !== "running";
  }

  /** Asks for the sound back, if it has been taken and anyone is looking. */
  wake(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "running" || document.hidden) return;
    void Promise.resolve()
      .then(() => ctx.resume())
      .catch(() => {});
  }

  /** Ramps the volume, so there is no click. */
  setMuted(muted: boolean): void {
    this.quiet = muted;
    if (!this.ctx || !this.volume) return;
    this.volume.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  /** Fades out over about 80ms and closes the context. Safe to call twice. */
  stop(): void {
    const { ctx, volume } = this;
    this.run++;
    this.on = false;
    this.wall = -1;
    this.lastHeard = 0;
    document.removeEventListener("visibilitychange", this.looked);
    const session = (navigator as { audioSession?: { type: string } })
      .audioSession;
    if (session) session.type = "auto";
    this.ctx = this.volume = this.scope = null;
    if (!ctx) return;
    volume?.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    setTimeout(() => shut(ctx), 100);
  }
}
