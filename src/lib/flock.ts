/**
 * The flock at the foot of the About page (and on /birds): where each bird
 * is, which way it faces, and what it has decided to do next. Nothing here
 * draws (see components/birds/draw.ts).
 *
 * The picture it is after: a hundred or so birds going round and round in a
 * loose figure eight, never quite together, some circling the others, with
 * two wires and a rooftop to sit on. Groups come down and go back up, a few
 * break off on a circuit of their own, and now and then everyone sitting
 * leaves at once and the whole flock flies as one. A finger or a mouse can
 * lead them about (beckon). At the end (sendOff), or when whoever was
 * leading them goes off up the page with one of them (comeAway), they all
 * come down to sit.
 *
 * Space: x to the right, y up the screen, z away from you, in units of half
 * the window's shorter side. Things shrink with z, and the view looks up
 * (see lib/flight.ts), so whatever is higher on the screen is nearer.
 *
 * How they fly: each group has a leader that is never drawn, a point going
 * round its course. Nobody follows it exactly. A bird has a rough place of
 * its own, so far behind the leader and so far to one side, and that place
 * wanders; while it is anywhere near it, the bird flies the way the few
 * birds nearest it are flying. Only some of them (the keen ones) go by the
 * course itself, and the rest pick a turn up from their neighbours, so a
 * turn takes a moment to cross the flock. Each has its own bit of weather,
 * keeps clear of whoever is too close, flies faster downhill than up, and
 * beats its wings as hard as that takes. "Sync" closes the flock up (0: a
 * strung-out stream, every bird for itself; 1: everyone keen, turning in the
 * same instant).
 */

import {
  FOCAL,
  UP_Y,
  UP_Z,
  bodyFor,
  clamp,
  gust,
  hatchFlier,
  mix,
  pose,
  scaleAt,
  seeded,
  unitFor,
  wings,
  type Flier,
} from "./flight";

const TAU = Math.PI * 2;

/* --- the numbers to play with --------------------------------------------- */

/** Seconds for one trip round the figure eight. */
const LAP = 10.5;
/** How many birds: this many per pixel of the window's size, within limits. */
const BIRDS_PER_PIXEL = 0.11;
const FEWEST = 64;
const MOST = 140;
/** The most of the flock that will sit at one time. */
const MOST_SITTING = 0.4;
/** How far behind the leader the last bird is, in seconds: loose and tight. */
const STRUNG_OUT = 2.1;
const CLOSED_UP = 0.25;
/** The flock's size (half-extents, for sixty birds): across, up, in depth. */
const ROOM = { x: 0.5, y: 0.26, z: 0.4 };
/** How many of its neighbours a bird goes by, and the share that are keen. */
const NEIGHBOURS = 7;
/**
 * Led by a finger or a mouse: how wide the ring is that they fly round it
 * (they cannot stop at it), and how long a mouse that has stopped moving is
 * still followed, in seconds.
 */
const RING = 0.24;
const GIVEN_UP = 4;
const KEEN = 0.35;

/* -------------------------------------------------------------------------- */

/** The leader's time step, and how many of its steps are remembered. */
const STEP = 1 / 60;
const KEPT = 512;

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
  bird: Bird | null;
}

/** Somewhere to sit: a row of places, all at one depth. */
export interface Perch {
  z: number;
  slots: Slot[];
}

/** A wire, as it is drawn: a parabola on the screen. */
export interface Wire {
  z: number;
  /** Its ends and its sag, in screen units. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  sag: number;
}

/**
 * The top of the building at the back, as it is drawn. Everything is a run
 * of x, y pairs in screen units.
 */
export interface Roof {
  z: number;
  /** Its outline against the sky, from the left edge round to the ground. */
  shape: number[];
  /** What stands on the roof: closed shapes, drawn behind the outline. */
  boxes: number[][];
  /** The lines on it: the coping, the corner, the mast. */
  lines: number[][];
  /** Its windows: closed shapes. */
  panes: number[][];
}

export interface Bird extends Flier {
  mode: "fly" | "land" | "perch" | "leave";
  /** The size it really is (`size` can be off for a while, and comes back). */
  full: number;

  /* its place in its group */
  group: Group;
  /** How far behind the leader, as a share of the group's length. */
  lag: number;
  lagTo: number;
  /** How far off the leader's line, inside a ball of radius 1. It wanders. */
  ox: number;
  oy: number;
  oz: number;
  /** How much it goes by the course rather than by its neighbours. */
  keen: number;
  /** How fast it likes to fly, beside the others: about 1. */
  pace: number;
  /** Circling its place: how wide (0: not), how fast, where, which way up. */
  spin: number;
  spinRate: number;
  spinAt: number;
  spinTilt: number;
  /** Another bird whose place it shares, the two going round each other. */
  mate: Bird | null;
  moveAt: number;
  /** When it last took to the air. */
  upSince: number;

  /* sitting */
  perch: number;
  slot: number;
  /** Which way it faces sitting: 1 right, -1 left. */
  face: number;
  /** When to peel off for a perch, and when to leave it (0: not planned). */
  landAt: number;
  leaveAt: number;
  joining: Group | null;
  /** When it sat down. */
  since: number;
  /** Wings folding after landing: 0 open, 1 put away. */
  fold: number;
  /** Sidestepping along the perch: 0 to 1, and where from. */
  hop: number;
  hopX: number;
  hopY: number;

  /** When it set off to leave the flock for good. */
  leftAt: number;
}

/**
 * A bird crossing between the flock and the page above it: where it is on
 * the flock's canvas and how fast it is going (pixels, y down), how long it
 * is drawn, and the bird itself, for its wings and the way it is facing.
 */
export interface Crossing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  bird?: Flier;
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
  /**
   * Where they sit: the near wire, the roof's edge, the box on the roof, and
   * the far wire.
   */
  perches: Perch[] = [];
  wires: Wire[] = [];
  roof!: Roof;
  /** Birds that have flown up out of the flock, for whoever takes them on. */
  departed: Crossing[] = [];
  /** Pixels to a unit, and half the window in units. */
  unit = 1;
  hx = 1;
  hy = 1;
  /** A bird's length in units, at depth 0. */
  body = 0.024;
  /** 0: every bird for itself. 1: one mind. */
  sync = 0.6;

  private rand: () => number;
  private course!: Course;
  private cruise = 0.6;
  private main: Group;
  private bands: Group[] = [];

  /* the leader of the main flock */
  private theta = 0;
  private wheel: Wheel | null = null;
  private swerves: Swerve[] = [];
  private drift: Record<
    "lean" | "a" | "b" | "x" | "y" | "depth" | "skew" | "tall" | "pace",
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

  /* led about: where the finger or the mouse is, on the screen */
  private hand: { x: number; y: number; at: number; held: boolean } | null =
    null;
  /** How far the leader has gone over to it: 0 round the eight, 1 after it. */
  private pull = 0;
  /** The leader as it is led, and how far round the ring. */
  private chase = mark();
  private ring = 0;

  /* the end: everyone comes down to sit, and the one that does not leaves */
  private roost: {
    since: number;
    /** The one that stays up, until it has been handed over. */
    lone: Bird | null;
    len: number;
    /** When the next party goes down. */
    next: number;
    /** For how long everyone else has been sitting. */
    quiet: number;
    /** No waiting about: whoever led them has left with one of them. */
    hurry: boolean;
  } | null = null;
  private exit: Vec = { x: 0, y: 0, z: 0 };
  private exitLen = 12;
  private out: Bird[] = [];

  private m1 = mark();
  private m2 = mark();
  private v1: Vec = { x: 0, y: 0, z: 0 };
  private v2: Vec = { x: 0, y: 0, z: 0 };
  /** The nearest few, while one bird is looking about: how far, and who. */
  private nd = new Float32Array(NEIGHBOURS);
  private ni = new Int16Array(NEIGHBOURS);

  constructor(seed: number, width: number, height: number) {
    const rand = (this.rand = seeded(seed));
    this.drift = {
      lean: wanderer(rand, 29),
      a: wanderer(rand, 23),
      b: wanderer(rand, 19),
      x: wanderer(rand, 31),
      y: wanderer(rand, 27),
      depth: wanderer(rand, 21),
      skew: wanderer(rand, 37),
      tall: wanderer(rand, 33),
      pace: wanderer(rand, 13),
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

    // Some start out sitting, a group on each wire and a group on the roof;
    // the rest are in the air.
    const [wire, edge, box, back] = this.perches;
    const sitting = Math.round(count * (0.22 + 0.1 * rand()));
    const first = Math.round(sitting * (0.3 + 0.15 * rand()));
    const second = first + Math.round(sitting * (0.2 + 0.15 * rand()));
    const few = Math.min(box.slots.length >> 1, 1 + Math.floor(3 * rand()));
    const across = (p: Perch) => {
      const s = scaleAt(p.z);
      const from = p.slots[0].x * s;
      const to = p.slots[p.slots.length - 1].x * s;
      return mix(from, to, 0.15 + 0.7 * rand());
    };
    this.seat(this.birds.slice(0, first), 0, across(wire));
    this.seat(this.birds.slice(first, second), 3, across(back));
    this.seat(this.birds.slice(second, sitting - few), 1, across(edge));
    this.seat(this.birds.slice(sitting - few, sitting), 2, across(box));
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
      const q = this.m1;
      this.where(b, q);
      b.x = q.x;
      b.y = q.y;
      b.z = q.z;
      b.vx = q.vx;
      b.vy = q.vy;
      b.vz = q.vz;
      pose(b, 1, b.vx, b.vy, b.vz, 0, 0, 0, this.cruise);
    }

    const p = this.plan;
    p.mood = 8 + 6 * rand();
    p.swerve = 4 + 3 * rand();
    p.wheel = 16 + 10 * rand();
    p.glide = 4;
    p.land = 5 + 3 * rand();
    p.rise = 10 + 5 * rand();
    p.split = 15 + 8 * rand();
    p.flush = 30 + 9 * rand();

    // A few seconds unseen, so that nobody is watching them sort themselves
    // out.
    for (let i = 0; i < 90; i++) this.step(1 / 30);
  }

  /* --- the window ----------------------------------------------------------- */

  resize(width: number, height: number) {
    this.measure(width, height);
    // Everything to sit on is put up again. Whoever was sitting keeps their
    // neighbours, and the row stays about as far along as it was.
    const old = this.perches;
    this.hang();
    old.forEach((perch, p) => {
      const row = perch.slots.flatMap((slot, at) =>
        slot.bird ? [{ b: slot.bird, at }] : [],
      );
      if (!row.length) return;
      const slots = this.perches[p].slots;
      const first = row[0].at;
      const last = row[row.length - 1].at;
      const mid = (first + last) / 2;
      const move = clamp(
        Math.round((mid / perch.slots.length) * slots.length - mid),
        -first,
        slots.length - 1 - last,
      );
      for (const { b, at } of row) {
        const to = at + move;
        if (to < 0 || to >= slots.length) {
          // No room on a shorter perch: back into the air.
          b.slot = -1;
          b.landAt = 0;
          if (b.mode === "perch") this.takeOff(b, this.main);
          else if (b.mode === "land") b.mode = "fly";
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
    const unit = unitFor(width, height);
    this.unit = unit;
    this.hx = width / 2 / unit;
    this.hy = height / 2 / unit;
    this.body = bodyFor(unit) / unit;

    // The sky the figure eight has to itself: from just above the wire to
    // just under the top of the window.
    const top = this.hy - 0.36;
    const low = -0.62 * this.hy + 0.2;
    const halfH = Math.max(0.3, (top - low) / 2);
    const halfW = Math.max(0.3, this.hx - 0.56);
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
    this.cruise = clamp(length / LAP, 0.3, 0.95);
  }

  /**
   * Puts up what there is to sit on: two wires across, one near and one
   * further off and lower, and at the back on the left the top of a
   * building, with a box on its roof. Between them there is a seat for
   * every bird.
   */
  private hang() {
    const { hx, hy } = this;
    const room = (z: number) => this.body * 1.5 * scaleAt(z);
    const perch = (
      z: number,
      from: number,
      to: number,
      y: (x: number) => number,
    ) => {
      // Room for a bird every length and a half.
      const s = scaleAt(z);
      const n = Math.max(2, Math.floor((to - from) / room(z)));
      const slots: Slot[] = [];
      for (let i = 0; i < n; i++) {
        const x = from + ((i + 0.5) / n) * (to - from);
        slots.push({ x: x / s, y: y(x) / s, z, bird: null });
      }
      return { z, slots };
    };

    // The wires. Each: its depth, its height (a share of the window's), how
    // much it climbs to the right and how much it sags (shares of the
    // width).
    const reach = hx * 1.12;
    const edge = hx - Math.max(0.06, this.body * 2);
    const string = (z: number, y: number, climb: number, sag: number) => {
      const wire: Wire = {
        z,
        x0: -reach,
        y0: y * hy - climb * hx,
        x1: reach,
        y1: y * hy + climb * hx,
        sag: sag * Math.min(hx, 1.6),
      };
      const on = (x: number) => {
        const u = (x - wire.x0) / (wire.x1 - wire.x0);
        return mix(wire.y0, wire.y1, u) - wire.sag * 4 * u * (1 - u);
      };
      return { wire, seats: perch(z, -edge, edge, on) };
    };
    const near = string(-0.3, -0.635, 0.025, 0.05);
    const back = string(0.55, -0.8, -0.012, 0.03);

    // The building, seen from below at one corner: its front runs off the
    // left of the window, its side turns away to the right, and both
    // rooflines fall away from the corner as they go.
    const z = 1;
    const small = this.body * scaleAt(z);
    const wide = Math.min(0.62 * hx, 1.25);
    const cx = -hx + wide;
    const cy = -0.635 * hy + 0.23;
    const side = Math.min(0.17 * hx, 0.3);
    const left = -hx - 0.2;
    const ground = -hy - 0.2;
    const front = (x: number) => cy - 0.09 * (cx - x);
    const turned = (x: number) => cy - 0.36 * (x - cx);
    const lip = 1.25 * small;

    // On the roof: a stair head, and a mast.
    const tall = Math.min(0.15, 0.22 * wide);
    const b0 = cx - 0.68 * wide;
    const b1 = cx - 0.42 * wide;
    const b2 = b1 + 0.07 * wide;
    const head = (x: number) => front(x) + tall;
    const mast = cx - 0.2 * wide;
    const up = front(mast) + Math.min(0.3, 0.4 * wide);
    const arm = 0.035 * Math.min(1, wide);

    const lines = [
      // The coping, round the corner; and the corner itself.
      [
        left,
        front(left) - lip,
        cx,
        cy - lip,
        cx + side,
        turned(cx + side) - lip,
      ],
      [cx, cy, cx, ground],
      [mast, front(mast), mast, up],
      [mast - arm, up - 0.05, mast + arm, up - 0.05],
      [mast - 0.6 * arm, up - 0.09, mast + 0.6 * arm, up - 0.09],
    ];

    // Windows down the front, as many rows as are in sight.
    const panes: number[][] = [];
    const paneW = 0.062;
    const paneH = 0.125;
    for (let row = 0; row < 6; row++) {
      const down = lip + 0.075 + row * (paneH + 0.1);
      if (cy - down - paneH < -hy - 0.05) break;
      for (let x1 = cx - 0.085; x1 - paneW > -hx - paneW; x1 -= paneW * 2.4) {
        const x0 = x1 - paneW;
        panes.push([
          x0,
          front(x0) - down,
          x1,
          front(x1) - down,
          x1,
          front(x1) - down - paneH,
          x0,
          front(x0) - down - paneH,
        ]);
      }
    }

    this.wires = [near.wire, back.wire];
    this.roof = {
      z,
      shape: [
        left,
        front(left),
        cx,
        cy,
        cx + side,
        turned(cx + side),
        cx + side,
        ground,
      ],
      boxes: [
        [b0, front(b0) - lip, b0, head(b0), b1, head(b1), b1, front(b1) - lip],
        [
          b1,
          front(b1) - lip,
          b1,
          head(b1),
          b2,
          head(b1) - 0.36 * (b2 - b1),
          b2,
          front(b2) - lip,
        ],
      ],
      lines,
      panes,
    };
    this.perches = [
      near.seats,
      perch(z, -edge, cx - 0.4 * room(z), front),
      perch(z, b0 + 0.3 * room(z), b1 - 0.3 * room(z), head),
      back.seats,
    ];
  }

  /* --- the leaders ---------------------------------------------------------- */

  /**
   * A point on the figure eight. It is drawn on the screen first and then
   * given a depth, nearer toward the top, so that it always fits the window.
   * It is never quite the same eight twice: one loop grows as the other
   * shrinks, it rocks, it shifts about.
   */
  private along(theta: number, t: number, out: Vec) {
    const c = this.course;
    const d = this.drift;
    const lean = c.lean + c.rock * d.lean(t);
    const a = c.a * (1 + 0.05 * d.a(t));
    const b = c.b * (1 + 0.14 * d.b(t));
    const skew = 0.24 * d.skew(t);
    const tall = 0.22 * d.tall(t);
    const sine = Math.sin(theta);
    // The ends stay where they are; the crossing moves between them.
    const u = a * (sine + skew * (sine * sine - 1));
    const w = 0.86 * b * Math.sin(2 * theta) * (1 + tall * sine);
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
      else {
        this.eight(t, p);
        this.led(t, p);
      }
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
      // The same distance every step, however the curve is drawn; but
      // quicker going down than coming up, and never quite steady.
      this.along(this.theta, t, out);
      this.along(this.theta + 1e-3, t, q);
      const dx = q.x - out.x;
      const dy = q.y - out.y;
      const dz = q.z - out.z;
      const far = Math.hypot(dx, dy, dz) || 1e-6;
      const climb = (dy * UP_Y + dz * UP_Z) / far;
      const pace = (1 - 0.2 * climb) * (1 + 0.07 * this.drift.pace(t));
      this.theta += (this.cruise * pace * STEP) / Math.max(0.2, far / 1e-3);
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

  /**
   * Turns the main leader aside from the eight to wherever it is being led,
   * and lets it back when it is not. What is led is a point that flies as
   * they do, after the hand and then round it; the leader goes over to that
   * point by degrees, and back by degrees.
   */
  private led(t: number, p: Vec) {
    const hand = this.hand;
    const on = !!hand && (hand.held || t - hand.at < GIVEN_UP);
    const c = this.chase;
    this.pull = clamp(this.pull + (on ? 2.4 : -0.7) * STEP, 0, 1);
    if (!on && this.pull === 0) {
      // Left alone: the point keeps up with the leader, ready to be led.
      c.vx = (p.x - c.x) / STEP;
      c.vy = (p.y - c.y) / STEP;
      c.vz = (p.z - c.z) / STEP;
      c.x = p.x;
      c.y = p.y;
      c.z = p.z;
      return;
    }
    // Where it is making for: round the hand, a ring seen from below and
    // one side; or, let go, the leader on the eight.
    let x = p.x;
    let y = p.y;
    let z = p.z;
    if (on) {
      const a = (this.ring += (this.cruise * STEP) / RING);
      z = -0.25 + 0.3 * Math.sin(a + 0.7);
      const s = scaleAt(z);
      x = (hand.x + RING * Math.cos(a)) / s;
      y = (hand.y + 0.5 * RING * Math.sin(a)) / s;
    }
    const dx = x - c.x;
    const dy = y - c.y;
    const dz = z - c.z;
    const far = Math.hypot(dx, dy, dz) || 1e-6;
    // At flying speed, and faster the further there is to go.
    const go = this.cruise * clamp(0.85 + 0.9 * far, 0.9, 1.8);
    const k = Math.min(1, STEP * 4);
    c.vx += ((dx / far) * go - c.vx) * k;
    c.vy += ((dy / far) * go - c.vy) * k;
    c.vz += ((dz / far) * go - c.vz) * k;
    c.x += c.vx * STEP;
    c.y += c.vy * STEP;
    c.z += c.vz * STEP;
    // Smoothly over to it, and smoothly back.
    const w = this.pull * this.pull * (3 - 2 * this.pull);
    p.x += (c.x - p.x) * w;
    p.y += (c.y - p.y) * w;
    p.z += (c.z - p.z) * w;
  }

  /** A band's leader: round its own circle, which drifts to a place of its own. */
  private round(c: Circuit, out: Vec) {
    c.angle += (this.cruise * 0.94 * STEP) / c.r;
    const dx = c.home.x - c.c.x;
    const dy = c.home.y - c.c.y;
    const dz = c.home.z - c.c.z;
    const far = Math.hypot(dx, dy, dz);
    if (far > 1e-3) {
      const go = Math.min(far, 0.14 * STEP) / far;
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
    const flier = hatchFlier(rand);
    const b: Bird = {
      ...flier,
      mode: "fly",
      full: flier.size,
      group: this.main,
      lag: 0,
      lagTo: 0,
      ox: 0,
      oy: 0,
      oz: 0,
      keen: rand() < KEEN ? 0.75 + 0.25 * rand() : 0.1 + 0.3 * rand(),
      pace: 0.95 + 0.1 * rand(),
      spin: 0,
      spinRate: 0,
      spinAt: rand() * TAU,
      spinTilt: rand() * TAU,
      mate: null,
      moveAt: 3 + 20 * rand(),
      upSince: -30,
      perch: 0,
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
      leftAt: 0,
    };
    if (rand() < 0.3) this.circle(b);
    this.enlist(b, this.main);
    return b;
  }

  /** Gives a bird a place in a group: somewhere in it, toward the front. */
  private enlist(b: Bird, g: Group) {
    const rand = this.rand;
    b.group = g;
    b.lag = b.lagTo = rand() ** 1.4;
    do {
      b.ox = rand() * 2 - 1;
      b.oy = rand() * 2 - 1;
      b.oz = rand() * 2 - 1;
    } while (b.ox * b.ox + b.oy * b.oy + b.oz * b.oz > 1);
  }

  /** Sets a bird circling its place, never faster than it can fly. */
  private circle(b: Bird) {
    const rand = this.rand;
    b.spin = 0.08 + 0.12 * rand();
    b.spinRate =
      ((0.45 + 0.4 * rand()) * 0.34 * this.cruise * (rand() < 0.7 ? 1 : -1)) /
      b.spin;
    b.spinTilt = rand() * TAU;
  }

  /** How far a group spreads: how long it is in seconds, and its half-extents. */
  private spread(g: Group, out: Mark) {
    const fit = clamp(Math.min(this.hx, this.hy * 1.3) / 1.5, 0.62, 1.1);
    const k = Math.cbrt(Math.max(g.eased, 3) / 60);
    const s = this.sync;
    out.vx = mix(STRUNG_OUT, CLOSED_UP, s) * k;
    out.x = ROOM.x * k * fit;
    out.y = ROOM.y * k * fit;
    out.z = ROOM.z * k * fit;
    return out;
  }

  /** A bird's place in the air just now, and how fast that is moving. */
  private where(b: Bird, out: Mark) {
    const g = b.group;
    const room = this.spread(g, this.m2);
    const mate = b.mate;
    const h =
      mate && mate.mode === "fly" && mate.group === g && mate.spin > 0
        ? mate
        : b;
    g.trail.at(this.time - h.lag * room.vx, out);
    out.x += h.ox * room.x;
    out.y += h.oy * room.y;
    out.z += h.oz * room.z;
    if (b.spin > 0) {
      // Round and round its place: ahead on one side, back on the other.
      const v = Math.hypot(out.vx, out.vy, out.vz) || 1;
      const tx = out.vx / v;
      const ty = out.vy / v;
      const tz = out.vz / v;
      // Across the way it is going, and the third way.
      let nx = ty * UP_Z - tz * UP_Y;
      let ny = -tx * UP_Z;
      let nz = tx * UP_Y;
      const len = Math.hypot(nx, ny, nz);
      if (len < 0.05) {
        nx = 1;
        ny = 0;
        nz = 0;
      } else {
        nx /= len;
        ny /= len;
        nz /= len;
      }
      const mx = ty * nz - tz * ny;
      const my = tz * nx - tx * nz;
      const mz = tx * ny - ty * nx;
      const r = b.spin * (0.4 + 0.6 * (1 - this.sync));
      const fore = Math.sin(b.spinAt) * r * 1.3;
      const cos = Math.cos(b.spinAt) * r;
      const ct = Math.cos(b.spinTilt) * cos;
      const st = Math.sin(b.spinTilt) * cos;
      out.x += fore * tx + ct * nx + st * mx;
      out.y += fore * ty + ct * ny + st * my;
      out.z += fore * tz + ct * nz + st * mz;
    }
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

    // Whoever has gone is no longer one of them.
    for (const b of this.out) {
      const at = birds.indexOf(b);
      if (at >= 0) birds.splice(at, 1);
    }
    this.out.length = 0;
  }

  private fly(b: Bird, index: number, dt: number) {
    const t = this.time;
    const rand = this.rand;
    const cruise = this.cruise;
    const birds = this.birds;
    const loose = 1 - this.sync;
    let ax = 0;
    let ay = 0;
    let az = 0;
    let most = cruise * 3.2;

    if (b.mode === "fly" && b.landAt && t >= b.landAt) {
      b.mode = "land";
      b.landAt = 0;
    }
    gust(b, dt, rand);

    // Who is about: anyone too close, and the few nearest of its own group.
    const near = this.body * 3;
    const near2 = near * near;
    const nd = this.nd;
    const ni = this.ni;
    let seen = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let j = 0; j < birds.length; j++) {
      if (j === index) continue;
      const o = birds[j];
      if (o.mode === "perch") continue;
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const dz = o.z - b.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < near2 && d2 > 1e-10) {
        const d = Math.sqrt(d2);
        const push = (1 - d / near) / d;
        sx -= dx * push;
        sy -= dy * push;
        sz -= dz * push;
      }
      if (o.mode !== "fly" || o.group !== b.group) continue;
      let at: number;
      if (seen < NEIGHBOURS) at = seen++;
      else if (d2 < nd[NEIGHBOURS - 1]) at = NEIGHBOURS - 1;
      else continue;
      while (at > 0 && nd[at - 1] > d2) {
        nd[at] = nd[at - 1];
        ni[at] = ni[at - 1];
        at--;
      }
      nd[at] = d2;
      ni[at] = j;
    }

    if (b.mode === "land") {
      // Down to its place: from above, slower the nearer it is.
      const slot = this.perches[b.perch].slots[b.slot];
      const dx = slot.x - b.x;
      const dy = slot.y - b.y;
      const dz = slot.z - b.z;
      const far = Math.hypot(dx, dy, dz);
      if (far < 0.024) {
        this.touchDown(b);
        return;
      }
      const over = Math.min(0.1, 0.3 * Math.hypot(dx, dz));
      const len = Math.hypot(dx, dy + over, dz) || 1;
      const speed = Math.min(cruise * 1.05, 0.06 + 1.6 * far);
      ax = ((dx / len) * speed - b.vx) * 4.5;
      ay = (((dy + over) / len) * speed - b.vy) * 4.5;
      az = ((dz / len) * speed - b.vz) * 4.5;
      // Not a straight line down, until the last of it.
      const air = clamp(far / 0.5, 0, 1) * cruise * 0.6;
      ax += air * b.gx;
      ay += air * 0.6 * b.gy;
      az += air * b.gz;
      most = cruise * 4.5;
      b.flare = clamp(1 - (far - 0.03) / 0.3, 0, 1);
    } else if (b.mode === "leave") {
      // Up and out, toward you, growing as it comes.
      const e = this.exit;
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const dz = e.z - b.z;
      const far = Math.hypot(dx, dy, dz) || 1e-6;
      const speed = cruise * 1.15;
      ax = ((dx / far) * speed - b.vx) * 3 + cruise * 0.3 * b.gx;
      ay = ((dy / far) * speed - b.vy) * 3;
      az = ((dz / far) * speed - b.vz) * 3;
      most = cruise * 3.6;
      b.lift = Math.max(b.lift, 0.35);
      const s = scaleAt(b.z);
      const size = this.exitLen / (this.body * this.unit * s);
      b.size += (size - b.size) * Math.min(1, dt * 2.5);
      const up = b.y * s > this.hy * 0.3 && b.vy > 0;
      if ((up && t - b.leftAt > 0.9) || far < 0.1 || t - b.leftAt > 5) {
        this.handOver(b);
        return;
      }
    } else {
      b.flare = 0;
      b.size += (b.full - b.size) * Math.min(1, dt * 0.7);

      // Its place drifts: along the flock, and off to one side or the
      // other.
      b.lag += (b.lagTo - b.lag) * Math.min(1, dt / 3.5);
      const keep = Math.max(0, 1 - dt / 7);
      const knock = Math.sqrt((2 * dt) / 7) * 1.7;
      b.ox = b.ox * keep + (rand() - 0.5) * knock;
      b.oy = b.oy * keep + (rand() - 0.5) * knock;
      b.oz = b.oz * keep + (rand() - 0.5) * knock;
      const out = Math.hypot(b.ox, b.oy, b.oz);
      if (out > 1.15) {
        b.ox *= 1.15 / out;
        b.oy *= 1.15 / out;
        b.oz *= 1.15 / out;
      }
      b.spinAt += b.spinRate * (1 + 0.5 * b.gy) * dt;

      const q = this.where(b, this.m1);
      const ex = q.x - b.x;
      const ey = q.y - b.y;
      const ez = q.z - b.z;
      const far = Math.hypot(ex, ey, ez);
      // Anywhere near its place will do; the further out of it, the harder
      // it makes for it.
      const slack = b.spin > 0 ? 0.02 : mix(0.03, 0.14, loose);
      const pull = far > slack ? (1.7 * (far - slack)) / far : 0;

      // The way its neighbours are going, the ones ahead counting most;
      // and where they are.
      let mvx = q.vx;
      let mvy = q.vy;
      let mvz = q.vz;
      let mcx = 0;
      let mcy = 0;
      let mcz = 0;
      if (seen > 0) {
        let sum = 0;
        mvx = mvy = mvz = 0;
        for (let i = 0; i < seen; i++) {
          const o = birds[ni[i]];
          const dx = o.x - b.x;
          const dy = o.y - b.y;
          const dz = o.z - b.z;
          const d = Math.sqrt(nd[i]) || 1;
          const w = 1 + (0.7 * (dx * b.fx + dy * b.fy + dz * b.fz)) / d;
          mvx += w * o.vx;
          mvy += w * o.vy;
          mvz += w * o.vz;
          mcx += w * dx;
          mcy += w * dy;
          mcz += w * dz;
          sum += w;
        }
        mvx /= sum;
        mvy /= sum;
        mvz /= sum;
        mcx /= sum;
        mcy /= sum;
        mcz /= sum;
      }
      const keen = mix(b.keen, 1, this.sync * this.sync);
      const huddle = 0.4 * loose;
      let wx = mix(mvx, q.vx, keen) + pull * ex + huddle * mcx;
      let wy = mix(mvy, q.vy, keen) + pull * ey + huddle * mcy;
      let wz = mix(mvz, q.vz, keen) + pull * ez + huddle * mcz;
      const want = Math.hypot(wx, wy, wz) || 1;
      // Downhill is quicker than up; and the further behind, the faster.
      const climb = (wy * UP_Y + wz * UP_Z) / want;
      const speed =
        clamp(
          want,
          cruise * 0.62,
          cruise * (1.35 + 0.55 * clamp(far / 0.8, 0, 1)),
        ) *
        b.pace *
        (1 - 0.2 * climb);
      wx *= speed / want;
      wy *= speed / want;
      wz *= speed / want;
      const air = cruise * mix(0.1, 0.8, loose);
      ax = (wx - b.vx) * 3.4 + air * b.gx;
      ay = (wy - b.vy) * 3.4 + air * 0.7 * b.gy;
      az = (wz - b.vz) * 3.4 + air * b.gz;
      most += cruise * 2 * b.lift;

      if (t >= b.moveAt) {
        // Now and then it works its way to another part of the flock, and
        // takes up circling or gives it up: on its own, or with whoever is
        // nearest.
        b.lagTo = rand() ** 1.4;
        b.moveAt = t + 7 + 20 * rand();
        b.mate = null;
        b.spin = 0;
        if (rand() < 0.3) {
          this.circle(b);
          const o = seen > 0 ? birds[ni[0]] : null;
          if (o && !o.landAt && !o.mate && rand() < 0.5) {
            o.mate = b;
            o.spin = b.spin;
            o.spinRate = b.spinRate;
            o.spinTilt = b.spinTilt;
            o.spinAt = b.spinAt + Math.PI * (0.7 + 0.6 * rand());
            o.moveAt = b.moveAt;
          }
        }
      }
    }

    // Keeping clear of the others in the air.
    const clear = cruise * 3.8 * (1 - 0.8 * b.flare);
    ax += sx * clear;
    ay += sy * clear;
    az += sz * clear;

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
    const top = cruise * 2.1;
    if (v > top) {
      b.vx *= top / v;
      b.vy *= top / v;
      b.vz *= top / v;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    pose(b, dt, b.vx, b.vy, b.vz, ax, ay, az, cruise * 1.7);

    // Wings: climbing, catching up and getting off a perch are work; coming
    // down is not, until the brakes go on.
    const speed = Math.max(v, 1e-4);
    const climb = (b.vy * UP_Y + b.vz * UP_Z) / speed;
    const thrust = (ax * b.fx + ay * b.fy + az * b.fz) / (cruise * 2);
    let effort = 1 + 1.1 * climb + 0.5 * thrust + 0.7 * b.lift;
    if (b.flare > 0.15) effort = Math.max(effort, 1.2 + 0.4 * b.flare);
    const dive = b.flare > 0 ? 0 : clamp((-climb - 0.3) * 1.6, 0, 0.7);
    wings(b, t, dt, effort, dive, rand);
  }

  /* --- sitting -------------------------------------------------------------- */

  private touchDown(b: Bird) {
    const slot = this.perches[b.perch].slots[b.slot];
    b.mode = "perch";
    b.face = Math.abs(b.vx) > 0.02 ? Math.sign(b.vx) : b.face;
    // The last little way is a step along the perch.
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
    b.mate = null;
    b.spin = 0;
    b.size = b.full;
  }

  private sit(b: Bird, dt: number) {
    const t = this.time;
    const rand = this.rand;
    const slots = this.perches[b.perch].slots;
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

    // Looking about, and sometimes a step along the perch.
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
    if (b.slot >= 0) this.perches[b.perch].slots[b.slot].bird = null;
    b.slot = -1;
    b.mode = "fly";
    b.landAt = 0;
    b.leaveAt = 0;
    b.joining = null;
    b.hop = 0;
    b.flare = 0;
    b.lift = 1;
    b.flap = 1;
    b.beat = 0.9;
    b.glideUntil = 0;
    b.flapUntil = this.time + 2 + 2 * rand();
    b.upSince = this.time;
    b.vx = (b.face * 0.3 + (rand() - 0.5) * 0.4) * cruise;
    b.vy = (0.45 + 0.3 * rand()) * cruise;
    b.vz = (rand() - 0.6) * 0.4 * cruise;
    const v = Math.hypot(b.vx, b.vy, b.vz);
    b.fx = b.vx / v;
    b.fy = b.vy / v;
    b.fz = b.vz / v;
    this.enlist(b, this.bands.includes(g) || g === this.main ? g : this.main);
  }

  /** Seats birds in a row on a perch, as near to x as there is room. */
  private seat(party: Bird[], perch: number, x: number) {
    const slots = this.take(perch, x, party.length);
    party.forEach((b, i) => {
      const at = slots[i];
      if (at === undefined) return;
      const slot = this.perches[perch].slots[at];
      slot.bird = b;
      b.mode = "perch";
      b.perch = perch;
      b.slot = at;
      b.x = slot.x;
      b.y = slot.y;
      b.z = slot.z;
    });
  }

  /**
   * Finds room for so many on a perch, working outward from x (on the
   * screen). A gap is left here and there, as birds do (`gaps`: how often).
   */
  private take(perch: number, x: number, count: number, gaps = 0.24) {
    const rand = this.rand;
    const p = this.perches[perch];
    const slots = p.slots;
    const s = scaleAt(p.z);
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
        if (rand() < gaps) continue;
        found.push(i);
      }
    }
    return found.sort((a, b) => a - b);
  }

  /* --- what happens next ---------------------------------------------------- */

  private direct(dt: number) {
    const t = this.time;
    const rand = this.rand;
    const p = this.plan;
    const together = t < p.together;
    // Parties are sized for sixty birds, and grow with the flock.
    const crowd = this.birds.length / 60;

    // The mood: tight, ordinary or ragged, for a quarter of a minute or so.
    if (t >= p.mood) {
      const r = rand();
      this.syncGoal =
        r < 0.28
          ? 0.93 + 0.07 * rand()
          : r < 0.72
            ? 0.45 + 0.3 * rand()
            : 0.06 + 0.26 * rand();
      p.mood = t + 8 + 11 * rand();
    }
    // Led about, they close up behind whoever is leading them.
    const goal = together ? 1 : Math.max(this.syncGoal, 0.85 * this.pull);
    this.sync += (goal - this.sync) * Math.min(1, dt / (2.2 - this.pull));

    if (t >= p.swerve) {
      this.swerve();
      p.swerve = t + 5 + 7 * rand();
    }
    if (t >= p.wheel) {
      if (!this.wheel) this.wheelRound();
      p.wheel = t + 18 + 22 * rand();
    }
    if (t >= p.glide) {
      // Flying as one, they set their wings as one.
      if (this.sync > 0.75) {
        const until = t + 0.45 + 0.5 * rand();
        for (const b of this.birds) {
          if (b.mode !== "fly" || b.group !== this.main || b.lift > 0.05)
            continue;
          b.glideUntil = until + 0.2 * rand();
          b.flapUntil = b.glideUntil + 0.5 + rand();
        }
      }
      p.glide = t + 4 + 7 * rand();
    }

    if (this.roost) return this.settle(dt);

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
              ? Math.round((3 + 5 * rand()) * crowd)
              : Math.round((8 + 7 * rand()) * crowd);
        this.comeDown(Math.min(size, most - sitting, free - 10));
      }
      p.land = t + 6 + 9 * rand();
    }
    if (t >= p.rise) {
      this.goUp(crowd);
      p.rise = t + 8 + 11 * rand();
    }
    if (t >= p.flush) {
      if (settled < Math.max(4, this.birds.length * 0.18)) {
        // Not enough sitting to be worth it yet: fill the perches first.
        p.flush = t + 9;
        p.land = Math.min(p.land, t + 1);
      } else if (this.flockNear() || t >= p.flush + 7) {
        this.everyoneUp();
        p.together = t + 20 + 10 * rand();
        p.flush = t + 55 + 35 * rand();
        p.land = p.together + 1 + 3 * rand();
        p.split = Math.max(p.split, p.together + 4 + 9 * rand());
      }
    }
    if (t >= p.split) {
      if (!together && this.bands.length < 2) this.breakAway(crowd);
      p.split = t + 17 + 20 * rand();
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

  /** Is anyone still sitting, waiting to join this band? */
  private due(g: Group) {
    return this.birds.some((b) => b.joining === g);
  }

  /** Is the main flock coming past the birds that are sitting? */
  private flockNear() {
    const m = this.m1;
    this.main.trail.newest(m);
    const s = scaleAt(m.z);
    const x = (m.x + m.vx * 0.6) * s;
    const y = (m.y + m.vy * 0.6) * s;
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
    const size = (0.12 + 0.22 * rand()) * clamp(this.course.b / 0.5, 0.6, 1.1);
    const c = Math.cos(turn) * size;
    const s = Math.sin(turn) * size * 0.6;
    this.swerves.push({
      from: this.time,
      lasts: 1.7 + 1.6 * rand(),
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
      r: clamp(room * (0.5 + 0.2 * this.rand()), 0.18, 0.38),
      angle: 0,
      t,
      n,
    };
  }

  /**
   * The birds that are free to be sent somewhere: of the main flock, and up
   * for a while; or, when everyone is coming down, anyone in the air.
   */
  private free(roosting = false) {
    const t = this.time;
    const lone = this.roost?.lone;
    return this.birds.filter(
      (b) =>
        b.mode === "fly" &&
        !b.landAt &&
        b !== lone &&
        (roosting
          ? t - b.upSince > 1
          : b.group === this.main && t - b.upSince > 6),
    );
  }

  /** A party leaves the flock to sit down. */
  private comeDown(size: number, roosting = false) {
    const rand = this.rand;
    const free = this.free(roosting);
    if (roosting) size = Math.min(size, free.length);
    if (size < 1 || free.length < size) return;

    const m = this.m1;
    this.main.trail.newest(m);
    const s = scaleAt(m.z);
    const at = m.x * s;

    // Where: wherever there is most room, as a rule; the roof for choice
    // when the flock is over that way, and the box on it only for a few.
    const room = this.perches.map((p) => p.slots.filter((q) => !q.bird).length);
    const over = at < this.roof.shape[2] + 0.4 ? 1.6 : 0.35;
    const odds = [
      room[0],
      room[1] * over,
      roosting || size <= room[2] * 0.6 ? room[2] : 0,
      room[3] * 0.8,
    ];
    let pick = rand() * (odds[0] + odds[1] + odds[2] + odds[3]);
    let perch = 0;
    while (perch < 3 && pick >= odds[perch]) pick -= odds[perch++];
    const p = this.perches[perch];
    const ends = [p.slots[0], p.slots[p.slots.length - 1]];
    const height = ((ends[0].y + ends[1].y) / 2) * scaleAt(p.z);
    // With everyone coming down there may be no seats to spare for gaps.
    const spare = (room[0] + room[1] + room[2] + room[3]) / free.length;
    const gaps = !roosting ? 0.24 : spare > 1.7 ? 0.2 : spare > 1.3 ? 0.08 : 0;

    // A place ahead of the flock, as far along as it is down, so that the
    // way there is a slant and not a drop. If that is off the edge, they
    // turn back for one behind.
    const edge = this.hx - 0.25;
    const drop = Math.max(0.15, m.y * s - height);
    const ahead = (Math.sign(m.vx) || 1) * drop * (0.9 + 0.9 * rand());
    let x = at + ahead;
    if (Math.abs(x) > edge) x = at - ahead;
    x = clamp(x, -edge, edge);
    const slots = this.take(perch, x, size, gaps);
    if (!slots.length) return;

    // The ones nearest it go, the nearest first.
    const mid = p.slots[slots[slots.length >> 1]];
    const reach = (b: Bird) =>
      Math.hypot(b.x - mid.x, b.y - mid.y, (b.z - mid.z) * 0.6);
    free.sort((a, b) => reach(a) - reach(b));
    const party = free.slice(0, slots.length);
    const order = party.map((b, i) => ({ b, i }));
    // Left to right in the air is left to right sitting, so that no two
    // cross on the way down.
    order.sort((a, b) => a.b.x * scaleAt(a.b.z) - b.b.x * scaleAt(b.b.z));
    order.forEach(({ b, i }, k) => {
      const slot = p.slots[slots[k]];
      slot.bird = b;
      b.perch = perch;
      b.slot = slots[k];
      b.mate = null;
      b.spin = 0;
      b.landAt = this.time + 0.01 + i * (0.05 + 0.12 * rand());
    });
  }

  /** A few get up: to rejoin the flock, or to go round on their own. */
  private goUp(crowd: number) {
    const rand = this.rand;
    const t = this.time;
    const ready = this.birds.filter(
      (b) => b.mode === "perch" && !b.leaveAt && t - b.since > 5,
    );
    if (!ready.length) return;
    const first = ready[Math.floor(rand() * ready.length)];
    const row = ready
      .filter((b) => b.perch === first.perch)
      .sort((a, b) => a.slot - b.slot);
    const r = rand();
    const size =
      r < 0.2
        ? 1 + Math.floor(2 * rand())
        : Math.round((3 + 7 * rand()) * crowd);
    const at = row.indexOf(first);
    const from = clamp(
      at - Math.floor(rand() * size),
      0,
      Math.max(0, row.length - size),
    );
    const party = row.slice(from, from + size);

    let g = this.main;
    if (party.length >= 4 && rand() < 0.3 && this.bands.length < 2) {
      // Their own circuit, starting from where they sat.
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
      b.leaveAt = t + 0.02 + Math.abs(i - start) * (0.05 + 0.08 * rand());
      b.joining = g;
    });
  }

  /** Everyone sitting, and on the way down, takes off: a wave along the row. */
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
        b.leaveAt = t + Math.min(1.4, far * 0.6) + 0.3 * rand();
        continue;
      }
      // On its way down: it turns back.
      this.perches[b.perch].slots[b.slot].bird = null;
      b.slot = -1;
      b.landAt = 0;
      if (b.mode === "land") b.mode = "fly";
    }
  }

  /** A few near one another leave the flock for a circuit of their own. */
  private breakAway(crowd: number) {
    const rand = this.rand;
    const free = this.free();
    if (free.length < 20) return;
    const seed = free[Math.floor(rand() * free.length)];
    const reach = (b: Bird) =>
      Math.hypot(b.x - seed.x, b.y - seed.y, b.z - seed.z);
    free.sort((a, b) => reach(a) - reach(b));
    const size = Math.min(
      Math.round((5 + 8 * rand()) * crowd),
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
    const room = this.spread(g, this.m2);
    for (const b of party) {
      b.group = g;
      b.mate = null;
      b.lag = b.lagTo = 0.15 * rand();
      b.ox = clamp((b.x - c.x) / room.x, -1, 1);
      b.oy = clamp((b.y - c.y) / room.y, -1, 1);
      b.oz = clamp((b.z - c.z) / room.z, -1, 1);
    }
  }

  /**
   * A new band: a leader that sets off from a point in a direction and
   * curls round into a circle, which then drifts to a patch of sky. It is
   * either already flying that way or, leaving a perch, starts from rest.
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
        until: at + 11 + 12 * rand(),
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
      } else if (far < 0.4 && b.mode !== "leave") {
        const push = (this.cruise * 1.6 * (1 - far / 0.4)) / (far || 1);
        b.vx += dx * push;
        b.vy += dy * push;
        if (b.mode === "land") {
          this.perches[b.perch].slots[b.slot].bird = null;
          b.slot = -1;
          b.mode = "fly";
        }
        b.landAt = 0;
        b.glideUntil = 0;
      }
    }
  }

  /**
   * A finger or a mouse going over what they sit on (a place on the screen,
   * measured as for startle). On a wire, whoever is sitting along it within
   * reach takes off, the nearest first; anywhere on the building, everyone
   * on its roof does. So does anyone it comes right up to; and whoever was
   * on the way down to sit there thinks better of it.
   */
  shoo(x: number, y: number) {
    const rand = this.rand;
    const t = this.time;
    const near = Math.max(0.05, 14 / this.unit);
    const reach = 0.6;
    // Which of the perches it is on: a wire is as wide as a bird is tall.
    const on = this.perches.map(() => false);
    this.wires.forEach((w, i) => {
      const u = (x - w.x0) / (w.x1 - w.x0);
      const at = mix(w.y0, w.y1, u) - w.sag * 4 * u * (1 - u);
      if (Math.abs(y - at) < near) on[i ? 3 : 0] = true;
    });
    // The building: under its roofline, or under the top of what stands on it.
    const [x0, y0, x1, y1, x2, y2] = this.roof.shape;
    const top =
      x <= x1
        ? mix(y0, y1, (x - x0) / (x1 - x0))
        : mix(y1, y2, (x - x1) / (x2 - x1));
    let roof = x < x2 + near && y < top + near;
    for (const q of this.roof.boxes) {
      const lid = mix(q[3], q[5], (x - q[0]) / (q[4] - q[0]));
      roof ||= x > q[0] - near && x < q[4] + near && y < lid + near;
    }
    on[1] = on[2] = roof;

    for (const b of this.birds) {
      if (b.slot < 0 || b.mode === "leave") continue;
      const slot = this.perches[b.perch].slots[b.slot];
      const s = scaleAt(slot.z);
      const along = Math.abs(slot.x * s - x);
      const far = Math.hypot(slot.x * s - x, slot.y * s - y);
      const whole = b.perch === 1 || b.perch === 2;
      const touched = on[b.perch] && (whole || along < reach);
      if (!touched && far > 2 * near) continue;
      if (b.mode === "perch") {
        // (Not the instant it has sat down.)
        if (b.leaveAt || t - b.since < 0.4) continue;
        b.leaveAt = t + 0.02 + (touched ? along : far) * 0.5 + 0.1 * rand();
        b.joining = this.main;
      } else {
        slot.bird = null;
        b.slot = -1;
        b.landAt = 0;
        if (b.mode === "land") b.mode = "fly";
      }
    }
  }

  /**
   * Somebody is leading them, with a finger or a mouse: the main flock makes
   * for that place on the screen (measured as for startle), and goes round
   * it when it gets there. Birds still come down to sit and go off on their
   * own as they please. `held` is a finger that is down, followed until it
   * lifts; a mouse is given up on when it has not moved for a while.
   */
  beckon(x: number, y: number, held: boolean) {
    const hand = (this.hand ??= { x, y, at: 0, held });
    hand.x = clamp(x, -this.hx + 0.12, this.hx - 0.12);
    hand.y = clamp(y, -this.hy + 0.2, this.hy - 0.12);
    hand.at = this.time;
    hand.held = held;
  }

  /** Nobody is leading them any more. */
  letBe() {
    this.hand = null;
  }

  /**
   * Whoever was leading them is leaving, up the page, and one bird goes
   * too: the one nearest that place on the screen. It is out of the flock at
   * once, and where it is in the picture is what comes back. The rest come
   * down to sit, without hanging about, until they are roused.
   */
  comeAway(x: number, y: number): Crossing | null {
    const t = this.time;
    let one = this.roost?.lone ?? null;
    if (!one || !this.birds.includes(one)) {
      one = null;
      let least = Infinity;
      for (const b of this.birds) {
        if (b.mode === "leave") continue;
        const s = scaleAt(b.z);
        // Somebody in the air and near, for choice.
        const cost =
          Math.hypot(b.x * s - x, b.y * s - y) +
          0.4 * Math.abs(b.z + 0.3) +
          (b.mode === "fly" && !b.landAt ? 0 : 10);
        if (cost < least) {
          least = cost;
          one = b;
        }
      }
    }
    if (!one) return null;
    if (one.slot >= 0) this.perches[one.perch].slots[one.slot].bird = null;
    const from = this.crossing(one);
    this.birds.splice(this.birds.indexOf(one), 1);
    for (const b of this.birds) {
      if (b.mate === one) b.mate = null;
      // Nobody who was about to get up does.
      if (b.mode === "perch") {
        b.leaveAt = 0;
        b.joining = null;
      }
    }
    this.hand = null;
    this.roost = {
      since: t,
      lone: null,
      len: 0,
      next: t,
      quiet: 0,
      hurry: true,
    };
    return from;
  }

  /** Are they still on their way down to sit, having been left? */
  get settling() {
    const r = this.roost;
    return (
      !!r &&
      this.time - r.since < 25 &&
      this.birds.some((b) => b.mode !== "perch")
    );
  }

  /**
   * Birds flying in from the page above: they arrive close to you, as big
   * as they were drawn up there, and fall in with the flock.
   */
  welcome(arrivals: Crossing[]) {
    const z = -0.8;
    const s = scaleAt(z);
    const u = this.unit;
    for (const a of arrivals) {
      const b = this.hatch();
      const from = a.bird;
      if (from) {
        b.beat = from.beat;
        b.rate = from.rate;
        b.flap = from.flap;
        b.power = from.power;
        b.tuck = from.tuck;
        b.fx = from.fx;
        b.fy = from.fy;
        b.fz = from.fz;
        b.ux = from.ux;
        b.uy = from.uy;
        b.uz = from.uz;
      }
      b.x = (a.x / u - this.hx) / s;
      b.y = (this.hy - a.y / u) / s;
      b.z = z;
      b.vx = a.vx / u / s;
      b.vy = -a.vy / u / s;
      b.vz = 0.3 * this.cruise;
      b.size = a.len / (this.body * u * s);
      b.lag = b.lagTo = 0.15 + 0.5 * this.rand();
      b.upSince = this.time;
      b.spin = 0;
      this.birds.push(b);
    }
  }

  /**
   * The end of the show. Everyone comes down to sit, a party at a time, bar
   * one; when the rest are down, that one leaves for the top of the window,
   * toward you, until it is drawn `len` pixels long. Then it is no longer in
   * the flock, and is waiting in `departed`. False if there is no bird to
   * send.
   */
  sendOff(len: number) {
    if (this.roost) return true;
    // The one: somebody near the front and the middle, for choice.
    let lone: Bird | null = null;
    let least = Infinity;
    for (const b of this.birds) {
      if (b.mode !== "fly" || b.landAt) continue;
      const s = scaleAt(b.z);
      const cost =
        Math.abs(b.x * s) / this.hx +
        Math.abs(b.y * s - 0.1 * this.hy) / this.hy +
        0.8 * Math.abs(b.z + 0.5);
      if (cost < least) {
        least = cost;
        lone = b;
      }
    }
    if (!lone) {
      lone = this.birds.find((b) => b.mode === "perch") ?? null;
      if (!lone) return false;
      this.takeOff(lone, this.main);
    }
    lone.mate = null;
    lone.spin = 0;
    lone.keen = 1;
    const t = this.time;
    this.roost = {
      since: t,
      lone,
      len,
      next: t + 0.3,
      quiet: 0,
      hurry: false,
    };
    // Nobody who was about to get up does.
    for (const b of this.birds) {
      if (b.mode !== "perch") continue;
      b.leaveAt = 0;
      b.joining = null;
    }
    return true;
  }

  /** Everyone is to sit: sends the next party down, and the one off after. */
  private settle(dt: number) {
    const r = this.roost!;
    const t = this.time;
    const rand = this.rand;
    // Bands come home first.
    for (const g of this.bands) {
      for (const b of this.birds) {
        if (b.group === g) this.enlist(b, this.main);
        if (b.joining === g) b.joining = this.main;
      }
    }
    this.bands.length = 0;

    let up = 0;
    let down = true;
    for (const b of this.birds) {
      if (b === r.lone || b.mode === "leave") continue;
      if (b.mode !== "perch" || b.leaveAt) down = false;
      if (b.mode === "fly" && !b.landAt) up++;
    }
    if (up > 0 && t >= r.next) {
      const crowd = this.birds.length / 60;
      const party = r.hurry ? 12 + 10 * rand() : 7 + 8 * rand();
      this.comeDown(Math.round(party * crowd), true);
      r.next = t + (r.hurry ? 0.04 + 0.08 * rand() : 0.45 + 0.6 * rand());
    }
    r.quiet = down ? r.quiet + dt : 0;

    // The rest are down (or have had long enough): off it goes.
    const b = r.lone;
    if (!b || b.mode !== "fly" || (r.quiet < 1 && t - r.since < 20)) return;
    const s = scaleAt(-0.8);
    const x = b.x * scaleAt(b.z) + (Math.sign(b.vx) || 1) * 0.3;
    this.exit.x = clamp(x, -0.55 * this.hx, 0.55 * this.hx) / s;
    this.exit.y = (0.6 * this.hy) / s;
    this.exit.z = -0.8;
    this.exitLen = r.len;
    b.mode = "leave";
    b.leftAt = t;
  }

  /**
   * Undoes the end of the show: everyone gets up again and the flock flies
   * as before. (The one that left stays gone.)
   */
  rouse() {
    if (!this.roost) return;
    this.roost = null;
    this.everyoneUp();
    const t = this.time;
    const p = this.plan;
    p.together = t + 14;
    p.land = p.together + 2;
    p.rise = p.land + 8;
    p.split = p.together + 6;
    p.flush = t + 60;
  }

  /** Where a bird is in the picture, for whoever takes it on. */
  private crossing(b: Bird): Crossing {
    const s = scaleAt(b.z);
    const u = this.unit;
    // If it is coming nearer, that moves it on the screen as well.
    const zoom = ((-s * s) / FOCAL) * b.vz;
    return {
      x: (this.hx + b.x * s) * u,
      y: (this.hy - b.y * s) * u,
      vx: (b.vx * s + b.x * zoom) * u,
      vy: -(b.vy * s + b.y * zoom) * u,
      len: this.body * u * s * b.size,
      bird: b,
    };
  }

  private handOver(b: Bird) {
    this.departed.push(this.crossing(b));
    this.out.push(b);
    if (this.roost?.lone === b) this.roost.lone = null;
  }
}
