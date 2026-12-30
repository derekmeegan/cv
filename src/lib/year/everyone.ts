import { dice, mix, smooth, type V3 } from "@/lib/fledge/math";
import type { GL } from "@/lib/fledge/gl";

/**
 * Everyone: a starling for every million people alive.
 *
 * The flock's body is a ball, folded over and over by gentle shears that leave
 * every bird the room it had, and carried round on a course; so it swells and
 * twists and turns inside out the way starlings do, and never thins to strings.
 * Each bird chases its own place in it, some more keenly than others. Asked
 * for a picture, the flock shares out the places in it so that nobody has to
 * cross anyone else's path to get to theirs, and goes over a few hundred at a
 * time, in a wave.
 *
 * All the flying is done on the graphics card: what each bird is up to goes
 * into a buffer, is moved on by one step, and comes out in another. Nothing is
 * ever read back. (What is needed here is worked out here: where a bird's place
 * in the flock is, at any time, is only arithmetic.)
 */

/** 8,300 million of us, at the middle of 2026. */
export const EVERYONE = 8300;

/** Numbers for each bird's place in a picture: x, y, size, room, red, green, blue. */
export const PLACE = 7;

/** How many drops can have fallen on the pond at once (see `pond`). */
const DROPS = 14;

/** The pond: how far off our eyes are; its near side and its far one; how high it is, and how it slopes to us. */
const SHORE = { eye: 3.4, near: 1.7, far: -9, up: 0.16, slope: 0.26 };

/** What each bird is up to: five fours of numbers. */
const STATE = 20;
/** What does not change about it, and what does only when it is told where to go. */
const NATURE = 8;
const ORDERS = 12;
/** How long it takes to be the size it is in the next picture, and not the last. */
const GROWS = 0.6;

/** The shape of the flock when nothing is asked of it. */
export interface Course {
  /** Where it goes round. */
  at: V3;
  /** How big it is, each way. */
  room: V3;
  /** How far it wanders from there, each way. */
  sway: V3;
}

export interface Muster {
  /** How long it takes to go from the first birds to the last. */
  spread?: number;
  /** Which corner of the picture is filled first. */
  from?: [number, number];
  scale?: number;
  offset?: [number, number];
  /** Leave the birds that are ready to go straight there, or let them mill first. */
  hurry?: number;
  /** How long before the first bird goes, which we may have been following. (Else it is the last.) */
  first?: number;
  /** Shared out by which way they are from here, and how far, instead of across and up. */
  round?: [number, number];
  /** One colour for all of them, instead of the picture's own. */
  colour?: V3;
  /** The first so many places are the ones in the picture they are in now, and whoever is there stays. */
  keep?: number;
  /**
   * Room for words under the picture: nobody goes below the first of these
   * heights, and only the odd one below the second. (Those who would have are
   * found places further up.)
   */
  foot?: [none: number, few: number];
}

/** Something falling on the pond: when, how hard, where (across, and toward us), and its colour. */
export interface Drop {
  when: number;
  hard: number;
  at: [across: number, near: number];
  colour: V3;
  /** You see it, and don't hear it. (For the music; it makes no difference to the water.) */
  unheard?: boolean;
}

/** Where a bird's place in the flock is: the same sums here and on the card. */
const FOLDS = `
vec3 place(vec3 h, float t) {
  float a = .34 * t;
  vec3 p = vec3(h.x * cos(a) - h.z * sin(a), h.y, h.x * sin(a) + h.z * cos(a));
  p.x += .52 * sin(2.1 * p.y + .83 * t) + .2 * sin(4.3 * p.z - 1.1 * t);
  p.y += .46 * sin(2.3 * p.z + .71 * t + 1.) + .24 * sin(3.4 * p.x - .9 * t);
  p.z += .5 * sin(2. * p.x - .62 * t + 2.) + .18 * sin(4.6 * p.y + 1.3 * t);
  p.y += .3 * sin(1.9 * p.x + .54 * t + 4.);
  p.x += .22 * sin(3.1 * p.z + .77 * t);
  float b = .3 * sin(.41 * t);
  p.xy = vec2(p.x * cos(b) - p.y * sin(b), p.x * sin(b) + p.y * cos(b));
  p.z = -p.z;
  float w = .5 * t;
  return uAt + uRoom * .78 * p + uSway * vec3(sin(w), sin(2. * w + .6), -cos(w));
}`;

const STEP = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aP; // where it is; how far through a wingbeat
layout(location = 1) in vec4 aV; // how fast it is going; how settled it is
layout(location = 2) in vec4 aF; // which way it faces; how hard it is beating
layout(location = 3) in vec4 aU; // which way is up, for it; how startled it is
layout(location = 4) in vec4 aC; // the colour it is in the picture; how much it shows
layout(location = 5) in vec4 aH; // its place in the flock; a number of its own
layout(location = 6) in vec4 aK; // beats a second; size; how keenly it keeps its place; another
layout(location = 7) in vec4 aT; // its place in the picture; its size there
layout(location = 8) in vec4 aW; // when it is to go; until when; room there; when it joins
layout(location = 9) in vec4 aI; // the colour of the picture there; its size in the last one
out vec4 oP; out vec4 oV; out vec4 oF; out vec4 oU; out vec4 oC;
uniform float uT, uDt, uAway;
uniform vec3 uAt, uRoom, uSway;
uniform vec3 uEye, uRay;  // the hand: a line from the eye, through where it is
uniform vec2 uHand;       // how wide, and how much of a fright
uniform vec3 uWind;       // the way it is being moved
uniform float uStay;      // how many of them stay, as a share
uniform vec4 uTurned;     // a picture turned, in one piece: about where; how far (cosine, sine)
uniform float uPond;      // whether what they are is a pond
uniform vec4 uDrops[${DROPS}]; // what falls on it: when, how hard, where
uniform vec3 uTones[${DROPS}]; // and what colour
${FOLDS}
/** How far up the pond is at a place, and how much of each colour is going by there. */
vec4 ripple(vec2 at) {
  vec4 all = vec4(0.);
  for (int i = 0; i < ${DROPS}; i++) {
    float s = uT - uDrops[i].x;
    if (s < 0. || uDrops[i].y <= 0.) continue;
    float d = distance(at, uDrops[i].zw), behind = s * 1.7 - d;
    // The front of it is sharp, and three or four more follow, each lower than the last.
    float ring = smoothstep(-.1, .1, behind) * exp(-max(behind, 0.) * 1.1) * exp(-s * .26) / (1. + d * .16);
    float wave = cos(behind * 8.5 - .6);
    all.x += uDrops[i].y * ring * wave;
    all.yzw += uTones[i] * uDrops[i].y * ring * (.35 + 1.9 * max(wave, 0.));
  }
  return all;
}
float off(float rate) { return 1. - exp(-rate * uDt); }

void main() {
  vec3 x = aP.xyz, v = aV.xyz;
  float hold = aV.w, fright = aU.w;

  // The hand.
  vec3 d = x - uEye, away = d - uRay * dot(d, uRay);
  float near = uHand.x > 0. ? exp(-dot(away, away) / (uHand.x * uHand.x)) : 0.;
  fright += (1. - fright) * (1. - exp(-near * uHand.y * uDt * 9.));
  fright *= exp(-uDt * 1.15);

  float on = step(aW.x, uT) * step(uT, aW.y) * (1. - smoothstep(.12, .5, fright));
  hold += (on - hold) * off(on > hold ? 3. : 4.5);
  float loose = 1. - hold;

  // Its place in the flock, and how that is moving.
  float join = smoothstep(aW.w, aW.w + 2.6, uT);
  vec3 far = normalize(vec3(aH.x, aH.y * .5 + .2 * sin(aK.w * 40.), aH.z * .6 + .0001)) * uAway * (1. - join);
  // (Those who are not staying go off to the sides, and out of sight.)
  float gone = step(uStay, fract(aH.w * 7.13 + aK.w * 3.7));
  far += normalize(vec3(aH.x < 0. ? aH.x - 1. : aH.x + 1., aH.y * .7 + .25, -.3 - .3 * abs(aH.z))) * 5. * gone;
  vec3 o = place(aH.xyz, uT) + far, q = place(aH.xyz, uT + .05) + far * (1. - .05);
  // None of them keeps to it exactly.
  float s1 = aH.w * 6.2831853, s2 = aK.w * 6.2831853;
  vec3 stray = vec3(sin(uT * 1.31 + s1) + .6 * sin(uT * 2.9 + s2 * 3.), sin(uT * 1.13 + s2) + .6 * sin(uT * 2.5 + s1 * 5.), sin(uT * .97 + s1 * 2.) + .6 * sin(uT * 2.7 + s2 * 7.));
  float w = aK.z;
  // (Except the first, which is being followed.)
  stray *= step(w, 9.);
  vec3 a = loose * (w * w * (o + .03 * stray - x) + 2. * w * ((q - o) / .05 - v));

  // Its place in the picture.
  float k = 1.8 + 5. * hold;
  vec3 there = aT.xyz;
  vec4 wet = uPond > 0. ? ripple(vec2(there.x, there.z)) : vec4(0.);
  there.y += wet.x * .24;
  there.xy = uTurned.xy + mat2(uTurned.zw, -uTurned.w, uTurned.z) * (there.xy - uTurned.xy);
  there.xy += .0035 * (1. - uPond) * vec2(sin(1.7 * uT + s1), sin(1.3 * uT + s2));
  a += hold * (k * k * (there - x) - 1.9 * k * v);

  float A = length(a);
  a *= min(1., 15. / max(A, 1e-4));
  // Startled, it goes the other way, and with the wind of it.
  a += (normalize(away + vec3(1e-4)) * 16. + uWind * 5. + vec3(sin(s1 * 9.), sin(s2 * 9.), cos(s1 * 5.)) * 5.) * near * uHand.y;
  v += a * uDt;
  float s = max(length(v), 1e-5);
  // Those with a long way to go hurry.
  float top = 2.8 + 1.4 * fright + 1.5 * smoothstep(1., 3., distance(mix(o, there, hold), x));
  v *= min(1., top / s);
  s = min(s, top);
  x += v * uDt;

  // It faces the way it is going; or, once it is there, out at whoever is looking.
  float still = hold * max(0., 1. - s / .45);
  vec3 out_ = vec3(.5 + .35 * sin(s1 + .5 * uT), .14 * sin(s2 + .8 * uT), .8);
  vec3 f = aF.xyz + (mix(v / s, out_, still) - aF.xyz) * off(8.);
  f /= max(length(f), 1e-4);
  // And leans into a turn.
  vec3 u = aU.xyz + (vec3(a.x * .13, 1. + a.y * .08, a.z * .13) - aU.xyz) * off(5.5);
  u -= dot(u, f) * f;
  u /= max(length(u), 1e-4);

  // Beats in bursts, and glides between them.
  float rest = smoothstep(.62, .86, sin(uT * (.7 + .5 * aK.w) + s1 * 3.)) * loose * (1. - fright);
  float stir = clamp(dot(wet.yzw, vec3(.8)), 0., 1.);
  float beat = mix(mix(.92, .1, rest), mix(.6, stir, uPond), smoothstep(.85, .95, hold));
  float flap = aF.w + (beat - aF.w) * off(4.);
  float phase = aP.w + 6.2831853 * aK.x * (hold > .9 ? .6 : 1.) * (1. + .5 * fright) * uDt;
  if (phase > 62.831853) phase -= 62.831853;

  // It takes on the colours of the picture as it settles into it.
  float show = aC.w + (on * hold * hold - aC.w) * off(on > .5 ? 2.2 : 3.);
  vec3 c = aC.rgb + (aI.rgb + wet.yzw - aC.rgb) * off(mix(30., mix(5., 20., uPond), show));

  oP = vec4(x, phase); oV = vec4(v, hold); oF = vec4(f, flap); oU = vec4(u, fright); oC = vec4(c, show);
  gl_Position = vec4(0.);
}`;

const NOTHING = `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(0.); }`;

/**
 * Puts the lowest of a part of a list, by where they are, before the rest of it:
 * all that halving needs, in a fifth of the time it takes to sort them.
 */
function split(
  list: Uint32Array,
  at: Float32Array,
  axis: number,
  from: number,
  until: number,
  k: number,
) {
  const where = (i: number) => at[list[i] * 2 + axis];
  let [lo, hi] = [from, until - 1];
  while (lo < hi) {
    // Those on either side of the middle one of three.
    const [a, b, c] = [where(lo), where((lo + hi) >> 1), where(hi)];
    const middle = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    let [i, j] = [lo, hi];
    while (i <= j) {
      while (where(i) < middle) i++;
      while (where(j) > middle) j--;
      if (i > j) break;
      const one = list[i];
      list[i++] = list[j];
      list[j--] = one;
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return;
  }
}

export class Everyone {
  readonly count: number;
  time = 0;
  course: Course = {
    at: [0, 0.18, -0.1],
    room: [1.02, 0.6, 0.85],
    sway: [0.42, 0.2, 0.4],
  };
  /** How far off a bird is before it joins (see `gather`). */
  away = 7;
  /** How many of them are here. */
  here: number;
  /** Whether to ask each bird where it is, for `near`, and not work it out. (It holds everything up: for film.) */
  exact = false;
  private where?: Float32Array<ArrayBuffer>;
  /** How many there were at each step of the last second: some are still leaving, or on their way. */
  private lately: number[] = [];
  /** Where the hand is, if there is one: how wide, how much of a fright, which way. */
  hand = {
    eye: [0, 0, 9] as V3,
    ray: [0, 0, -1] as V3,
    reach: 0,
    fright: 0,
    wind: [0, 0, 0] as V3,
  };

  private readonly home: Float32Array;
  private readonly orders: Float32Array<ArrayBuffer>;
  private program: WebGLProgram;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private states: WebGLBuffer[] = [];
  private nature: WebGLBuffer;
  private told: WebGLBuffer;
  private flight: WebGLVertexArrayObject[] = [];
  private feedback: WebGLTransformFeedback;
  /** The picture they are in, turned as one piece: about where, and how far. */
  turned = { about: [0, 0] as [number, number], by: 0 };

  /** When they were last asked for a picture. */
  private asked = -1e3;

  private turn = 0;
  private wet = 0;
  private drops = new Float32Array(DROPS * 4);
  private tones = new Float32Array(DROPS * 3);
  /** Who sits where in the picture there is: which bird, for each place in it. */
  private seated = new Uint32Array(0);
  private roll: () => number;
  private readonly lot: Float32Array;
  private readonly lots: Float32Array;

  constructor(
    private gl: GL,
    count = EVERYONE,
    seed = 11,
  ) {
    this.count = this.here = count;
    const roll = (this.roll = dice(seed));
    const state = new Float32Array(count * STATE);
    const nature = new Float32Array(count * NATURE);
    this.home = new Float32Array(count * 3);
    this.orders = new Float32Array(count * ORDERS);
    for (let i = 0; i < count; i++) {
      let x: number, y: number, z: number, d: number;
      do {
        x = roll() * 2 - 1;
        y = roll() * 2 - 1;
        z = roll() * 2 - 1;
        d = x * x + y * y + z * z;
      } while (d > 1);
      const out = d ** 0.1;
      // The first of them flies near the middle, at the front, where it can be followed.
      if (i === 0) [x, y, z] = [0.12, 0.1, -0.2];
      this.home.set([x * out, y * out, z * out], i * 3);
      const rate = 4.4 + 2 * roll();
      const size = 0.84 + 0.32 * roll();
      const [one, two] = [roll(), roll()];
      const keen = 3.2 + 2.6 * roll();
      // (And it is always one of those who stay: its lot is the smallest there is.)
      nature.set([x * out, y * out, z * out, i ? one : 0], i * NATURE);
      nature.set(
        [i ? rate : 4.6, i ? size : 1, i ? keen : 16, i ? two : 0],
        i * NATURE + 4,
      );
      const p = this.place(i, 0);
      state.set([...p, roll() * 6.283], i * STATE);
      state.set([1, 0, 0, 1], i * STATE + 8);
      state.set([0, 1, 0, 0], i * STATE + 12);
      this.orders.set(
        [0, 0, 0, 1, 1e9, -1e9, 0.02, -1e3, 0, 0, 0, 1],
        i * ORDERS,
      );
    }
    // Each has a number, its lot, that decides whether it is one of so many.
    this.lot = Float32Array.from({ length: count }, (_, i) => {
      const lot = nature[i * NATURE + 3] * 7.13 + nature[i * NATURE + 7] * 3.7;
      return lot - Math.floor(lot);
    });
    this.lots = this.lot.slice().sort();

    this.program = this.link();
    const buffer = (data: Float32Array<ArrayBuffer>, use: number) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, use);
      return b;
    };
    this.states = [
      buffer(state, gl.DYNAMIC_COPY),
      buffer(state, gl.DYNAMIC_COPY),
    ];
    this.nature = buffer(nature, gl.STATIC_DRAW);
    this.told = buffer(this.orders, gl.DYNAMIC_DRAW);
    this.feedback = gl.createTransformFeedback()!;
    this.flight = this.states.map((from) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      this.point(from, 0, 0, 0);
      return vao;
    });
    gl.bindVertexArray(null);
  }

  /** Tells a drawing or a flight where each bird's numbers are, from `first` on. */
  private point(
    state: WebGLBuffer,
    first: number,
    divisor: number,
    from: number,
  ) {
    const { gl } = this;
    const fours = (
      b: WebGLBuffer,
      stride: number,
      count: number,
      slot: number,
    ) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      for (let i = 0; i < count; i++) {
        gl.enableVertexAttribArray(slot + i);
        gl.vertexAttribPointer(
          slot + i,
          4,
          gl.FLOAT,
          false,
          stride * 4,
          (from * stride + i * 4) * 4,
        );
        gl.vertexAttribDivisor(slot + i, divisor);
      }
    };
    fours(state, STATE, 5, first);
    fours(this.nature, NATURE, 2, first + 5);
    fours(this.told, ORDERS, 3, first + 7);
  }

  /** How far they are from the size they had in the last picture to the one in this. */
  get sized() {
    return smooth(0, GROWS, this.time - this.asked);
  }

  /** For drawing: what each bird is up to now, one lot for each copy. */
  attach(first: number, from = 0) {
    this.point(this.states[this.turn], first, 1, from);
  }

  private link() {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, STEP],
      [gl.FRAGMENT_SHADER, NOTHING],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (
        !gl.getShaderParameter(shader, gl.COMPILE_STATUS) &&
        !gl.isContextLost()
      )
        throw new Error(`Everyone: ${gl.getShaderInfoLog(shader)}`);
      gl.attachShader(program, shader);
    }
    gl.transformFeedbackVaryings(
      program,
      ["oP", "oV", "oF", "oU", "oC"],
      gl.INTERLEAVED_ATTRIBS,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`Everyone: ${gl.getProgramInfoLog(program)}`);
    for (const name of [
      "uT",
      "uDt",
      "uAway",
      "uAt",
      "uRoom",
      "uSway",
      "uEye",
      "uRay",
      "uHand",
      "uWind",
      "uStay",
      "uTurned",
      "uPond",
      "uDrops",
      "uTones",
    ])
      this.at[name] = gl.getUniformLocation(program, name);
    return program;
  }

  /** Where a bird's place in the flock is, at a time. (See FOLDS.) */
  place(i: number, t: number): V3 {
    const { at, room, sway } = this.course;
    const { sin, cos } = Math;
    const h = this.home;
    const a = 0.34 * t;
    let x = h[i * 3] * cos(a) - h[i * 3 + 2] * sin(a);
    let y = h[i * 3 + 1];
    let z = h[i * 3] * sin(a) + h[i * 3 + 2] * cos(a);
    x += 0.52 * sin(2.1 * y + 0.83 * t) + 0.2 * sin(4.3 * z - 1.1 * t);
    y += 0.46 * sin(2.3 * z + 0.71 * t + 1) + 0.24 * sin(3.4 * x - 0.9 * t);
    z += 0.5 * sin(2 * x - 0.62 * t + 2) + 0.18 * sin(4.6 * y + 1.3 * t);
    y += 0.3 * sin(1.9 * x + 0.54 * t + 4);
    x += 0.22 * sin(3.1 * z + 0.77 * t);
    const b = 0.3 * sin(0.41 * t);
    [x, y] = [x * cos(b) - y * sin(b), x * sin(b) + y * cos(b)];
    const w = 0.5 * t;
    return [
      at[0] + room[0] * 0.78 * x + sway[0] * sin(w),
      at[1] + room[1] * 0.78 * y + sway[1] * sin(2 * w + 0.6),
      at[2] - room[2] * 0.78 * z - sway[2] * cos(w),
    ];
  }

  /** The number that exactly so many of them are below. */
  share(birds: number) {
    const { lots } = this;
    if (birds <= 0) return 0;
    if (birds >= lots.length) return 1.01;
    return (lots[birds - 1] + lots[birds]) / 2;
  }

  /** Which ones they are, the first so many. */
  first(birds: number) {
    const below = this.share(birds);
    return new Set(
      Array.from({ length: this.count }, (_, i) => i).filter(
        (i) => this.lot[i] < below,
      ),
    );
  }

  /** Those within so far of somewhere, near enough: for giving them feathers. */
  near(from: V3, within: number) {
    const close: number[] = [];
    if (this.exact) {
      const { gl } = this;
      const where = (this.where ??= new Float32Array(this.count * STATE));
      gl.bindBuffer(gl.COPY_READ_BUFFER, this.states[this.turn]);
      gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, where);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      for (let i = 0; i < this.count; i++) {
        const o = i * STATE;
        if (
          Math.hypot(
            where[o] - from[0],
            where[o + 1] - from[1],
            where[o + 2] - from[2],
          ) < within
        )
          close.push(i);
      }
      return close;
    }
    const { orders, time, lot, lately, here } = this;
    const [now, been, most] = [
      here,
      Math.min(here, ...lately),
      Math.max(here, ...lately.slice(-30)),
    ].map((n) => this.share(n));
    for (let i = 0; i < this.count; i++) {
      const o = i * ORDERS;
      // (Not those who aren't here, nor those who have only just been called, who are still a long way off.)
      if (lot[i] >= most || (lot[i] >= been && lot[i] < now)) continue;
      // (Nor those still on their way to join, nor those in a picture. But the
      // first is the one that is followed, and has to be seen setting off.)
      if (
        i > 0 &&
        (orders[o + 7] > time - 2 ||
          (orders[o + 5] > time && orders[o + 4] < time))
      )
        continue;
      const p = this.place(i, time);
      if (Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) < within)
        close.push(i);
    }
    return close;
  }

  /**
   * Into a picture (see picture.ts). The birds and the places are both halved,
   * by who is furthest left; then each half, by who is lowest; and so on down
   * to one bird, and one place. A picture with fewer places than there are of
   * us is made by the first so many, and the rest leave.
   */
  form(
    places: Float32Array,
    {
      spread = 1.1,
      from = [1.4, 0.4],
      scale = 1,
      offset = [0, 0],
      hurry = 0,
      foot,
      first,
      colour,
      keep = 0,
      round,
    }: Muster = {},
  ) {
    const { orders, roll, time } = this;
    const { sized } = this;
    for (let o = 0; o < orders.length; o += ORDERS)
      orders[o + 11] = mix(orders[o + 11], orders[o + 3], sized);
    this.asked = time;
    const n = places.length / PLACE;
    const below = this.share(n);
    const staying = this.seated.slice(0, keep);
    const settled = new Set(staying);
    const birds = Uint32Array.from({ length: this.count }, (_, i) => i).filter(
      (i) => this.lot[i] < below && !settled.has(i),
    );
    if (n < this.count)
      for (let i = 0; i < this.count; i++)
        if (this.lot[i] >= below)
          orders[i * ORDERS + 5] = Math.min(
            orders[i * ORDERS + 5],
            time + 0.3 * roll(),
          );
    const seats = Uint32Array.from({ length: n - keep }, (_, i) => keep + i);
    const there = new Float32Array(n * 2);
    let flat = there;
    const here = new Float32Array(this.count * 2);
    // Whose place it is that each goes to: its own, unless that is among the words.
    const whose = Uint32Array.from({ length: n }, (_, i) => i);
    const kept: number[] = [];
    if (foot) {
      const lost: number[] = [];
      for (let i = 0; i < n; i++) {
        const y = places[i * PLACE + 1] * scale + offset[1];
        (roll() < smooth(foot[0], foot[1], y) ? kept : lost).push(i);
      }
      if (kept.length)
        for (const i of lost) whose[i] = kept[Math.floor(roll() * kept.length)];
    }
    for (let i = 0; i < n; i++) {
      const room = whose[i] === i ? 0 : places[whose[i] * PLACE + 3] * 0.7;
      there[i * 2] =
        (places[whose[i] * PLACE] + (roll() - 0.5) * room) * scale + offset[0];
      there[i * 2 + 1] =
        (places[whose[i] * PLACE + 1] + (roll() - 0.5) * room) * scale +
        offset[1];
    }
    for (const i of birds) {
      const o = i * ORDERS;
      // Straight from one picture to the next, it is where it sits that counts.
      const sits = orders[o + 4] < time - 0.5 && orders[o + 5] > time;
      const p = sits ? [orders[o], orders[o + 1]] : this.place(i, time + 0.5);
      here[i * 2] = p[0];
      here[i * 2 + 1] = p[1];
    }
    if (round) {
      const polar = (list: Float32Array) => {
        for (let i = 0; i < list.length; i += 2) {
          const [a, b] = [list[i] - round[0], list[i + 1] - round[1]];
          list[i] = Math.atan2(a, -b);
          list[i + 1] = Math.hypot(a, b);
        }
      };
      flat = there.slice();
      polar(here);
      polar(there);
    }
    const halve = (lo: number, hi: number, axis: number) => {
      if (hi - lo < 2) return;
      const middle = (lo + hi) >> 1;
      split(birds, here, axis, lo, hi, middle);
      split(seats, there, axis, lo, hi, middle);
      halve(lo, middle, 1 - axis);
      halve(middle, hi, 1 - axis);
    };
    halve(0, birds.length, 0);
    this.wet = 0;
    this.seated = new Uint32Array(n);
    this.seated.set(staying);
    for (let k = 0; k < keep; k++) {
      const o = staying[k] * ORDERS;
      orders[o + 3] = places[k * PLACE + 2];
      orders[o + 6] = places[k * PLACE + 3] * scale;
      for (let c = 0; c < 3; c++)
        orders[o + 8 + c] = colour ? colour[c] : places[k * PLACE + 4 + c];
    }
    for (let k = 0; k < birds.length; k++) {
      const o = birds[k] * ORDERS;
      const x = flat[seats[k] * 2];
      const y = flat[seats[k] * 2 + 1];
      const s = whose[seats[k]];
      this.seated[seats[k]] = birds[k];
      const wait =
        (spread * Math.hypot(x - from[0], y - from[1])) / 2.6 + 0.28 * roll();
      orders[o] = x;
      orders[o + 1] = y;
      orders[o + 2] = 0;
      orders[o + 3] = places[s * PLACE + 2];
      orders[o + 4] =
        time +
        (birds[k]
          ? wait * (1 - hurry)
          : (first ?? (spread + 0.3) * (1 - hurry)));
      orders[o + 5] = 1e9;
      orders[o + 6] = places[s * PLACE + 3] * scale;
      for (let c = 0; c < 3; c++)
        orders[o + 8 + c] = colour ? colour[c] : places[s * PLACE + 4 + c];
    }
    this.tell();
  }

  /** Another colour for those in some of the places of the picture they are in. */
  tint(from: number, until: number, colour: V3) {
    for (let k = from; k < until; k++)
      this.orders.set(colour, this.seated[k] * ORDERS + 8);
    this.tell();
  }

  /**
   * On to a pond: every one of them on the water, seen from the shore, and none
   * of them moving until something falls on it.
   */
  pond(
    drops: Drop[],
    {
      spread = 1.2,
      from = [0, -0.6],
      colour = [0.52, 0.58, 0.74],
    }: Muster = {},
  ) {
    const { count: n, orders, roll } = this;
    const places = new Float32Array(n * PLACE);
    const [near, far] = [SHORE.near, SHORE.far];
    // Evenly over the water; so, seen from here, ever closer together.
    const deep = (k: number) =>
      SHORE.eye -
      Math.sqrt(mix((SHORE.eye - near) ** 2, (SHORE.eye - far) ** 2, k));
    const water = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // (Two numbers that never keep step, so that nobody is on top of anybody.)
      const z = deep((i + 0.5) / n);
      const across = ((i * 0.6180339887 + 0.02 * roll()) % 1) * 2 - 1;
      const seen = SHORE.eye / (SHORE.eye - z);
      water[i] = z;
      places.set(
        [
          across * 1.12,
          (SHORE.up - SHORE.slope * z) * seen,
          1.5,
          0.01,
          ...colour,
        ],
        i * PLACE,
      );
    }
    this.form(places, { spread, from });
    for (let k = 0; k < n; k++) {
      const o = this.seated[k] * ORDERS;
      const z = water[k];
      orders[o] = places[k * PLACE] / (SHORE.eye / (SHORE.eye - z));
      orders[o + 1] = SHORE.up - SHORE.slope * z;
      orders[o + 2] = z;
    }
    this.tell();
    this.wet = 1;
    this.drops.fill(0);
    drops.slice(0, DROPS).forEach(({ when, hard, at, colour: c }, i) => {
      this.drops.set([when, hard, ...at], i * 4);
      this.tones.set(c, i * 3);
    });
  }

  /** Out of it again, from one side to the other. */
  release({ spread = 0.8, from = [-1.4, -0.6] }: Muster = {}) {
    const { count: n, orders, roll, time } = this;
    for (let i = 0; i < n; i++) {
      const o = i * ORDERS;
      const wait =
        (spread * Math.hypot(orders[o] - from[0], orders[o + 1] - from[1])) /
          2.6 +
        0.2 * roll();
      orders[o + 5] = Math.min(orders[o + 5], time + wait);
    }
    this.tell();
  }

  /** From one bird to all of them: when each comes to join it, in seconds from now. */
  gather(when: (i: number, roll: number) => number) {
    const { orders, roll, time } = this;
    for (let i = 0; i < this.count; i++)
      orders[i * ORDERS + 7] = time + when(i, roll());
    this.tell();
  }

  private tell() {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.told);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.orders);
  }

  /** Moves everyone on by so many seconds. */
  step(dt: number) {
    const { gl, at, course, hand } = this;
    this.time += dt;
    this.lately.push(this.here);
    if (this.lately.length > 50) this.lately.shift();
    gl.useProgram(this.program);
    gl.uniform1f(at.uT, this.time);
    gl.uniform1f(at.uDt, dt);
    gl.uniform1f(at.uAway, this.away);
    gl.uniform3fv(at.uAt, course.at);
    gl.uniform3fv(at.uRoom, course.room);
    gl.uniform3fv(at.uSway, course.sway);
    gl.uniform3fv(at.uEye, hand.eye);
    gl.uniform3fv(at.uRay, hand.ray);
    gl.uniform2f(at.uHand, hand.reach, hand.fright);
    gl.uniform3fv(at.uWind, hand.wind);
    gl.uniform1f(at.uStay, this.share(this.here));
    const { about, by } = this.turned;
    gl.uniform4f(at.uTurned, about[0], about[1], Math.cos(by), Math.sin(by));
    gl.uniform1f(at.uPond, this.wet);
    gl.uniform4fv(at.uDrops, this.drops);
    gl.uniform3fv(at.uTones, this.tones);
    gl.bindVertexArray(this.flight[this.turn]);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, this.feedback);
    gl.bindBufferBase(
      gl.TRANSFORM_FEEDBACK_BUFFER,
      0,
      this.states[1 - this.turn],
    );
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.bindVertexArray(null);
    this.turn = 1 - this.turn;
  }

  delete() {
    const { gl } = this;
    gl.deleteProgram(this.program);
    for (const b of [...this.states, this.nature, this.told])
      gl.deleteBuffer(b);
    for (const v of this.flight) gl.deleteVertexArray(v);
    gl.deleteTransformFeedback(this.feedback);
  }
}
