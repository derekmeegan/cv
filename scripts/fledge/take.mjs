// The flight in the film: the whole of the way, but in under a minute, and all
// in one go. One bird, and one camera that never loses it.
//
// The game takes two minutes and more to fly, so this is the same world flown
// by someone in more of a hurry: fast where it is high, over the page and the
// bay, and slower where there is something to go between. Everything here is
// said in beats, at 96 to the minute, so that it all comes on one.

export const BEAT = 60 / 96;

/** How far along it is by when. */
const ALONG = [
  [0, 0],
  [2, 4],
  [4, 50],
  [6, 150],
  [8, 310],
  [14, 900],
  [20, 1530],
  [25, 2110],
  [28, 2370],
  [34, 2700],
  [40, 2980],
  [43, 3190],
  [48, 3560],
  [54, 4440],
  [60, 5230],
  [62, 5440],
  [70, 6060],
  [74, 6330],
];
/** When it goes up and away. */
export const LAST = 69;

/** And where that is: across, by how far along (the first is where it sat). */
const ACROSS = [
  [0, null],
  [170, 40],
  [420, -56],
  [900, -90],
  [1200, -50],
  [1530, -110],
  [1850, -108],
  [2060, -36],
  [2204, 0],
  [2370, 6],
  [2540, 50],
  [2720, -34],
  [2960, 0],
  [3330, 46],
  [3519, 126],
  [3720, 186],
  [4000, 205],
  [4440, 132],
  [4860, 132],
  [5250, 240],
  [5400, 283],
  [5640, 290],
  [6050, 220],
  [6400, 180],
];
/** And up. */
const UP = [
  [0, 30],
  [150, 60],
  [310, 84],
  [600, 88],
  [900, 32],
  [1060, 40],
  [1230, 74],
  [1530, 38],
  [1640, 54],
  [1850, 84],
  [2060, 100],
  [2204, 82],
  [2370, 46],
  [2540, 50],
  [2720, 52],
  [2960, 34],
  [3190, 10],
  [3400, 4.6],
  [3560, 7],
  [3800, 46],
  [4100, 92],
  [4440, 96],
  [4800, 58],
  [5150, 18],
  [5400, 20],
  [5520, 38],
  [5800, 118],
  [6060, 172],
  [6400, 200],
];

/** The beats the gates are on, and how big they are. */
const GATES = [
  [8, 17],
  [14, 15],
  [20, 15],
  [28, 12],
  [43, 13],
  [54, 20],
];

/** Lights to catch: from which beat, how many, and how far apart. */
const LIGHTS = [
  [9, 6, 0.25],
  [11.5, 6, 0.25],
  [15.5, 8, 0.25],
  [18, 4, 0.25],
  [21.5, 6, 0.25],
  [24, 8, 0.25],
  [29.5, 4, 0.5],
  [32, 8, 0.25],
  [35, 6, 0.5],
  [38.5, 4, 0.25],
  [44.5, 8, 0.25],
  [47.5, 6, 0.25],
  [50, 8, 0.25],
  [55.5, 6, 0.25],
  [58, 6, 0.25],
  [63, 8, 0.25],
  [66, 4, 0.25],
];

/**
 * The camera, by the beat: how far round the bird it is from being behind it,
 * how far it looks down (both in degrees), how far off it is, and where in the
 * picture it keeps the bird (from the middle, in halves of its height).
 */
const CAMERA = [
  [5.9, 0, 15, 12, 0, -0.3],
  [8, 0, 15, 12, 0, -0.3],
  [11, 24, 14, 10, 0.2, -0.24],
  [14, 0, 12, 11, 0, -0.26],
  [17, -28, 10, 9, -0.2, -0.2],
  [20, 0, 9, 11, 0, -0.26],
  [24, 14, 12, 10, 0.14, -0.24],
  [28, 6, 5, 10, 0.05, -0.24],
  [31.5, 30, 4, 5.6, 0.28, -0.12],
  [35, 4, 4, 7.5, 0.05, -0.2],
  [38, -16, 3, 8, -0.16, -0.2],
  [41, -4, 5, 10.5, -0.04, -0.26],
  [43, 8, 4, 10, 0.05, -0.26],
  [47, 54, 1, 7, 0.24, -0.1],
  [49, 40, 2, 7, 0.24, -0.12],
  [52, 34, 3, 7, 0.3, -0.14],
  [54, 22, 3, 7.5, 0.2, -0.16],
  [57, -16, 3, 8, -0.2, -0.16],
  [61, 0, -1, 9, 0, -0.22],
  [64.5, 34, -3, 6.4, 0.3, -0.04],
  [68, 6, 0, 8.5, 0.04, -0.1],
  [74, 0, 1, 9, 0, -0.1],
];

export const TAKE = { BEAT, ALONG, ACROSS, UP, GATES, LIGHTS, CAMERA };

/** Runs in the page: has the flight go this way, and be watched like this. */
export function choreograph(take) {
  const { flight, math } = window.__fledge;
  const { add, clamp, cross, curve, ease, smooth, unit } = math;
  const start = flight.at[0];
  const beats = (keys, k) => curve(keys.map((b) => [b[0] * take.BEAT, b[k]]));
  const z = beats(take.ALONG, 1);
  const x = curve(take.ACROSS.map(([at, v]) => [at, v ?? start]));
  const y = curve(take.UP);
  const P = (t) => {
    const at = z(Math.max(t, 0));
    return [x(at), y(at) * smooth(0, 3.4, t), -at];
  };
  const rate = (t, h) => {
    const [a, b] = [P(t - h), P(t + h)];
    return a.map((v, i) => (b[i] - v) / (t < h ? t + h : 2 * h));
  };

  const course = flight.course;
  course.x = (at) => x(-at);
  course.y = (at) => y(-at);
  course.gates.forEach((gate, i) => {
    const [beat, size] = take.GATES[i];
    gate.at = P(beat * take.BEAT);
    gate.size = size;
  });
  const leg = (t) =>
    take.GATES.filter(([beat]) => beat * take.BEAT <= t).length;
  course.motes = take.LIGHTS.flatMap(([from, many, apart]) =>
    Array.from({ length: many }, (_, i) => {
      const t = (from + i * apart) * take.BEAT;
      return { at: P(t), taken: false, since: 0, leg: leg(t) };
    }),
  );
  // Only the one.
  flight.join = () => {};
  // What flies off a light keeps up with it, fast as it is.
  const { take: caught } = Object.getPrototypeOf(flight);
  flight.take = function (mote) {
    const before = this.bits.length;
    caught.call(this, mote);
    Object.assign(this.bits.at(-1), { size: 1, lasts: 0.24 });
    for (const bit of this.bits.slice(before))
      bit.going = [
        bit.going[0] + this.vx,
        bit.going[1] + this.vy,
        ((bit.going[2] + this.speed) * 40) / this.speed - this.speed,
      ];
  };

  const { move, pose, spread } = Object.getPrototypeOf(flight);
  flight.move = function (dt, off, wish) {
    if (this.going) return move.call(this, dt, off, wish);
    this.burst = Math.max(0, this.burst - dt * 1.1);
    this.at = P(this.time);
    const v = rate(this.time, 1 / 60);
    [this.vx, this.vy] = v;
    this.speed = -v[2];
    this.rush = 0.32 * smooth(80, 240, this.speed);
  };
  flight.pose = function (dt, off) {
    pose.call(this, dt, off);
    if (this.going) return;
    // It leans as hard as it is turning.
    const h = 0.3;
    const pull =
      (P(this.time + h)[0] - 2 * P(this.time)[0] + P(this.time - h)[0]) /
      h ** 2;
    this.bank = clamp(Math.atan(pull / 46), -1.2, 1.2) * smooth(0.5, 1, off);
  };
  // What a gate lets go is never behind whoever let it go.
  flight.spread = function (dt) {
    spread.call(this, dt);
    this.waves.forEach((wave, i) => {
      if (wave.since < 0 || wave.since > 5) return;
      const past = -this.at[2] - z(take.GATES[i][0] * take.BEAT);
      wave.radius += Math.max(0, past) * 1.05;
    });
  };

  const [round, down, back, side, high] = [1, 2, 3, 4, 5].map((k) =>
    beats(take.CAMERA, k),
  );
  flight.follow = function (dt) {
    const t = this.time;
    // Which way it is going, by and large.
    const [a, b] = [P(t - 0.35), P(t + 0.55)];
    const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const turn = Math.atan2(way[0], -way[2]) * 0.6 + (round(t) * Math.PI) / 180;
    const tilt = Math.asin(way[1]) * 0.62 - (down(t) * Math.PI) / 180;
    const ahead = [
      Math.sin(turn) * Math.cos(tilt),
      Math.sin(tilt),
      -Math.cos(turn) * Math.cos(tilt),
    ];
    const right = unit(cross(ahead, [0, 1, 0]));
    const top = cross(right, ahead);
    this.fov +=
      (this.view(this.rush * 0.8 + this.burst * 0.5) - this.fov) * ease(3, dt);
    this.roll += (this.bank * 0.17 - this.roll) * ease(4, dt);
    const away = back(t);
    const wide = Math.tan(this.fov / 2) * away;
    let eye = add(this.at, ahead, -away);
    eye = add(eye, right, -side(t) * wide);
    eye = add(eye, top, -high(t) * wide);
    eye[1] = Math.max(eye[1], -1.2);
    return { eye, look: add(eye, ahead, 50) };
  };
}
