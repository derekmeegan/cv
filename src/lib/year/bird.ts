import type { GL } from "@/lib/fledge/gl";

/**
 * One starling, three times: feather by feather, for the one that comes close;
 * in forty triangles, for those it flies among; and in eighteen, for the
 * thousands far enough off that nobody could tell.
 *
 * All are cut out flat and folded into shape on the graphics card, by the same
 * wingbeat, so that any can stand in for another. Everything is in body
 * lengths: how far ahead, how far out along the arm (shoulder to wrist) and then
 * along the hand (wrist to tip), and which side.
 */

/** Shoulder to wrist, and wrist to tip. */
const ARM = 0.42;
const HAND = 0.64;

/** Numbers for each corner: ahead, arm, hand, side; out, up, shade, how far along. */
const FLOATS = 8;

/** In `arm`, for corners of the body: it goes round, and does not flap. */
const BODY = 9;

/** Where a corner of the bird is, given how it is holding its wings. */
export const WING = `
const float ARM = ${ARM};
const float HAND = ${HAND};
struct Pose { float arm; float hand; float tuck; float lag; };
Pose pose(float phase, float flap) {
  float beat = phase - .35 * sin(phase);
  Pose w;
  w.arm = mix(.2, .12 + .8 * sin(beat), flap);
  w.hand = mix(-.06, -.1 + .88 * sin(beat - .9), flap);
  w.tuck = 1. - .28 * flap * max(0., cos(beat - .3));
  w.lag = flap * cos(beat - .5);
  return w;
}
/** (ahead, out, up), before it is turned to face the way it is going. */
vec3 shaped(vec4 c, vec4 e, Pose w) {
  if (c.y > 5.) {
    float a = c.z * 6.2831853;
    return vec3(c.x, cos(a) * e.x, sin(a) * e.x * 1.04 + e.y);
  }
  float reach = ARM * c.y, tip = HAND * c.z * w.tuck;
  float out_ = e.x + reach * cos(w.arm) + tip * cos(w.hand);
  float up = e.y + .03 * step(.001, c.y + c.z) + reach * sin(w.arm) + tip * sin(w.hand);
  // The back edge trails: it is pushed up on the way down, and down on the way up.
  float back = clamp(.16 - c.x, 0., .5);
  up += back * back * w.lag * (.55 + .8 * c.z) * step(.001, c.y + c.z);
  return vec3(c.x - .12 * c.z - .2 * c.z * (1. - w.tuck), c.w * out_, up);
}`;

/* --- the plain ones --------------------------------------------------------- */

type Corner = [
  ahead: number,
  arm: number,
  hand: number,
  side: number,
  out: number,
  up?: number,
  shade?: number,
  along?: number,
];

class Cutting {
  readonly data: number[] = [];

  corner([ahead, arm, hand, side, out, up = 0, shade = 0, along = 0]: Corner) {
    this.data.push(ahead, arm, hand, side, out, up, shade, along);
  }

  triangle(a: Corner, b: Corner, c: Corner) {
    this.corner(a);
    this.corner(b);
    this.corner(c);
  }

  /** The body: rings of so many sides, from beak to rump. */
  spindle(
    rings: [ahead: number, radius: number, up: number, shade: number][],
    sides: number,
  ) {
    for (let r = 0; r + 1 < rings.length; r++)
      for (let k = 0; k < sides; k++) {
        const at = (ring: number, around: number): Corner => {
          const [ahead, radius, up, shade] = rings[ring];
          return [ahead, BODY, around / sides, 1, radius, up, shade, 0];
        };
        this.triangle(at(r, k), at(r, k + 1), at(r + 1, k));
        this.triangle(at(r + 1, k), at(r, k + 1), at(r + 1, k + 1));
      }
  }
}

/** The far one: two bends to a wing, and a body with four sides. */
function far() {
  const cut = new Cutting();
  for (const s of [-1, 1]) {
    const front: Corner = [0.24, 0, 0, s, 0.04];
    const back: Corner = [-0.17, 0, 0, s, 0.04];
    const wrist: Corner = [0.27, 1, 0.1, s, 0];
    const trail: Corner = [-0.19, 1, 0.2, s, 0];
    const tip: Corner = [-0.1, 1, 1, s, 0];
    cut.triangle(front, wrist, back);
    cut.triangle(back, wrist, trail);
    cut.triangle(wrist, tip, trail);
    const nose: Corner = [0.5, 0, 0, s, 0];
    const side: Corner = [0.14, 0, 0, s, 0.115];
    const rump: Corner = [-0.32, 0, 0, s, 0.045];
    const tail: Corner = [-0.56, 0, 0, s, 0.12];
    const spine: Corner = [0.1, 0, 0, 1, 0, 0.1];
    const keel: Corner = [0.1, 0, 0, 1, 0, -0.1];
    cut.triangle(nose, side, spine);
    cut.triangle(nose, side, keel);
    cut.triangle(spine, side, rump);
    cut.triangle(keel, side, rump);
    cut.triangle(rump, tail, [-0.56, 0, 0, 1, 0]);
  }
  return cut;
}

function plain() {
  const cut = new Cutting();
  for (const s of [-1, 1]) {
    const front: Corner = [0.21, 0, 0, s, 0.06];
    const back: Corner = [-0.16, 0, 0, s, 0.06];
    const wrist: Corner = [0.27, 1, 0, s, 0];
    const elbow: Corner = [-0.17, 0.9, 0, s, 0];
    const tip: Corner = [-0.12, 1, 1, s, 0];
    const mid: Corner = [0.17, 1, 0.5, s, 0];
    const trail: Corner = [-0.2, 1, 0.55, s, 0];
    cut.triangle(front, wrist, back);
    cut.triangle(back, wrist, elbow);
    cut.triangle(wrist, mid, elbow);
    cut.triangle(elbow, mid, trail);
    cut.triangle(mid, tip, trail);
  }
  const tail = (ahead: number, side: number, out: number): Corner => [
    ahead,
    0,
    0,
    side,
    out,
  ];
  cut.triangle(
    tail(-0.16, 1, 0.05),
    tail(-0.56, 1, 0.12),
    tail(-0.16, -1, 0.05),
  );
  cut.triangle(
    tail(-0.16, -1, 0.05),
    tail(-0.56, 1, 0.12),
    tail(-0.56, -1, 0.12),
  );
  cut.spindle(
    [
      [0.5, 0.012, 0.01, 0],
      [0.33, 0.092, 0.012, 0],
      [0.02, 0.118, 0, 0],
      [-0.32, 0.03, 0, 0],
    ],
    5,
  );
  return cut;
}

/* --- the one with feathers -------------------------------------------------- */

/** Somewhere on the wing laid flat: how far ahead, and how far out. */
type Flat = [ahead: number, out: number];

/**
 * One feather, from where it grows to its tip: a blade, a little wider on the
 * side away from the wind, with the light along its shaft.
 */
function feather(
  cut: Cutting,
  side: number,
  from: Flat,
  to: Flat,
  width: number,
  up: number,
  shade: number,
  wing: boolean,
) {
  const PARTS = 7;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const long = Math.hypot(dx, dy);
  // Along the wing for a wing feather; straight out to the side for the tail's.
  const place = (t: number, across: number, tone: number): Corner => {
    // Curved, a little, toward the tail.
    const bend = (wing ? 0.07 : 0.0) * long * Math.sin(Math.PI * t);
    const ahead = from[0] + dx * t - (dy / long) * across + bend * 0.6;
    const out = from[1] + dy * t + (dx / long) * across + bend * 0.5;
    const lift = up + (across === 0 ? 0.004 : 0);
    if (!wing) return [ahead, 0, 0, side, out, lift, tone, t];
    const arm = Math.min(1, Math.max(0, out / ARM));
    const hand = Math.max(0, (out - ARM) / HAND);
    // (The sweep of the hand is put back by the shader.)
    return [
      ahead + 0.12 * hand,
      arm,
      hand,
      side,
      0.05 * (1 - hand),
      lift,
      tone,
      t,
    ];
  };
  const half = (t: number) => {
    const root = Math.min(1, 0.35 + t * 2.6);
    const end = Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2));
    return width * root * (t > 0.55 ? end : 1);
  };
  for (let i = 0; i < PARTS; i++) {
    const a = i / PARTS;
    const b = (i + 1) / PARTS;
    for (const [lead, tone] of [
      [0.42, -0.025],
      [-0.58, -0.06],
    ]) {
      const a0 = place(a, 0, shade + 0.03);
      const b0 = place(b, 0, shade + 0.03);
      const a1 = place(a, half(a) * lead * 2, shade + tone);
      const b1 = place(b, half(b) * lead * 2, shade + tone);
      cut.triangle(a0, b0, a1);
      cut.triangle(a1, b0, b1);
    }
  }
}

function feathered() {
  const cut = new Cutting();
  for (const s of [-1, 1]) {
    // The hand's nine, the longest at the tip: they are what the wing ends in.
    const NINE = 9;
    for (let i = 0; i < NINE; i++) {
      const t = i / (NINE - 1);
      const angle = 1.42 - 1.16 * t ** 0.82;
      const long = 0.27 + 0.3 * t ** 0.9;
      const from: Flat = [0.13 + 0.055 * t, 0.4 + 0.13 * t];
      const to: Flat = [
        from[0] - Math.sin(angle) * long,
        from[1] + Math.cos(angle) * long,
      ];
      feather(
        cut,
        s,
        from,
        to,
        0.034,
        0.002 + i * 0.0012,
        0.02 * (i % 2),
        true,
      );
    }
    // The arm's ten, shorter and squarer, back toward the body.
    const TEN = 10;
    for (let i = 0; i < TEN; i++) {
      const t = i / (TEN - 1);
      const from: Flat = [0.1, 0.41 - 0.38 * t];
      const to: Flat = [-0.16 - 0.035 * Math.sin(t * 2.6), 0.45 - 0.4 * t];
      feather(cut, s, from, to, 0.03, -0.0005 * i, 0.02 * (i % 2), true);
    }
    // And over the roots of those, shorter ones; and over theirs, shorter still.
    for (const [row, long, ahead, tone] of [
      [15, 0.17, 0.15, 0.035],
      [17, 0.1, 0.2, 0.06],
    ])
      for (let i = 0; i < row; i++) {
        const t = i / (row - 1);
        const out = 0.03 + 0.55 * t;
        const lean = Math.max(0, t - 0.55) * 1.5;
        const front =
          ahead + 0.05 * Math.sin(Math.min(1, t * 1.35) * 2.4) - lean * 0.06;
        feather(
          cut,
          s,
          [front, out],
          [front - long * Math.cos(lean), out + long * Math.sin(lean) + 0.012],
          0.024,
          0.012 + (row === 17 ? 0.007 : 0),
          tone + 0.018 * (i % 2),
          true,
        );
      }
    // The front of the wing, which is smooth.
    const edge = (
      ahead: number,
      out: number,
      up: number,
      tone: number,
    ): Corner => {
      const arm = Math.min(1, out / ARM);
      const hand = Math.max(0, (out - ARM) / HAND);
      return [
        ahead + 0.12 * hand,
        arm,
        hand,
        s,
        0.05 * (1 - hand),
        up,
        tone,
        0,
      ];
    };
    const LEAD: [Flat, number][] = [
      [[0.205, 0], 0.13],
      [[0.235, 0.14], 0.1],
      [[0.262, 0.28], 0.085],
      [[0.275, 0.4], 0.08],
      [[0.255, 0.5], 0.06],
      [[0.215, 0.6], 0.035],
      [[0.16, 0.7], 0.012],
    ];
    for (let i = 0; i + 1 < LEAD.length; i++) {
      const [[a, ao], ad] = LEAD[i];
      const [[b, bo], bd] = LEAD[i + 1];
      const p = [edge(a, ao, 0.004, 0.03), edge(b, bo, 0.004, 0.03)];
      const q = [
        edge(a - ad * 0.5, ao, 0.024, 0.09),
        edge(b - bd * 0.5, bo, 0.024, 0.09),
      ];
      const r = [edge(a - ad, ao, 0.018, 0.05), edge(b - bd, bo, 0.018, 0.05)];
      cut.triangle(p[0], p[1], q[0]);
      cut.triangle(q[0], p[1], q[1]);
      cut.triangle(q[0], q[1], r[0]);
      cut.triangle(r[0], q[1], r[1]);
    }
  }
  // The tail: twelve, short and square, a little open.
  for (let i = 0; i < 12; i++) {
    const k = (i - 5.5) / 5.5;
    const s = k < 0 ? -1 : 1;
    const o = Math.abs(k);
    feather(
      cut,
      s,
      [-0.2, 0.028 * o],
      [-0.535 + 0.02 * (1 - o), 0.125 * o],
      0.021,
      0.012 - 0.012 * o,
      0.018 * (i % 2),
      false,
    );
  }
  cut.spindle(
    [
      [0.545, 0.002, 0.012, 0.1],
      [0.5, 0.012, 0.014, 0.1],
      [0.452, 0.021, 0.018, 0.09],
      [0.43, 0.036, 0.022, 0.0],
      [0.395, 0.058, 0.028, 0.02],
      [0.345, 0.072, 0.03, 0.05],
      [0.29, 0.078, 0.024, 0.05],
      [0.22, 0.092, 0.012, 0.03],
      [0.12, 0.112, 0.002, 0.03],
      [0.0, 0.118, -0.004, 0.03],
      [-0.12, 0.1, 0, 0.02],
      [-0.23, 0.066, 0.006, 0.01],
      [-0.33, 0.036, 0.008, 0],
      [-0.4, 0.004, 0.008, 0],
    ],
    18,
  );
  return cut;
}

/** One, ready to be drawn: every corner once, and which three make each triangle. */
export function cutting(gl: GL, kind: "far" | "plain" | "feathered") {
  const { data } = { far, plain, feathered }[kind]();
  const known = new Map<string, number>();
  const corners: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < data.length; i += FLOATS) {
    const corner = data.slice(i, i + FLOATS);
    const key = corner.map((v) => v.toFixed(5)).join();
    let at = known.get(key);
    if (at === undefined) {
      at = known.size;
      known.set(key, at);
      corners.push(...corner);
    }
    index.push(at);
  }
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  const order = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint16Array(index),
    gl.STATIC_DRAW,
  );
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
  return { buffer, order, count: index.length };
}
export type Cut = ReturnType<typeof cutting>;
