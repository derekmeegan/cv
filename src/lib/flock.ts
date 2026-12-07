/**
 * The flock on /birds: where each bird is, which way it faces, and what it
 * has decided to do next. Nothing here draws (see components/birds/draw.ts).
 *
 * The picture it is after: forty to eighty birds going round and round in a
 * loose figure eight, never quite together, some circling the others,
 * with a wire or two to sit on. Groups come down to the wire and go back up,
 * a few break off on a circuit of their own, and now and then everyone on
 * the wire leaves at once and the whole flock flies as one.
 *
 * Space: x to the right, y up the screen, z away from you, in units of half
 * the window's shorter side. Things shrink with z, and the view looks up:
 * "up" for a bird leans away from you (UP below), so the flock is seen from
 * a little underneath, and whatever is higher on the screen is nearer.
 *
 * How they fly: each group follows a leader that is never drawn, a point
 * going round its course at a steady speed. A bird aims for where the leader
 * was a moment ago (its own delay) plus its own place beside it, and steers
 * there with a limited push, so it overshoots, cuts corners and catches up.
 * The places are kept in the world's directions, not the flock's: through a
 * turn every bird flies the same curve a little apart, as pigeons do, and the
 * flock changes shape as it comes round. "Sync" closes the delays up (0: a
 * strung-out stream, each bird turning where the one before it turned; 1:
 * everyone turning in the same instant) and stills the wandering.
 */

const TAU = Math.PI * 2;

/* --- the numbers to play with --------------------------------------------- */

/** Seconds for one trip round the figure eight. */
const LAP = 18;
/** How many birds: this many per pixel of the window's size, within limits. */
const BIRDS_PER_PIXEL = 0.06;
const FEWEST = 40;
const MOST = 80;
/** The most of the flock that will sit at one time. */
const MOST_SITTING = 0.5;
/** How far the delays stretch, in seconds, for sixty birds: loose and tight. */
const STRUNG_OUT = 2.6;
const CLOSED_UP = 0.3;
/** The flock's size (half-extents, for sixty birds): across, up, in depth. */
const ROOM = { x: 0.52, y: 0.27, z: 0.4 };
/** The camera's distance, which sets how fast things shrink with depth. */
export const FOCAL = 3.2;
/** How far up the view looks (35°). */
const LOOK_UP = 0.61;

/* -------------------------------------------------------------------------- */

const UP_Y = Math.cos(LOOK_UP);
const UP_Z = Math.sin(LOOK_UP);

/** The leader's time step, and how many of its steps are remembered. */
const STEP = 1 / 60;
const KEPT = 512;

export const scaleAt = (z: number) => FOCAL / (FOCAL + z);

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A small seeded generator, so one seed is always the same flight. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Something that wanders smoothly between about -1 and 1 and never repeats. */
function wanderer(rand: () => number, period: number) {
  const f1 = TAU / period;
  const f2 = TAU / (period * 0.618);
  const f3 = TAU / (period * 1.37);
  const p1 = rand() * TAU;
  const p2 = rand() * TAU;
  const p3 = rand() * TAU;
  return (t: number) =>
    (Math.sin(f1 * t + p1) +
      0.6 * Math.sin(f2 * t + p2) +
      0.4 * Math.sin(f3 * t + p3)) /
    2;
}

interface Vec {
  x: number;
  y: number;
  z: number;
}

/** A place and the velocity through it. */
interface Mark extends Vec {
  vx: number;
  vy: number;
  vz: number;
}

/** Where a leader has been: what the birds behind it steer by. */
class Trail {
  private data = new Float32Array(KEPT * 6);
  private head = 0;
  private count = 0;
  /** The time of the newest mark. */
  time = 0;

  get empty() {
    return this.count === 0;
  }

  push(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    this.head = (this.head + 1) % KEPT;
    const d = this.data;
    const i = this.head * 6;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = z;
    d[i + 3] = vx;
    d[i + 4] = vy;
    d[i + 5] = vz;
    if (this.count < KEPT) this.count++;
  }

  /** The newest mark. */
  newest(out: Mark) {
    this.at(this.time, out);
  }

  /** Where the leader was at a time. */
  at(time: number, out: Mark) {
    const d = this.data;
    const age = (this.time - time) / STEP;
    if (age <= 0 || this.count < 2) {
      // Later than the newest mark: straight on from it.
      const i = this.head * 6;
      const dt = this.count < 2 ? 0 : time - this.time;
      out.x = d[i] + d[i + 3] * dt;
      out.y = d[i + 1] + d[i + 4] * dt;
      out.z = d[i + 2] + d[i + 5] * dt;
      out.vx = d[i + 3];
      out.vy = d[i + 4];
      out.vz = d[i + 5];
      return;
    }
    const a = Math.min(age, this.count - 1.001);
    const k = Math.floor(a);
    const f = a - k;
    const i0 = ((this.head - k + KEPT) % KEPT) * 6;
    const i1 = ((this.head - k - 1 + 2 * KEPT) % KEPT) * 6;
    out.x = mix(d[i0], d[i1], f);
    out.y = mix(d[i0 + 1], d[i1 + 1], f);
    out.z = mix(d[i0 + 2], d[i1 + 2], f);
    out.vx = mix(d[i0 + 3], d[i1 + 3], f);
    out.vy = mix(d[i0 + 4], d[i1 + 4], f);
    out.vz = mix(d[i0 + 5], d[i1 + 5], f);
  }
}

/** A circuit of its own, for a few birds that have left the flock. */
interface Circuit {
  /** The centre, and where it is slowly heading. */
  c: Vec;
  home: Vec;
  r: number;
  /** Two directions across the circle: the way it set off, and inward. */
  a: Vec;
  n: Vec;
  angle: number;
  wobble: number;
  until: number;
}

interface Group {
  trail: Trail;
  /** How many are flying with it, and that number eased. */
  n: number;
  eased: number;
  circuit: Circuit | null;
}

/** The figure eight, as it is laid out on the screen. */
interface Course {
  cx: number;
  cy: number;
  /** Half its length and half its width. */
  a: number;
  b: number;
  /** Lying down on a wide screen (0), standing up on a tall one (π/2). */
  lean: number;
  /** How far it rocks from that. */
  rock: number;
  /** Half its height on the screen, and the depth that goes with it. */
  half: number;
  deep: number;
}

export interface Slot {
  x: number;
  y: number;
  z: number;
  /** How far along the wire, 0 to 1. */
  u: number;
  bird: Bird | null;
}

/** A wire to sit on. It is a parabola on the screen, at one depth. */
export interface Wire {
  z: number;
  /** Its ends and its sag, in screen units (what is drawn). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sag: number;
  slots: Slot[];
}

export interface Bird {
  mode: "fly" | "land" | "perch";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Unit vectors: the way it points, and the way its back faces. */
  fx: number;
  fy: number;
  fz: number;
  ux: number;
  uy: number;
  uz: number;
  /** Its size beside the others: about 1. */
  size: number;
  /** The wingbeat: where in the stroke, beats a second, how hard (0 glides). */
  beat: number;
  rate: number;
  flap: number;
  glideUntil: number;
  /** The extra effort of getting off the wire: 1, fading to 0. */
  lift: number;
  /** Braking to land: 0 in level flight, toward 1 over the wire. */
  flare: number;

  /* its place in its group */
  group: Group;
  /** Its delay behind the leader, as a share of the group's. */
  lag: number;
  /** Its place beside the leader, inside a ball of radius 1. */
  hx: number;
  hy: number;
  hz: number;
  /** It drifts about that place, and may circle it. */
  roam: number[];
  orbit: number;
  orbitRate: number;
  orbitAngle: number;
  orbitTilt: number;
  /** Another bird whose place it shares, the two going round each other. */
  partner: Bird | null;
  moveAt: number;
  /** When it last took to the air. */
  upSince: number;

  /* the wire */
  wire: number;
  slot: number;
  /** Which way it faces sitting: 1 right, -1 left. */
  face: number;
  /** When to peel off for the wire, and when to leave it (0: not planned). */
  landAt: number;
  leaveAt: number;
  joining: Group | null;
  /** When it sat down. */
  since: number;
  /** Wings folding after landing: 0 open, 1 put away. */
  fold: number;
  /** Sidestepping along the wire: 0 to 1, and where from. */
  hop: number;
  hopX: number;
  hopY: number;
}

interface Swerve {
  from: number;
  lasts: number;
  x: number;
  y: number;
  z: number;
}

/** A full turn on the spot, part way round the course. */
interface Wheel {
  r: number;
  angle: number;
  t: Vec;
  n: Vec;
}

const mark = (): Mark => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });

export class Flock {
  time = 0;
  birds: Bird[] = [];
  wires: Wire[] = [];
  /** Pixels to a unit, and half the window in units. */
  unit = 1;
  hx = 1;
  hy = 1;
  /** A bird's length in units, at depth 0. */
  body = 0.027;
  /** 0: every bird for itself. 1: one mind. */
  sync = 0.6;

  private rand: () => number;
  private course: Course;
  private cruise = 0.4;
  private main: Group;
  private bands: Group[] = [];

  /* the leader of the main flock */
  private theta = 0;
  private wheel: Wheel | null = null;
  private swerves: Swerve[] = [];
  private drift: Record<
    "lean" | "a" | "b" | "x" | "y" | "depth",
    (t: number) => number
  >;

  /* what happens next, and when */
  private syncGoal = 0.6;
  private plan = {
    mood: 0,
    swerve: 0,
    wheel: 0,
    glide: 0,
    land: 0,
    rise: 0,
    flush: 0,
    split: 0,
    together: 0,
  };

  private m1 = mark();
  private m2 = mark();
  private v1: Vec = { x: 0, y: 0, z: 0 };
  private v2: Vec = { x: 0, y: 0, z: 0 };

  constructor(seed: number, width: number, height: number) {
    const rand = (this.rand = seeded(seed));
    this.drift = {
      lean: wanderer(rand, 47),
      a: wanderer(rand, 39),
      b: wanderer(rand, 31),
      x: wanderer(rand, 53),
      y: wanderer(rand, 43),
      depth: wanderer(rand, 37),
    };
    this.main = { trail: new Trail(), n: 0, eased: 0, circuit: null };
    this.theta = rand() * TAU;
    this.measure(width, height);
    this.hang();

    // The leader has already been flying for as long as is remembered.
    this.main.trail.time = -KEPT * STEP;
    this.lead(this.main, 0);

    const count = clamp(
      Math.round(Math.sqrt(width * height) * BIRDS_PER_PIXEL),
      FEWEST,
      MOST,
    );
    for (let i = 0; i < count; i++) this.birds.push(this.hatch());

    // Some start on the wires, in a group on each; the rest are in the air.
    const sitting = Math.round(count * (0.26 + 0.1 * rand()));
    const first = Math.round(sitting * (0.45 + 0.2 * rand()));
    this.seat(this.birds.slice(0, first), 0, (rand() - 0.5) * this.hx);
    this.seat(this.birds.slice(first, sitting), 1, (rand() - 0.5) * this.hx);
    for (const b of this.birds) {
      if (b.mode === "perch") {
        b.fold = 1;
        b.since = -20 * rand();
        continue;
      }
      this.main.n++;
    }
    this.main.eased = this.main.n;
    for (const b of this.birds) {
      if (b.mode !== "fly") continue;
      const q = this.aim(b, this.m1);
      b.x = q.x;
      b.y = q.y;
      b.z = q.z;
      b.vx = q.vx;
      b.vy = q.vy;
      b.vz = q.vz;
      this.turn(b, 1, 0, 0, 0);
    }

    const p = this.plan;
    p.mood = 8 + 6 * rand();
    p.swerve = 5 + 4 * rand();
    p.wheel = 20 + 12 * rand();
    p.glide = 4;
    p.land = 4 + 3 * rand();
    p.rise = 11 + 5 * rand();
    p.split = 17 + 8 * rand();
    p.flush = 38 + 10 * rand();
  }

  /* --- the window ----------------------------------------------------------- */

  resize(width: number, height: number) {
    this.measure(width, height);
    // The wires are hung again. Whoever was sitting keeps their neighbours,
    // and the row stays about as far along its wire as it was.
    const old = this.wires;
    this.hang();
    old.forEach((wire, w) => {
      const row = wire.slots.flatMap((slot, at) =>
        slot.bird ? [{ b: slot.bird, at }] : [],
      );
      if (!row.length) return;
      const slots = this.wires[w].slots;
      const first = row[0].at;
      const last = row[row.length - 1].at;
      const mid = (first + last) / 2;
      const move = clamp(
        Math.round((mid / wire.slots.length) * slots.length - mid),
        -first,
        slots.length - 1 - last,
      );
      for (const { b, at } of row) {
        const to = at + move;
        if (to < 0 || to >= slots.length) {
          // No room on a shorter wire: back into the air.
          b.slot = -1;
          b.landAt = 0;
          if (b.mode === "perch") this.takeOff(b, this.main);
          else b.mode = "fly";
          continue;
        }
        b.slot = to;
        slots[to].bird = b;
        if (b.mode === "perch") {
          b.x = slots[to].x;
          b.y = slots[to].y;
          b.z = slots[to].z;
          b.hop = 0;
        }
      }
    });
  }

  /** Sizes everything to the window. */
  private measure(width: number, height: number) {
    const unit = Math.max(40, Math.min(width, height) / 2);
    this.unit = unit;
    this.hx = width / 2 / unit;
    this.hy = height / 2 / unit;
    this.body = clamp(unit * 0.027, 7.5, 11.5) / unit;

    // The sky the figure eight has to itself: from just above the upper
    // wire to just under the top of the window.
    const top = this.hy - 0.36;
    const low = -0.62 * this.hy + 0.2;
    const halfH = Math.max(0.3, (top - low) / 2);
    const halfW = Math.max(0.3, this.hx - 0.48);
    const cy = (top + low) / 2;
    let course: Course;
    if (halfW >= halfH) {
      const a = Math.min(halfW, 2.8 * halfH);
      const rock = Math.min(0.2, 0.11 / a);
      course = {
        cx: 0,
        cy,
        a,
        b: halfH - a * Math.sin(rock),
        lean: 0,
        rock,
        half: halfH,
        deep: 0,
      };
    } else {
      const a = Math.min(halfH - 0.05, 1.5);
      const rock = Math.min(0.12, 0.06 / a);
      course = {
        cx: 0,
        cy,
        a,
        b: Math.max(0.25, halfW - a * Math.sin(rock)),
        lean: Math.PI / 2,
        rock,
        half: a,
        deep: 0,
      };
    }
    course.deep = clamp(0.45 + 0.3 * course.half, 0.6, 0.9);
    this.course = course;

    // Fast enough to get round in LAP seconds.
    let length = 0;
    const p = this.v1;
    const q = this.v2;
    this.along(0, 0, p);
    for (let i = 1; i <= 120; i++) {
      this.along((i / 120) * TAU, 0, q);
      length += Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      p.x = q.x;
      p.y = q.y;
      p.z = q.z;
    }
    this.cruise = clamp(length / LAP, 0.26, 0.5);
  }

  /** Hangs the wires: the upper one nearer, the lower one further off. */
  private hang() {
    const { hx, hy } = this;
    const reach = hx * 1.12;
    // Each: its depth, its height (a share of the window's), how much it
    // climbs to the right and how much it sags (shares of the width).
    const lines = [
      { z: -0.3, y: -0.615, climb: 0.025, sag: 0.05 },
      { z: 0.55, y: -0.835, climb: -0.02, sag: 0.03 },
    ];
    this.wires = lines.map((line) => {
      const s = scaleAt(line.z);
      const wire: Wire = {
        z: line.z,
        x0: -reach,
        y0: line.y * hy - line.climb * hx,
        x1: reach,
        y1: line.y * hy + line.climb * hx,
        sag: line.sag * Math.min(hx, 1.6),
        slots: [],
      };
      // Room for a bird every length and a half, wherever the wire is in
      // sight.
      const gap = this.body * 1.5 * s;
      const edge = hx - Math.max(0.06, this.body * 2);
      const n = Math.max(2, Math.floor((2 * edge) / gap));
      for (let i = 0; i < n; i++) {
        const x = -edge + ((i + 0.5) / n) * 2 * edge;
        const u = (x - wire.x0) / (wire.x1 - wire.x0);
        const y = mix(wire.y0, wire.y1, u) - wire.sag * 4 * u * (1 - u);
        wire.slots.push({ x: x / s, y: y / s, z: line.z, u, bird: null });
      }
      return wire;
    });
  }

  /* --- the leaders ---------------------------------------------------------- */

  /**
   * A point on the figure eight. It is drawn on the screen first and then
   * given a depth, nearer toward the top, so that it always fits the window.
   */
  private along(theta: number, t: number, out: Vec) {
    const c = this.course;
    const d = this.drift;
    const lean = c.lean + c.rock * d.lean(t);
    const a = c.a * (1 + 0.06 * d.a(t));
    const b = c.b * (1 + 0.14 * d.b(t));
    const u = a * Math.sin(theta);
    const w = b * Math.sin(2 * theta);
    const cos = Math.cos(lean);
    const sin = Math.sin(lean);
    const x = c.cx + 0.07 * this.hx * d.x(t) + u * cos - w * sin;
    const y = c.cy + 0.05 * d.y(t) + u * sin + w * cos;
    const near =
      (0.75 * (y - c.cy)) / c.half + 0.3 * Math.cos(theta + 1.2 * d.depth(t));
    const z = -c.deep * near;
    const s = scaleAt(z);
    out.x = x / s;
    out.y = y / s;
    out.z = z;
  }

  /** Moves a leader on to a time, a step at a time, leaving its trail. */
  private lead(g: Group, until: number) {
    const trail = g.trail;
    const p = this.v1;
    const last = this.m2;
    while (trail.time + STEP <= until) {
      const t = trail.time + STEP;
      if (g.circuit) this.round(g.circuit, p);
      else this.eight(t, p);
      const first = trail.empty;
      trail.newest(last);
      trail.push(
        p.x,
        p.y,
        p.z,
        first ? 0 : (p.x - last.x) / STEP,
        first ? 0 : (p.y - last.y) / STEP,
        first ? 0 : (p.z - last.z) / STEP,
      );
      trail.time = t;
    }
  }

  /** The main flock's leader: round the eight, with its turns and swerves. */
  private eight(t: number, out: Vec) {
    const q = this.v2;
    const wheel = this.wheel;
    if (wheel) {
      // A full circle on the spot, then on along the course as before.
      wheel.angle += (this.cruise * STEP) / wheel.r;
      this.along(this.theta, t, out);
      const s = Math.sin(wheel.angle) * wheel.r;
      const c = (1 - Math.cos(wheel.angle)) * wheel.r;
      out.x += s * wheel.t.x + c * wheel.n.x;
      out.y += s * wheel.t.y + c * wheel.n.y;
      out.z += s * wheel.t.z + c * wheel.n.z;
      if (wheel.angle >= TAU) this.wheel = null;
    } else {
      // The same distance every step, however the curve is drawn.
      this.along(this.theta, t, out);
      this.along(this.theta + 1e-3, t, q);
      const speed = Math.hypot(q.x - out.x, q.y - out.y, q.z - out.z) / 1e-3;
      this.theta += (this.cruise * STEP) / Math.max(0.2, speed);
      this.along(this.theta, t, out);
    }
    for (let i = this.swerves.length - 1; i >= 0; i--) {
      const s = this.swerves[i];
      const u = (t - s.from) / s.lasts;
      if (u >= 1) {
        this.swerves.splice(i, 1);
        continue;
      }
      if (u <= 0) continue;
      const k = Math.sin(Math.PI * u) ** 2;
      out.x += k * s.x;
      out.y += k * s.y;
      out.z += k * s.z;
    }
  }

  /** A band's leader: round its own circle, which drifts to a place of its own. */
  private round(c: Circuit, out: Vec) {
    c.angle += (this.cruise * 0.94 * STEP) / c.r;
    const dx = c.home.x - c.c.x;
    const dy = c.home.y - c.c.y;
    const dz = c.home.z - c.c.z;
    const far = Math.hypot(dx, dy, dz);
    if (far > 1e-3) {
      const go = Math.min(far, 0.11 * STEP) / far;
      c.c.x += dx * go;
      c.c.y += dy * go;
      c.c.z += dz * go;
    }
    const r = c.r * (1 + 0.16 * Math.sin(0.5 * c.angle + c.wobble));
    const cos = -Math.cos(c.angle) * r;
    const sin = Math.sin(c.angle) * r;
    out.x = c.c.x + cos * c.n.x + sin * c.a.x;
    out.y = c.c.y + cos * c.n.y + sin * c.a.y + 0.05 * Math.sin(0.7 * c.angle);
    out.z = c.c.z + cos * c.n.z + sin * c.a.z;
  }

  /** The way the main leader is heading, and a direction square to it. */
  private heading(t: Vec, n: Vec) {
    const m = this.m2;
    this.main.trail.newest(m);
    const v = Math.hypot(m.vx, m.vy, m.vz) || 1;
    t.x = m.vx / v;
    t.y = m.vy / v;
    t.z = m.vz / v;
    // Square to it, toward the middle of the course.
    let nx = this.course.cx - m.x;
    let ny = this.course.cy - m.y;
    let nz = -m.z;
    const along = nx * t.x + ny * t.y + nz * t.z;
    nx -= along * t.x;
    ny -= along * t.y;
    nz -= along * t.z;
    let len = Math.hypot(nx, ny, nz);
    if (len < 0.12) {
      nx = -t.y;
      ny = t.x;
      nz = 0;
      len = Math.hypot(nx, ny) || 1;
    }
    n.x = nx / len;
    n.y = ny / len;
    n.z = nz / len;
  }

  /* --- a bird's place ------------------------------------------------------- */

  private hatch(): Bird {
    const rand = this.rand;
    const b: Bird = {
      mode: "fly",
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      fx: 1,
      fy: 0,
      fz: 0,
      ux: 0,
      uy: UP_Y,
      uz: UP_Z,
      size: 0.88 + 0.26 * rand(),
      beat: rand() * TAU,
      rate: 4.3 + 1.2 * rand(),
      flap: 1,
      glideUntil: 0,
      lift: 0,
      flare: 0,
      group: this.main,
      lag: 0,
      hx: 0,
      hy: 0,
      hz: 0,
      roam: [],
      orbit: 0,
      orbitRate: 0,
      orbitAngle: rand() * TAU,
      orbitTilt: rand() * TAU,
      partner: null,
      moveAt: 6 + 24 * rand(),
      upSince: -30,
      wire: 0,
      slot: -1,
      face: rand() < 0.5 ? 1 : -1,
      landAt: 0,
      leaveAt: 0,
      joining: null,
      since: 0,
      fold: 1,
      hop: 0,
      hopX: 0,
      hopY: 0,
    };
    for (let i = 0; i < 3; i++) b.roam.push(0.25 + 0.4 * rand(), rand() * TAU);
    // Nearly half of them circle their place rather than hold it, never
    // faster than they can fly; and some of those share a place with the
    // one before, so that the two (or three) go round each other.
    if (rand() < 0.45) {
      const last = this.birds[this.birds.length - 1];
      if (last && last.orbit > 0 && rand() < 0.5) {
        b.partner = last.partner ?? last;
        b.orbit = last.orbit;
        b.orbitRate = last.orbitRate;
        b.orbitTilt = last.orbitTilt;
        b.orbitAngle = last.orbitAngle + TAU * (0.3 + 0.4 * rand());
      } else {
        b.orbit = 0.07 + 0.09 * rand();
        b.orbitRate =
          ((0.5 + 0.4 * rand()) * 0.42 * (rand() < 0.7 ? 1 : -1)) / b.orbit;
      }
    }
    this.enlist(b, this.main);
    return b;
  }

  /** Gives a bird a place in a group: somewhere in it, toward the front. */
  private enlist(b: Bird, g: Group) {
    const rand = this.rand;
    b.group = g;
    b.lag = rand() ** 1.4;
    this.place(b);
  }

  private place(b: Bird) {
    const rand = this.rand;
    do {
      b.hx = rand() * 2 - 1;
      b.hy = rand() * 2 - 1;
      b.hz = rand() * 2 - 1;
    } while (b.hx * b.hx + b.hy * b.hy + b.hz * b.hz > 1);
  }

  /** How far a group spreads: its delay, and its half-extents. */
  private spread(g: Group, out: Mark) {
    const fit = clamp(Math.min(this.hx, this.hy * 1.3) / 1.5, 0.62, 1.1);
    const k = Math.sqrt(Math.max(g.eased, 3) / 60);
    const s = this.sync;
    out.vx = mix(STRUNG_OUT, CLOSED_UP, s) * k;
    out.x = ROOM.x * k * fit * mix(0.85, 1, s);
    out.y = ROOM.y * k * fit * mix(0.85, 1, s);
    out.z = ROOM.z * k * fit;
  }

  /** Where a bird in the air is trying to be, and how fast that is moving. */
  private aim(b: Bird, out: Mark) {
    const t = this.time;
    const room = this.m2;
    this.spread(b.group, room);
    const rx = room.x;
    const ry = room.y;
    const rz = room.z;
    b.group.trail.at(t - b.lag * room.vx, out);

    const loose = 1 - this.sync;
    const mate = b.partner;
    const h = mate && mate.mode === "fly" && mate.group === b.group ? mate : b;
    const r = h.roam;
    const wander = 0.2 + 0.25 * loose;
    let ox = h.hx + wander * Math.sin(r[0] * t + r[1]);
    let oy = h.hy + wander * Math.sin(r[2] * t + r[3]);
    let oz = h.hz + wander * Math.sin(r[4] * t + r[5]);
    ox *= rx;
    oy *= ry;
    oz *= rz;
    if (b.orbit > 0) {
      // Round and round its place: now ahead of its neighbours, now behind.
      const k = b.orbit * (0.45 + 0.55 * loose) * Math.sqrt(rx / ROOM.x);
      const cos = Math.cos(b.orbitAngle) * k;
      const sin = Math.sin(b.orbitAngle) * k;
      const tilt = b.orbitTilt;
      ox += cos;
      oy += sin * Math.cos(tilt);
      oz += sin * Math.sin(tilt);
    }
    out.x += ox;
    out.y += oy;
    out.z += oz;
    return out;
  }

  /* --- one step ------------------------------------------------------------- */

  step(dt: number) {
    if (!(dt > 0)) return;
    const t = (this.time += dt);
    this.direct(dt);

    this.lead(this.main, t);
    for (const g of this.bands) this.lead(g, t);

    // How many fly with each group.
    this.main.n = 0;
    for (const g of this.bands) g.n = 0;
    for (const b of this.birds) if (b.mode === "fly") b.group.n++;
    const ease = Math.min(1, dt * 0.8);
    this.main.eased += (this.main.n - this.main.eased) * ease;
    for (const g of this.bands) g.eased += (g.n - g.eased) * ease;

    const birds = this.birds;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      if (b.mode === "perch") this.sit(b, dt);
      else this.fly(b, i, dt);
    }
  }

  private fly(b: Bird, index: number, dt: number) {
    const t = this.time;
    const rand = this.rand;
    const cruise = this.cruise;
    let ax = 0;
    let ay = 0;
    let az = 0;
    let most = cruise * 3;

    if (b.mode === "fly" && b.landAt && t >= b.landAt) {
      b.mode = "land";
      b.landAt = 0;
    }

    if (b.mode === "land") {
      // Down to its place on the wire: from above, slower the nearer it is.
      const slot = this.wires[b.wire].slots[b.slot];
      const dx = slot.x - b.x;
      const dy = slot.y - b.y;
      const dz = slot.z - b.z;
      const far = Math.hypot(dx, dy, dz);
      if (far < 0.022) {
        this.touchDown(b);
        return;
      }
      const over = Math.min(0.1, 0.3 * Math.hypot(dx, dz));
      const len = Math.hypot(dx, dy + over, dz) || 1;
      const speed = Math.min(cruise * 1.05, 0.05 + 1.5 * far);
      ax = ((dx / len) * speed - b.vx) * 4;
      ay = (((dy + over) / len) * speed - b.vy) * 4;
      az = ((dz / len) * speed - b.vz) * 4;
      most = cruise * 4.5;
      b.flare = clamp(1 - (far - 0.03) / 0.28, 0, 1);
    } else {
      b.flare = 0;
      const q = this.aim(b, this.m1);
      const ex = q.x - b.x;
      const ey = q.y - b.y;
      const ez = q.z - b.z;
      const far = Math.hypot(ex, ey, ez);
      // As fast as its place is moving, and faster the further behind it is.
      let wx = q.vx + 1.6 * ex;
      let wy = q.vy + 1.6 * ey;
      let wz = q.vz + 1.6 * ez;
      const want = Math.hypot(wx, wy, wz) || 1;
      const speed = clamp(
        want,
        cruise * 0.6,
        cruise * (1.4 + 0.5 * clamp(far / 0.8, 0, 1)),
      );
      wx *= speed / want;
      wy *= speed / want;
      wz *= speed / want;
      ax = (wx - b.vx) * 3.2;
      ay = (wy - b.vy) * 3.2;
      az = (wz - b.vz) * 3.2;

      // The air is never quite still.
      const gust = cruise * mix(0.55, 0.06, this.sync);
      const r = b.roam;
      ax += gust * Math.sin(2.3 * r[0] * t + r[3]);
      ay += gust * Math.sin(2.9 * r[2] * t + r[5]) * 0.7;
      az += gust * Math.sin(2.6 * r[4] * t + r[1]);
      most += cruise * 2 * b.lift;

      b.orbitAngle += b.orbitRate * dt;
      if (t >= b.moveAt) {
        // Now and then it finds itself a new place in the flock.
        this.place(b);
        b.moveAt = t + 9 + 26 * rand();
      }
    }

    // Keeping clear of the others in the air.
    const near = this.body * 2.5;
    const birds = this.birds;
    for (let j = 0; j < birds.length; j++) {
      if (j === index) continue;
      const o = birds[j];
      if (o.mode === "perch") continue;
      const dx = b.x - o.x;
      if (dx > near || dx < -near) continue;
      const dy = b.y - o.y;
      if (dy > near || dy < -near) continue;
      const dz = b.z - o.z;
      const d = Math.hypot(dx, dy, dz);
      if (d >= near || d < 1e-5) continue;
      const push = ((1 - d / near) * cruise * 3.4 * (1 - 0.8 * b.flare)) / d;
      ax += dx * push;
      ay += dy * push;
      az += dz * push;
    }

    const a = Math.hypot(ax, ay, az);
    if (a > most) {
      ax *= most / a;
      ay *= most / a;
      az *= most / a;
    }
    b.vx += ax * dt;
    b.vy += ay * dt;
    b.vz += az * dt;
    const v = Math.hypot(b.vx, b.vy, b.vz);
    const top = cruise * 2;
    if (v > top) {
      b.vx *= top / v;
      b.vy *= top / v;
      b.vz *= top / v;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    this.turn(b, dt, ax, ay, az);

    // Wings. Climbing and leaving the wire take more beating; coming down,
    // they will set their wings and glide a moment.
    const speed = Math.max(v, 1e-4);
    const climb = (b.vy * UP_Y + b.vz * UP_Z) / speed;
    b.lift = Math.max(0, b.lift - dt / 1.6);
    const busy = b.lift > 0.05 || b.mode === "land";
    if (!busy && t >= b.glideUntil) {
      const chance = 0.2 * (1 + 2 * Math.max(0, -climb));
      if (rand() < chance * dt) b.glideUntil = t + 0.35 + 0.75 * rand();
    }
    const gliding = !busy && t < b.glideUntil;
    b.flap += ((gliding ? 0 : 1) - b.flap) * Math.min(1, dt * 7);
    const effort =
      1 + 0.5 * b.lift + 0.45 * b.flare + 0.22 * Math.max(0, climb);
    b.beat += TAU * b.rate * effort * (0.3 + 0.7 * b.flap) * dt;
  }

  /** Turns a bird to face the way it is going, banked into its turn. */
  private turn(b: Bird, dt: number, ax: number, ay: number, az: number) {
    const v = Math.hypot(b.vx, b.vy, b.vz);
    let fx = b.fx;
    let fy = b.fy;
    let fz = b.fz;
    if (v > 1e-4) {
      let tx = b.vx / v;
      let ty = b.vy / v;
      let tz = b.vz / v;
      if (b.flare > 0) {
        // Braking: the body rears up as the speed comes off.
        const k = 0.75 * b.flare;
        tx = tx * (1 - k);
        ty = ty * (1 - k) + k;
        tz = tz * (1 - k);
      }
      const k = Math.min(1, dt * 9);
      fx += (tx - fx) * k;
      fy += (ty - fy) * k;
      fz += (tz - fz) * k;
      const len = Math.hypot(fx, fy, fz) || 1;
      fx /= len;
      fy /= len;
      fz /= len;
    }
    // Its back faces up, tipped toward the inside of the turn.
    const bank = 0.35 / (this.cruise * this.cruise);
    const lean = 1 - b.flare;
    let ux = ax * bank * lean;
    let uy = UP_Y + ay * bank * lean;
    let uz = UP_Z + az * bank * lean;
    const along = ux * fx + uy * fy + uz * fz;
    ux -= along * fx;
    uy -= along * fy;
    uz -= along * fz;
    let len = Math.hypot(ux, uy, uz);
    if (len < 1e-3) {
      ux = b.ux;
      uy = b.uy;
      uz = b.uz;
      len = 1;
    }
    const k = Math.min(1, dt * 5);
    ux = b.ux + (ux / len - b.ux) * k;
    uy = b.uy + (uy / len - b.uy) * k;
    uz = b.uz + (uz / len - b.uz) * k;
    // Square to the way it points, whatever the easing did.
    const off = ux * fx + uy * fy + uz * fz;
    ux -= off * fx;
    uy -= off * fy;
    uz -= off * fz;
    len = Math.hypot(ux, uy, uz) || 1;
    b.fx = fx;
    b.fy = fy;
    b.fz = fz;
    b.ux = ux / len;
    b.uy = uy / len;
    b.uz = uz / len;
  }

  /* --- on the wire ---------------------------------------------------------- */

  private touchDown(b: Bird) {
    const slot = this.wires[b.wire].slots[b.slot];
    b.mode = "perch";
    b.face = Math.abs(b.vx) > 0.02 ? Math.sign(b.vx) : b.face;
    // The last little way is a step along the wire.
    b.hop = 1e-3;
    b.hopX = b.x;
    b.hopY = b.y;
    b.z = slot.z;
    b.vx = b.vy = b.vz = 0;
    b.since = this.time;
    b.fold = 0;
    b.flare = 0;
    b.lift = 0;
    b.leaveAt = 0;
  }

  private sit(b: Bird, dt: number) {
    const t = this.time;
    const rand = this.rand;
    const slots = this.wires[b.wire].slots;
    const slot = slots[b.slot];

    if (b.leaveAt && t >= b.leaveAt) {
      this.takeOff(b, b.joining ?? this.main);
      return;
    }

    b.fold = Math.min(1, b.fold + dt / 0.32);
    if (b.hop > 0) {
      b.hop = Math.min(1, b.hop + dt / 0.26);
      const k = b.hop * b.hop * (3 - 2 * b.hop);
      b.x = mix(b.hopX, slot.x, k);
      b.y =
        mix(b.hopY, slot.y, k) + Math.sin(Math.PI * b.hop) * this.body * 0.3;
      if (b.hop >= 1) b.hop = 0;
      return;
    }
    b.x = slot.x;
    b.y = slot.y;
    if (b.leaveAt) return;

    // Looking about, and sometimes a step along the wire.
    if (rand() < dt / 13) b.face = -b.face;
    if (rand() < dt / 30) {
      const to = b.slot + (rand() < 0.5 ? 1 : -1);
      if (to >= 0 && to < slots.length && !slots[to].bird) {
        slot.bird = null;
        slots[to].bird = b;
        b.face = Math.sign(slots[to].x - slot.x) || b.face;
        b.hop = 1e-3;
        b.hopX = slot.x;
        b.hopY = slot.y;
        b.slot = to;
      }
    }
  }

  private takeOff(b: Bird, g: Group) {
    const rand = this.rand;
    const cruise = this.cruise;
    if (b.slot >= 0) this.wires[b.wire].slots[b.slot].bird = null;
    b.slot = -1;
    b.mode = "fly";
    b.landAt = 0;
    b.leaveAt = 0;
    b.joining = null;
    b.hop = 0;
    b.flare = 0;
    b.lift = 1;
    b.flap = 1;
    b.beat = 0.6;
    b.glideUntil = this.time + 2.5 + 2 * rand();
    b.upSince = this.time;
    b.vx = (b.face * 0.3 + (rand() - 0.5) * 0.3) * cruise;
    b.vy = (0.55 + 0.25 * rand()) * cruise;
    b.vz = (rand() - 0.5) * 0.3 * cruise;
    const v = Math.hypot(b.vx, b.vy, b.vz);
    b.fx = b.vx / v;
    b.fy = b.vy / v;
    b.fz = b.vz / v;
    this.enlist(b, this.bands.includes(g) || g === this.main ? g : this.main);
  }

  /** Seats birds in a row on a wire, as near to x as there is room. */
  private seat(party: Bird[], wire: number, x: number) {
    const slots = this.take(wire, x, party.length);
    party.forEach((b, i) => {
      const at = slots[i];
      if (at === undefined) return;
      const slot = this.wires[wire].slots[at];
      slot.bird = b;
      b.mode = "perch";
      b.wire = wire;
      b.slot = at;
      b.x = slot.x;
      b.y = slot.y;
      b.z = slot.z;
    });
  }

  /**
   * Finds room for so many on a wire, working outward from x (on the
   * screen). A gap is left here and there, as birds do.
   */
  private take(wire: number, x: number, count: number) {
    const rand = this.rand;
    const w = this.wires[wire];
    const slots = w.slots;
    const s = scaleAt(w.z);
    let start = 0;
    for (let i = 1; i < slots.length; i++) {
      if (Math.abs(slots[i].x * s - x) < Math.abs(slots[start].x * s - x))
        start = i;
    }
    const found: number[] = [];
    for (let step = 0; found.length < count && step < slots.length; step++) {
      for (const i of step === 0 ? [start] : [start + step, start - step]) {
        if (found.length >= count) break;
        if (i < 0 || i >= slots.length || slots[i].bird) continue;
        if (rand() < 0.24) continue;
        found.push(i);
      }
    }
    return found.sort((p, q) => p - q);
  }

  /* --- what happens next ---------------------------------------------------- */

  private direct(dt: number) {
    const t = this.time;
    const rand = this.rand;
    const p = this.plan;
    const together = t < p.together;

    // The mood: tight, ordinary or ragged, for a quarter of a minute or so.
    if (t >= p.mood) {
      const r = rand();
      this.syncGoal =
        r < 0.3
          ? 0.93 + 0.07 * rand()
          : r < 0.75
            ? 0.45 + 0.3 * rand()
            : 0.06 + 0.26 * rand();
      p.mood = t + 9 + 12 * rand();
    }
    const goal = together ? 1 : this.syncGoal;
    this.sync += (goal - this.sync) * Math.min(1, dt / 2.2);

    if (t >= p.swerve) {
      this.swerve();
      p.swerve = t + 7 + 9 * rand();
    }
    if (t >= p.wheel) {
      if (!this.wheel) this.wheelRound();
      p.wheel = t + 26 + 30 * rand();
    }
    if (t >= p.glide) {
      // Flying as one, they set their wings as one.
      if (this.sync > 0.75) {
        const until = t + 0.5 + 0.6 * rand();
        for (const b of this.birds) {
          if (b.mode === "fly" && b.group === this.main && b.lift < 0.05)
            b.glideUntil = until + 0.2 * rand();
        }
      }
      p.glide = t + 4 + 7 * rand();
    }

    let sitting = 0;
    let settled = 0;
    let free = 0;
    for (const b of this.birds) {
      if (b.slot >= 0) {
        sitting++;
        if (b.mode === "perch" && !b.leaveAt) settled++;
      } else if (b.group === this.main) free++;
    }
    const most = Math.floor(this.birds.length * MOST_SITTING);

    if (t >= p.land) {
      if (!together && sitting < most) {
        const r = rand();
        const size =
          r < 0.16
            ? 1 + Math.floor(2 * rand())
            : r < 0.62
              ? 3 + Math.floor(5 * rand())
              : 8 + Math.floor(7 * rand());
        this.comeDown(Math.min(size, most - sitting, free - 10));
      }
      p.land = t + 7 + 10 * rand();
    }
    if (t >= p.rise) {
      this.goUp();
      p.rise = t + 9 + 12 * rand();
    }
    if (t >= p.flush) {
      if (settled < Math.max(4, this.birds.length * 0.18)) {
        // Not enough on the wire to be worth it yet: fill it first.
        p.flush = t + 10;
        p.land = Math.min(p.land, t + 1);
      } else if (this.flockNear() || t >= p.flush + 9) {
        this.everyoneUp();
        p.together = t + 24 + 12 * rand();
        p.flush = t + 62 + 40 * rand();
        p.land = p.together + 1 + 3 * rand();
        p.split = Math.max(p.split, p.together + 4 + 10 * rand());
      }
    }
    if (t >= p.split) {
      if (!together && this.bands.length < 2) this.breakAway();
      p.split = t + 20 + 24 * rand();
    }
    for (let i = this.bands.length - 1; i >= 0; i--) {
      const g = this.bands[i];
      if (t < g.circuit!.until && !together && (g.n > 0 || this.due(g)))
        continue;
      // Home to the flock.
      for (const b of this.birds) {
        if (b.group === g) this.enlist(b, this.main);
        if (b.joining === g) b.joining = this.main;
      }
      this.bands.splice(i, 1);
    }
  }

  /** Is anyone still on the wire waiting to join this band? */
  private due(g: Group) {
    return this.birds.some((b) => b.joining === g);
  }

  /** Is the main flock coming past the birds on the wire? */
  private flockNear() {
    const m = this.m1;
    this.main.trail.newest(m);
    const s = scaleAt(m.z);
    const x = (m.x + m.vx * 0.8) * s;
    const y = (m.y + m.vy * 0.8) * s;
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const b of this.birds) {
      if (b.mode !== "perch") continue;
      const k = scaleAt(b.z);
      sx += b.x * k;
      sy += b.y * k;
      n++;
    }
    if (!n) return true;
    return Math.hypot(x - sx / n, y - sy / n) < 0.95;
  }

  /** A sudden lurch to one side and back, which runs down the flock. */
  private swerve() {
    const rand = this.rand;
    const t = this.v1;
    const n = this.v2;
    this.heading(t, n);
    // Square to the heading: partly across, partly in depth.
    const bx = t.y * n.z - t.z * n.y;
    const by = t.z * n.x - t.x * n.z;
    const bz = t.x * n.y - t.y * n.x;
    const turn = rand() * TAU;
    const size = (0.12 + 0.2 * rand()) * clamp(this.course.b / 0.5, 0.6, 1.1);
    const c = Math.cos(turn) * size;
    const s = Math.sin(turn) * size * 0.6;
    this.swerves.push({
      from: this.time,
      lasts: 2.4 + 2 * rand(),
      x: c * n.x + s * bx,
      y: c * n.y + s * by,
      z: c * n.z + s * bz,
    });
  }

  /** The whole flock takes one full turn where it is, then carries on. */
  private wheelRound() {
    const t = { x: 0, y: 0, z: 0 };
    const n = { x: 0, y: 0, z: 0 };
    this.heading(t, n);
    const room = Math.min(this.course.a, this.course.b);
    this.wheel = {
      r: clamp(room * (0.5 + 0.2 * this.rand()), 0.16, 0.36),
      angle: 0,
      t,
      n,
    };
  }

  /** The birds of the main flock that are free to be sent somewhere. */
  private free() {
    const t = this.time;
    return this.birds.filter(
      (b) =>
        b.mode === "fly" &&
        b.group === this.main &&
        !b.landAt &&
        t - b.upSince > 7,
    );
  }

  /** A party leaves the flock for the wire. */
  private comeDown(size: number) {
    if (size < 1) return;
    const rand = this.rand;
    const free = this.free();
    if (free.length < size) return;

    // Whichever wire has more room, usually.
    const filled = this.wires.map(
      (w) => w.slots.filter((s) => s.bird).length / w.slots.length,
    );
    const wire =
      rand() < 0.2
        ? Math.floor(rand() * this.wires.length)
        : filled.indexOf(Math.min(...filled));
    const w = this.wires[wire];

    // A place ahead of the flock, as far along as it is down, so that the
    // way there is a slant and not a drop. If that is off the edge, they
    // turn back for one behind.
    const m = this.m1;
    this.main.trail.newest(m);
    const s = scaleAt(m.z);
    const edge = this.hx - 0.25;
    const drop = Math.max(0.15, m.y * s - (w.y0 + w.y1) / 2);
    const ahead = (Math.sign(m.vx) || 1) * drop * (0.9 + 0.9 * rand());
    let x = m.x * s + ahead;
    if (Math.abs(x) > edge) x = m.x * s - ahead;
    x = clamp(x, -edge, edge);
    const slots = this.take(wire, x, size);
    if (!slots.length) return;

    // The ones nearest it go, the nearest first.
    const mid = w.slots[slots[slots.length >> 1]];
    const reach = (b: Bird) =>
      Math.hypot(b.x - mid.x, b.y - mid.y, (b.z - mid.z) * 0.6);
    free.sort((p, q) => reach(p) - reach(q));
    const party = free.slice(0, slots.length);
    const order = party.map((b, i) => ({ b, i }));
    // Left to right in the air is left to right on the wire, so that no
    // two cross on the way down.
    order.sort((p, q) => p.b.x * scaleAt(p.b.z) - q.b.x * scaleAt(q.b.z));
    order.forEach(({ b, i }, k) => {
      const slot = w.slots[slots[k]];
      slot.bird = b;
      b.wire = wire;
      b.slot = slots[k];
      b.landAt = this.time + 0.01 + i * (0.07 + 0.1 * rand());
    });
  }

  /** A few leave the wire: to rejoin the flock, or to go round on their own. */
  private goUp() {
    const rand = this.rand;
    const t = this.time;
    const ready = this.birds.filter(
      (b) => b.mode === "perch" && !b.leaveAt && t - b.since > 6,
    );
    if (!ready.length) return;
    const first = ready[Math.floor(rand() * ready.length)];
    const row = ready
      .filter((b) => b.wire === first.wire)
      .sort((p, q) => p.slot - q.slot);
    const r = rand();
    const size =
      r < 0.2 ? 1 + Math.floor(2 * rand()) : 3 + Math.floor(7 * rand());
    const at = row.indexOf(first);
    const from = clamp(
      at - Math.floor(rand() * size),
      0,
      Math.max(0, row.length - size),
    );
    const party = row.slice(from, from + size);

    let g = this.main;
    if (party.length >= 4 && rand() < 0.3 && this.bands.length < 2) {
      // Their own circuit, starting from the wire.
      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const b of party) {
        cx += b.x;
        cy += b.y;
        cz += b.z;
      }
      const n = party.length;
      const side = rand() < 0.5 ? 1 : -1;
      g = this.band(
        { x: cx / n, y: cy / n + 0.06, z: cz / n },
        { x: 0.5 * side, y: 0.85, z: -0.1 },
        true,
      );
    }
    const start = party.indexOf(first);
    party.forEach((b, i) => {
      b.leaveAt = t + 0.02 + Math.abs(i - start) * (0.06 + 0.07 * rand());
      b.joining = g;
    });
  }

  /** Everyone on the wire, and on the way to it, takes off: a wave along it. */
  private everyoneUp() {
    const rand = this.rand;
    const t = this.time;
    const m = this.m1;
    this.main.trail.newest(m);
    const x = m.x * scaleAt(m.z);
    for (const b of this.birds) {
      if (b.slot < 0) continue;
      b.joining = this.main;
      if (b.mode === "perch") {
        const far = Math.abs(b.x * scaleAt(b.z) - x);
        b.leaveAt = t + Math.min(1.5, far * 0.7) + 0.25 * rand();
        continue;
      }
      // On its way down: it turns back.
      this.wires[b.wire].slots[b.slot].bird = null;
      b.slot = -1;
      b.landAt = 0;
      b.mode = "fly";
    }
  }

  /** A few near one another leave the flock for a circuit of their own. */
  private breakAway() {
    const rand = this.rand;
    const free = this.free();
    if (free.length < 20) return;
    const seed = free[Math.floor(rand() * free.length)];
    const reach = (b: Bird) =>
      Math.hypot(b.x - seed.x, b.y - seed.y, b.z - seed.z);
    free.sort((p, q) => reach(p) - reach(q));
    const size = Math.min(
      5 + Math.floor(8 * rand()),
      Math.floor(free.length * 0.3),
    );
    const party = free.slice(0, size);

    const c = { x: 0, y: 0, z: 0 };
    const v = { x: 0, y: 0, z: 0 };
    for (const b of party) {
      c.x += b.x / size;
      c.y += b.y / size;
      c.z += b.z / size;
      v.x += b.vx;
      v.y += b.vy;
      v.z += b.vz;
    }
    const g = this.band(c, v, false);
    g.n = g.eased = size;
    // Each keeps the place it had beside the others.
    const room = this.m2;
    this.spread(g, room);
    for (const b of party) {
      b.group = g;
      b.lag = 0.15 * rand();
      b.hx = clamp((b.x - c.x) / room.x, -1.2, 1.2);
      b.hy = clamp((b.y - c.y) / room.y, -1.2, 1.2);
      b.hz = clamp((b.z - c.z) / room.z, -1.2, 1.2);
    }
  }

  /**
   * A new band: a leader that sets off from a point in a direction and
   * curls round into a circle, which then drifts to a patch of sky. It is
   * either already flying that way or, leaving the wire, starts from rest.
   */
  private band(from: Vec, toward: Vec, standing: boolean): Group {
    const at = this.time;
    const rand = this.rand;
    const c = this.course;
    const len = Math.hypot(toward.x, toward.y, toward.z) || 1;
    const a = { x: toward.x / len, y: toward.y / len, z: toward.z / len };

    const r = clamp(Math.min(c.a, c.b) * (0.5 + 0.3 * rand()), 0.2, 0.4);
    // Its patch of sky: somewhere inside the course.
    const z = (rand() - 0.5) * 0.5;
    const s = scaleAt(z);
    const spanX = Math.max(0, this.hx - 0.35 - r);
    const lowY = c.cy - c.half + r * 0.6;
    const highY = c.cy + c.half - r * 0.8;
    const home = {
      x: ((rand() * 2 - 1) * spanX) / s,
      y: mix(lowY, Math.max(lowY, highY), rand()) / s,
      z,
    };

    // It curls toward there.
    let nx = home.x - from.x;
    let ny = home.y - from.y;
    let nz = home.z - from.z;
    const along = nx * a.x + ny * a.y + nz * a.z;
    nx -= along * a.x;
    ny -= along * a.y;
    nz -= along * a.z;
    let nl = Math.hypot(nx, ny, nz);
    if (nl < 0.05) {
      nx = -a.y;
      ny = a.x;
      nz = 0;
      nl = Math.hypot(nx, ny) || 1;
    }
    const n = { x: nx / nl, y: ny / nl, z: nz / nl };

    const g: Group = {
      trail: new Trail(),
      n: 0,
      eased: 4,
      circuit: {
        c: { x: from.x + n.x * r, y: from.y + n.y * r, z: from.z + n.z * r },
        home,
        r,
        a,
        n,
        angle: 0,
        wobble: rand() * TAU,
        until: at + 13 + 14 * rand(),
      },
    };
    // Before it set off it was coming straight here (or waiting here), as
    // far as anyone following it can tell.
    const speed = this.cruise * 0.94;
    for (let k = 180; k >= 0; k--) {
      const back = standing ? 0 : k * STEP * speed;
      g.trail.push(
        from.x - a.x * back,
        from.y - a.y * back,
        from.z - a.z * back,
        a.x * speed,
        a.y * speed,
        a.z * speed,
      );
    }
    g.trail.time = at;
    this.bands.push(g);
    return g;
  }

  /* --- from outside --------------------------------------------------------- */

  /**
   * A fright at a point on the screen (in units from the middle, y up):
   * birds sitting near it take off, and birds flying near it shy away.
   */
  startle(x: number, y: number) {
    const rand = this.rand;
    const t = this.time;
    for (const b of this.birds) {
      const s = scaleAt(b.z);
      const dx = b.x * s - x;
      const dy = b.y * s - y;
      const far = Math.hypot(dx, dy);
      if (b.mode === "perch") {
        if (far > 0.55 || b.leaveAt) continue;
        b.leaveAt = t + far * 0.5 + 0.12 * rand();
        b.joining = this.main;
      } else if (far < 0.4) {
        const push = (this.cruise * 1.6 * (1 - far / 0.4)) / (far || 1);
        b.vx += dx * push;
        b.vy += dy * push;
        if (b.mode === "land") {
          this.wires[b.wire].slots[b.slot].bird = null;
          b.slot = -1;
          b.mode = "fly";
        }
        b.landAt = 0;
        b.glideUntil = 0;
      }
    }
  }
}
