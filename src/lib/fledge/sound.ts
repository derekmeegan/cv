import { clamp, dice, mix } from "./math";

/**
 * The sound, which gets better as the picture does. It starts as a few beeps
 * out of something the size of a calculator, and every gate gives it more to
 * play with: a bass, chords, a harp and a drum, strings, a room to be in;
 * and at the end the tune the beeps were playing, by everybody.
 *
 * No recordings: it is all worked out here. Everything is told what time to
 * happen at, so that the same score can be played as it goes or written down
 * all at once for a film (scripts/fledge).
 */

/* --- the tune --------------------------------------------------------------- */

const BEAT = 60 / 96;
/** The least there is between two notes of it: half a beat. */
const STEP = BEAT / 2;
const BAR = 8;

/** D major, mostly: the root, then what is over it. */
interface Chord {
  bass: number;
  notes: number[];
}
const chord = (bass: number, ...notes: number[]): Chord => ({ bass, notes });
const HOME = [
  chord(38, 57, 62, 64, 66, 69),
  chord(35, 54, 59, 62, 66, 69),
  chord(31, 55, 59, 62, 66, 69),
  chord(33, 52, 57, 61, 64, 71),
];
/** Out over the bay: it does not come to rest. */
const OUT = [
  chord(31, 54, 59, 62, 66, 71),
  chord(30, 54, 57, 62, 66, 69),
  chord(40, 55, 59, 62, 66, 71),
  chord(33, 55, 59, 62, 64, 69),
];
/** And the way back round to where it began. */
const LAST = [
  chord(31, 55, 59, 62, 66, 69),
  chord(30, 54, 57, 62, 66, 69),
  chord(28, 55, 59, 62, 66, 71),
  chord(33, 52, 57, 61, 64, 69),
];

/** The tune: which half beat of the four bars, what, and for how long. */
const TUNE: [at: number, note: number, beats: number][] = [
  [0, 69, 1],
  [2, 74, 0.5],
  [3, 78, 1.5],
  [6, 76, 1],
  [8, 74, 1.5],
  [11, 71, 1.5],
  [14, 69, 1],
  [16, 67, 1],
  [18, 71, 0.5],
  [19, 74, 1.5],
  [22, 73, 1],
  [24, 76, 2],
  [28, 69, 1],
  [30, 73, 1],
];
/** What a caught light can be: whatever comes next going up. */
const LADDER = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90];

const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/* --- what it is played on ---------------------------------------------------- */

/** How low and how high it can go at each stage, and how much room it has. */
const LOWEST = [330, 190, 110, 60, 30, 20, 20];
const HIGHEST = [2300, 3400, 5200, 8600, 15000, 17500, 20000];
const BRIGHT = [0, 0, 1, 3, 6, 7, 7];
const ROOM = [0, 0.04, 0.12, 0.2, 0.34, 0.62, 0.55];

export class Score {
  /** Everything goes through here on its way out. */
  private bus: GainNode;
  private low: BiquadFilterNode;
  private high: BiquadFilterNode;
  private shine: BiquadFilterNode;
  private room: GainNode;
  private master: GainNode;
  private hiss: AudioBuffer;
  private wind: { gain: GainNode; tone: BiquadFilterNode };
  private sea: GainNode;
  private town: GainNode;
  private strings = new Map<number, AudioBuffer>();
  private running: AudioScheduledSourceNode[] = [];
  private random = dice(96);

  /** What there is so far: the number of gates gone through. */
  private stage = 0;
  private began: number;
  private next = 0;
  private rung = 0;
  private rang = -9;
  private last = false;
  private over = false;

  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
    /** When the first bar starts. */
    at: number,
  ) {
    this.began = at;
    const gain = (v: number) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const filter = (type: BiquadFilterType, f: number, q = 0.7) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    this.bus = gain(1);
    this.low = filter("highpass", LOWEST[0]);
    this.high = filter("lowpass", HIGHEST[0]);
    this.shine = filter("highshelf", 4200);
    this.master = gain(0.85);
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -15;
    press.knee.value = 12;
    press.ratio.value = 3.2;
    press.attack.value = 0.008;
    press.release.value = 0.22;
    this.bus
      .connect(this.low)
      .connect(this.high)
      .connect(this.shine)
      .connect(press);
    press.connect(this.master).connect(out);

    // A big soft room, made of nothing but noise dying away.
    const echo = ctx.createConvolver();
    echo.buffer = this.hall(3.6);
    this.room = gain(ROOM[0]);
    this.room.connect(echo).connect(this.low);

    // What is always there: air, water, and the town.
    this.hiss = this.noise(4);
    const always = (tone: BiquadFilterNode, level: GainNode, rate: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.hiss;
      s.loop = true;
      s.playbackRate.value = rate;
      s.connect(tone).connect(level).connect(this.bus);
      s.start(at);
      this.running.push(s);
    };
    this.wind = { gain: gain(0), tone: filter("bandpass", 500, 0.9) };
    always(this.wind.tone, this.wind.gain, 1);
    this.sea = gain(0);
    const swell = gain(0.4);
    const surge = gain(1);
    const slow = ctx.createOscillator();
    slow.frequency.value = 0.13;
    slow.connect(swell).connect(surge.gain);
    slow.start(at);
    this.running.push(slow);
    always(filter("lowpass", 620, 0.3), this.sea, 0.7);
    this.sea.disconnect();
    this.sea.connect(surge).connect(this.bus);
    this.town = gain(0);
    always(filter("lowpass", 150, 0.5), this.town, 0.5);
  }

  /* --- told what is going on ------------------------------------------------- */

  /** Writes down everything there is to play up to a time. */
  run(until: number) {
    while (this.began + this.next * STEP < until) {
      this.play(this.next, this.began + this.next * STEP);
      this.next++;
    }
  }

  /** How it is out there: called as often as there is news. */
  weather(
    at: number,
    now: { rush: number; high: number; water: number; town: number },
  ) {
    const k = this.stage;
    const { gain, tone } = this.wind;
    const air = [0.05, 0.05, 0.06, 0.08, 0.1, 0.15, 0.13][k];
    gain.gain.setTargetAtTime(air * (0.6 + 1.5 * now.rush), at, 0.25);
    tone.frequency.setTargetAtTime(
      420 + 620 * now.rush + 2.2 * now.high,
      at,
      0.3,
    );
    const near = 1 / (1 + now.high / 22);
    this.sea.gain.setTargetAtTime(
      k >= 3 ? now.water * (0.05 + 0.4 * near) : 0,
      at,
      0.6,
    );
    this.town.gain.setTargetAtTime(k >= 4 ? now.town * 0.5 : 0, at, 0.8);
  }

  /** A stroke of the wings. */
  wing(at: number, power: number) {
    const paper = this.stage < 2;
    this.puff(at, {
      f: paper ? 2300 : 420,
      to: paper ? 1300 : 190,
      q: 0.8,
      up: 0.02,
      down: paper ? 0.05 : 0.13,
      v: (paper ? 0.05 : 0.11) * power,
    });
  }

  /** Off the page: it all tips over. */
  off(at: number) {
    this.puff(at, { f: 900, to: 5200, q: 0.6, up: 0.9, down: 1.1, v: 0.16 });
    for (let i = 0; i < 6; i++)
      this.beep(at + 0.5 + i * STEP * 0.5, 62 + [0, 4, 7, 12, 16, 19][i], 0.06);
  }

  /** Something caught. One after another they go up. */
  caught(at: number) {
    this.rung = at - this.rang < 1.3 ? this.rung + 1 : 1 + (this.rung % 3);
    this.rang = at;
    // (To the top and back down again.)
    const most = LADDER.length - 1;
    const note = LADDER[most - Math.abs((this.rung % (2 * most)) - most)];
    if (this.stage < 2) this.beep(at, note + 12, 0.075);
    else if (this.stage < 4) {
      this.bell(at, note + 12, 0.075);
      this.beep(at, note + 12, 0.02);
    } else {
      this.bell(at, note + 12, 0.1);
      this.string(at, note, 0.16);
    }
  }

  /** Another bird: a chirp. */
  joined(at: number) {
    const f = 2500 + 700 * this.random();
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = this.stage < 2 ? "square" : "sine";
    for (let i = 0; i < 3; i++) {
      const t = at + 0.05 + i * 0.075;
      o.frequency.setValueAtTime(f * (1 + 0.1 * i), t);
      o.frequency.exponentialRampToValueAtTime(f * 1.34, t + 0.045);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0004, t + 0.06);
    }
    g.gain.setValueAtTime(0, at);
    o.connect(g);
    this.out(g, 1);
    o.start(at);
    o.stop(at + 0.4);
  }

  /** Through a gate: there is more to it from here on. */
  gate(at: number, wave: number) {
    const k = (this.stage = wave + 1);
    this.last = k === 6;
    const { low, high, room, ctx } = this;
    high.frequency.cancelScheduledValues(at);
    high.frequency.setTargetAtTime(HIGHEST[k], at, 0.5);
    low.frequency.setTargetAtTime(LOWEST[k], at, 0.3);
    room.gain.setTargetAtTime(ROOM[k], at, 0.6);
    this.shine.gain.setTargetAtTime(BRIGHT[k], at, 0.6);

    // The front of the wave going out, and what it does to the ground.
    this.puff(at, {
      f: 300,
      to: 1400 + 1400 * k,
      q: 0.5,
      up: 0.35,
      down: 1.9,
      v: 0.07 + 0.035 * k,
      wide: true,
    });
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, at);
    o.frequency.exponentialRampToValueAtTime(k > 3 ? 33 : 48, at + 0.7);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.32 + 0.05 * k, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, at + 1.3 + 0.12 * k);
    o.connect(g).connect(this.bus);
    o.start(at);
    o.stop(at + 2.3);
    // And a run up into the new sound.
    const run = [62, 66, 69, 74, 78, 81, 86, 90];
    run.forEach((n, i) => {
      const t = at + i * 0.055;
      if (k < 2) this.beep(t, n, 0.05);
      else if (k < 4) this.bell(t, n, 0.055);
      else {
        this.string(t, n, 0.13);
        this.bell(t, n + 12, 0.035);
      }
    });
    if (k >= 5) this.horn(at + 1.1, 0.13);
  }

  /** Into something. */
  hit(at: number) {
    const { high, ctx } = this;
    high.frequency.cancelScheduledValues(at);
    high.frequency.setTargetAtTime(420, at, 0.015);
    high.frequency.setTargetAtTime(HIGHEST[this.stage], at + 0.35, 0.5);
    this.puff(at, { f: 900, to: 160, q: 0.5, up: 0.004, down: 0.35, v: 0.5 });
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(190, at);
    o.frequency.exponentialRampToValueAtTime(41, at + 0.28);
    g.gain.setValueAtTime(0.5, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.55);
    o.connect(g).connect(this.bus);
    o.start(at);
    o.stop(at + 0.6);
  }

  /** The last of the lights: everybody comes home, and then drifts off. */
  finish(at: number) {
    this.over = true;
    const home = [38, 45, 50, 57, 62, 66, 69, 74];
    for (const n of home) this.bow(at, n, 5.5, 0.026, 0.9, 2600);
    for (const n of home.slice(3)) this.sing(at, n, 5.2);
    [62, 66, 69, 74, 78, 81, 86, 90, 93].forEach((n, i) => {
      this.string(at + i * 0.09, n, 0.2);
      this.bell(at + 0.05 + i * 0.09, n + 12, 0.05);
    });
    this.drum(at, 0.6);
    this.bass(at, 26, 6, 6);
  }

  /** And all the way back to where it began: something the size of a coin. */
  back(at: number, over: number) {
    this.stage = 0;
    const slow = over / 3;
    for (const [dial, to] of [
      [this.high.frequency, HIGHEST[0]],
      [this.low.frequency, LOWEST[0]],
      [this.shine.gain, BRIGHT[0]],
      [this.room.gain, ROOM[0]],
      [this.wind.gain.gain, 0],
      [this.sea.gain, 0],
      [this.town.gain, 0],
    ] as const) {
      dial.cancelScheduledValues(at);
      dial.setTargetAtTime(to, at, slow);
    }
  }

  /** Both, one after the other: how it ends, as the world comes undone. */
  home(at: number) {
    this.finish(at);
    this.back(at + 0.7, 1.7);
  }

  /** Louder or softer from here, over this many seconds. */
  fade(at: number, to: number, over: number) {
    this.master.gain.cancelScheduledValues(at);
    this.master.gain.setTargetAtTime(to, at, over / 3);
  }

  stop() {
    for (const s of this.running.splice(0)) {
      try {
        s.stop();
      } catch {
        // It never started.
      }
    }
    this.master.disconnect();
  }

  /* --- the band --------------------------------------------------------------- */

  /** One half beat. */
  private play(step: number, at: number) {
    const k = this.over ? 5 : this.stage;
    const bars = Math.floor(step / BAR);
    const inBar = step % BAR;
    const inTune = step % (BAR * 4);
    const four = this.over ? OUT : this.last ? LAST : k === 5 ? OUT : HOME;
    const now = four[bars % 4];
    const soft = 0.9 + 0.2 * this.random();
    const lasts = BAR * STEP;

    // The tune: beeps, then a bell, then the harp; and at last everybody.
    for (const [when, note, beats] of TUNE) {
      if (when !== inTune) continue;
      if (k < 2) this.beep(at, note, 0.055, beats * BEAT * 0.55);
      else if (k < 4) {
        this.bell(at, note, 0.06 * soft);
        this.beep(at, note, 0.014, beats * BEAT * 0.5);
      } else if (k === 4) this.string(at, note, 0.2 * soft);
      else if (k === 5) {
        // Far off, and only some of it.
        if (this.random() < 0.7) this.bell(at, note + 12, 0.045 * soft);
      } else {
        this.string(at, note, 0.2 * soft);
        this.string(at, note + 12, 0.1 * soft);
        this.bow(at, note, beats * BEAT * 1.15, 0.05, 0.09, 3200);
      }
    }

    // The bass.
    if (k >= 1) {
      const walks = k === 5 ? [0] : k < 3 ? [0, 3] : [0, 3, 6];
      if (walks.includes(inBar))
        this.bass(
          at,
          now.bass + (inBar === 6 ? 12 : 0),
          inBar === 0 ? 1.1 : 0.5,
          k,
        );
    }

    // Chords, held.
    if (k >= 2 && inBar === 0) {
      if (k < 4)
        for (const n of now.notes.slice(0, 4))
          this.bow(at, n, lasts * 1.05, 0.018, 0.5, 700 + 500 * k, "triangle");
      if (k >= 4)
        for (const n of now.notes)
          this.bow(at, n, lasts * 1.12, k === 5 ? 0.017 : 0.021, 0.7, k * 420);
      if (k === 6)
        for (const n of now.notes.slice(1)) this.sing(at, n, lasts * 1.1);
    }

    // The harp going over them.
    if (k >= 3 && k !== 5) {
      const up = [0, 2, 4, 3, 1, 3, 4, 2][inBar];
      const v = k === 3 ? 0.075 : 0.085;
      this.string(at, now.notes[up] + 12, v * soft);
      if (k !== 3 && inBar % 2)
        this.string(at + STEP / 2, now.notes[(up + 2) % 5] + 12, v * 0.6);
    } else if (k === 5 && inBar % 4 === 2)
      this.string(at, now.notes[2 + (bars % 3)] + 12, 0.12 * soft);

    // Something to keep time.
    if (k === 1 && inBar % 2 === 0) this.tick(at, 0.02);
    if (k >= 2 && k !== 5) {
      this.tick(at, (inBar % 2 ? 0.05 : 0.03) * soft);
      if (k >= 3) {
        if (inBar === 0 || inBar === 5) this.drum(at, 0.34 + 0.04 * k);
        if (inBar === 4) this.brush(at, 0.06 + 0.012 * k);
      }
    }
    // Somewhere under the bridge.
    if (k >= 5 && bars % 4 === 2 && inBar === 0) this.horn(at, 0.085);
  }

  /* --- the instruments --------------------------------------------------------- */

  /** To the speakers, and as much as there is of it to the room. */
  private out(from: AudioNode, wet = 1) {
    from.connect(this.bus);
    if (wet === 1) from.connect(this.room);
    else {
      const g = this.ctx.createGain();
      g.gain.value = wet;
      from.connect(g).connect(this.room);
    }
  }

  private pan(from: AudioNode, to: number) {
    // One small speaker, to start with.
    const p = this.ctx.createStereoPanner();
    p.pan.value = clamp(to * clamp((this.stage - 1) / 3), -1, 1);
    from.connect(p);
    return p;
  }

  private beep(at: number, note: number, v: number, lasts = 0.1) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "square";
    o.frequency.value = hertz(note);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.004);
    g.gain.setValueAtTime(v, at + lasts * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, at + lasts + 0.05);
    o.connect(g);
    this.out(g);
    o.start(at);
    o.stop(at + lasts + 0.08);
  }

  /** Struck: one tone bent by another. */
  private bell(at: number, note: number, v: number) {
    const { ctx } = this;
    const f = hertz(note);
    const o = ctx.createOscillator();
    const m = ctx.createOscillator();
    const bend = ctx.createGain();
    const g = ctx.createGain();
    o.frequency.value = f;
    m.frequency.value = f * 3.51;
    bend.gain.setValueAtTime(f * 1.7, at);
    bend.gain.exponentialRampToValueAtTime(f * 0.02, at + 0.5);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0004, at + 1.5);
    m.connect(bend).connect(o.frequency);
    o.connect(g);
    this.out(this.pan(g, (this.random() - 0.5) * 1.2));
    o.start(at);
    m.start(at);
    o.stop(at + 1.55);
    m.stop(at + 1.55);
  }

  /** Plucked. */
  private string(at: number, note: number, v: number) {
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = this.plucked(note);
    g.gain.value = v * 2.1;
    s.connect(g);
    this.out(this.pan(g, (note - 74) / 22));
    s.start(at);
  }

  /** Bowed, or held down: a few of the same, not quite in tune. */
  private bow(
    at: number,
    note: number,
    lasts: number,
    v: number,
    soft: number,
    bright: number,
    type: OscillatorType = "sawtooth",
  ) {
    const { ctx } = this;
    const g = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.Q.value = 0.4;
    tone.frequency.setValueAtTime(bright * 0.6, at);
    tone.frequency.linearRampToValueAtTime(bright, at + lasts * 0.5);
    tone.frequency.linearRampToValueAtTime(bright * 0.6, at + lasts);
    const loud = type === "triangle" ? v * 2 : v;
    const up = Math.min(soft, lasts * 0.4);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + up);
    g.gain.setValueAtTime(loud, at + lasts - up * 0.4);
    g.gain.linearRampToValueAtTime(0, at + lasts + up * 0.6);
    for (const cents of type === "triangle" ? [-4, 5] : [-9, 2, 10]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hertz(note);
      o.detune.value = cents + (this.random() - 0.5) * 4;
      o.connect(tone);
      o.start(at);
      o.stop(at + lasts + up * 0.6 + 0.02);
    }
    tone.connect(g);
    this.out(this.pan(g, ((note * 7) % 11) / 5.5 - 1), 0.8);
  }

  /** Voices, or nearly: the same, through the shape of a mouth. */
  private sing(at: number, note: number, lasts: number) {
    const { ctx } = this;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.05, at + 0.8);
    g.gain.setValueAtTime(0.05, at + lasts - 0.4);
    g.gain.linearRampToValueAtTime(0, at + lasts + 0.5);
    const shake = ctx.createOscillator();
    const much = ctx.createGain();
    shake.frequency.value = 4.6 + this.random();
    much.gain.value = 9;
    shake.connect(much);
    const mouth = [640, 1080, 2650].map((f, i) => {
      const b = ctx.createBiquadFilter();
      b.type = "bandpass";
      b.frequency.value = f;
      b.Q.value = 5 + i * 2;
      const l = ctx.createGain();
      l.gain.value = [1, 0.55, 0.22][i];
      b.connect(l).connect(g);
      return b;
    });
    for (const cents of [-8, 7]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = hertz(note);
      o.detune.value = cents;
      much.connect(o.detune);
      for (const m of mouth) o.connect(m);
      o.start(at);
      o.stop(at + lasts + 0.55);
    }
    shake.start(at);
    shake.stop(at + lasts + 0.55);
    this.out(this.pan(g, ((note * 5) % 9) / 4.5 - 1));
  }

  private bass(at: number, note: number, beats: number, k: number) {
    const { ctx } = this;
    const g = ctx.createGain();
    const lasts = beats * BEAT * (k === 5 ? 4 : 1.3);
    const v = [0, 0.13, 0.16, 0.2, 0.24, 0.15, 0.26][k];
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, at + lasts + 0.1);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.setValueAtTime(300 + 160 * k, at);
    tone.frequency.exponentialRampToValueAtTime(110, at + lasts);
    // (Up an octave until there is anything to play the low ones on.)
    const f = hertz(note + (k < 3 ? 12 : 0));
    for (const [type, much, times] of [
      ["triangle", 1, 1],
      [k < 3 ? "square" : "sawtooth", 0.22, 1],
      ["sine", 0.5, k < 3 ? 2 : 1],
    ] as const) {
      const o = ctx.createOscillator();
      const l = ctx.createGain();
      o.type = type;
      o.frequency.value = f * times;
      l.gain.value = much;
      o.connect(l).connect(tone);
      o.start(at);
      o.stop(at + lasts + 0.15);
    }
    tone.connect(g).connect(this.bus);
  }

  private drum(at: number, v: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(118, at);
    o.frequency.exponentialRampToValueAtTime(46, at + 0.09);
    g.gain.setValueAtTime(v, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.34);
    o.connect(g).connect(this.bus);
    o.start(at);
    o.stop(at + 0.36);
  }
  private tick(at: number, v: number) {
    this.puff(at, { f: 7800, to: 7000, q: 0.9, up: 0.002, down: 0.035, v });
  }
  private brush(at: number, v: number) {
    this.puff(at, { f: 2100, to: 1500, q: 0.4, up: 0.004, down: 0.16, v });
  }

  /** The foghorns, one on the bridge and one further off. */
  private horn(at: number, v: number) {
    const { ctx } = this;
    for (const [note, when, much] of [
      [38, 0, 1],
      [31, 1.5, 0.8],
    ]) {
      const t = at + when;
      const g = ctx.createGain();
      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.setValueAtTime(140, t);
      tone.frequency.linearRampToValueAtTime(430, t + 0.5);
      tone.frequency.linearRampToValueAtTime(160, t + 1.7);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * much, t + 0.3);
      g.gain.setValueAtTime(v * much, t + 1.15);
      g.gain.linearRampToValueAtTime(0, t + 1.8);
      for (const cents of [-5, 6]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = hertz(note);
        o.detune.value = cents;
        o.connect(tone);
        o.start(t);
        o.stop(t + 1.85);
      }
      tone.connect(g);
      this.out(this.pan(g, when ? 0.6 : -0.5), 1.6);
    }
  }

  /** A breath of noise, going from one pitch to another. */
  private puff(
    at: number,
    p: {
      f: number;
      to: number;
      q: number;
      up: number;
      down: number;
      v: number;
      wide?: boolean;
    },
  ) {
    const { ctx } = this;
    const s = ctx.createBufferSource();
    s.buffer = this.hiss;
    const tone = ctx.createBiquadFilter();
    tone.type = "bandpass";
    tone.Q.value = p.q;
    tone.frequency.setValueAtTime(p.f, at);
    tone.frequency.exponentialRampToValueAtTime(p.to, at + p.up + p.down);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(p.v, at + p.up);
    g.gain.exponentialRampToValueAtTime(0.0003, at + p.up + p.down);
    s.connect(tone).connect(g);
    if (p.wide) this.out(g);
    else this.out(g, 0.35);
    s.start(at, this.random() * 1.5);
    s.stop(at + p.up + p.down + 0.02);
  }

  /* --- made once, and kept ------------------------------------------------------ */

  private noise(seconds: number) {
    const { ctx } = this;
    const rate = ctx.sampleRate;
    const b = ctx.createBuffer(2, Math.round(rate * seconds), rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = this.random() * 2 - 1;
    }
    return b;
  }

  private hall(seconds: number) {
    const { ctx } = this;
    const rate = ctx.sampleRate;
    const b = ctx.createBuffer(2, Math.round(rate * seconds), rate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let dull = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / rate;
        // The high notes die first.
        const k = mix(0.75, 0.08, clamp(t / 1.6));
        dull += (this.random() * 2 - 1 - dull) * k;
        const come = clamp((t - 0.012) / 0.03);
        d[i] = dull * come * 10 ** ((-3 * t) / seconds) * (1.6 - k);
      }
    }
    return b;
  }

  /**
   * A string, plucked: its harmonics, each a little sharp of where it should
   * be and dying in its own time. (Each is only the one before turned a
   * little, so this is quick.)
   */
  private plucked(note: number) {
    const had = this.strings.get(note);
    if (had) return had;
    const { ctx } = this;
    const rate = ctx.sampleRate;
    const f = hertz(note);
    const lasts = clamp(3.4 - (note - 50) * 0.035, 1.4, 3.2);
    const b = ctx.createBuffer(1, Math.round(rate * lasts), rate);
    const d = b.getChannelData(0);
    for (let n = 1; n <= 14; n++) {
      const fn = f * n * Math.sqrt(1 + 0.00025 * n * n);
      if (fn > 13000 || fn > rate * 0.45) break;
      // Where along it it was plucked decides which of them there are.
      const v = Math.sin(Math.PI * n * 0.21) / n ** 1.25;
      const w = (2 * Math.PI * fn) / rate;
      const r = Math.exp(-(1.6 + 0.62 * n + f * 0.0012 * n) / rate);
      const a = 2 * Math.cos(w) * r;
      const c = r * r;
      let y1 = 0;
      let y2 = -Math.sin(w) * v;
      for (let i = 0; i < d.length; i++) {
        const y = a * y1 - c * y2;
        y2 = y1;
        y1 = y;
        d[i] += y;
      }
    }
    // The finger coming off it; and nothing left at the end.
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      if (t < 0.012) d[i] += (this.random() - 0.5) * 0.22 * (1 - t / 0.012);
      d[i] *= clamp(t / 0.0015) * clamp((lasts - t) / 0.25) * 0.5;
    }
    this.strings.set(note, b);
    return b;
  }
}
