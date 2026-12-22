import { cable, into } from "./bridge";
import type { Building } from "./city";
import {
  again,
  BRIDGE,
  course,
  type Course,
  END,
  type Gate,
  legAt,
  type Mote,
  SHORE,
  stoop,
} from "./course";
import { DETAIL, SUNSET, WAVES } from "./glsl";
import {
  add,
  clamp,
  cross,
  dice,
  dot,
  ease,
  mix,
  scale,
  smooth,
  sub,
  unit,
  type V3,
} from "./math";
import type { Letters, Page } from "./page";

/**
 * The flight: where the bird is, what it has caught and what it has hit, how
 * far each wave has got, and where to watch it all from. It draws nothing
 * and knows nothing of the screen; the renderer (world.ts) and the sound
 * (sound.ts) are told what has happened and make of it what they like.
 */

/* --- how it flies ---------------------------------------------------------- */

/** World units a second, when nothing is hurrying it. */
const CRUISE = 50;
/** And how much more, beating hard. */
const HURRY = 34;
/** The bird, bill to tail. */
export const BIRD = 2.3;
/** How near is near enough to catch something. */
const REACH = 4.4;
/** From this near it comes to you. */
const DRAWN = 11;
/** One more bird joins for every so many caught. */
const JOINS = 4;
export const MOST_BIRDS = 30;
/** How hard it is pulled to where it is wanted, and held back. */
const SPRING = 9.5;
const DRAG = 4.9;
/**
 * And the most it will hurry over that, however far off that is: world units
 * a second across, and up and down.
 */
const ACROSS = 38;
const UP = 24;
/** How far ahead the autopilot looks, in seconds. */
const SEEN = 1.7;
/** From the page to the air, in seconds. */
const TAKE_OFF = 3.7;
/**
 * Going home: when each wave starts to be taken back in, the first of them
 * last; how long that takes; and when there is nothing left but paper. All in
 * seconds, from when it goes.
 */
const UNDONE = [2.15, 1.8, 1.45, 1.1, 0.75, 0.7];
const TAKES = 0.6;
export const HOME = 2.75;

/** What the player is asking for. */
export interface Wish {
  /** Where to be in the way through: -1 to 1, across and up. */
  x: number;
  y: number;
  /** Beat harder. */
  hurry: boolean;
}

export type Happening =
  | { what: "off" }
  | { what: "caught"; count: number; leg: number }
  | { what: "joined"; birds: number }
  | { what: "gate"; wave: number }
  | { what: "missed" }
  | { what: "hit" }
  | { what: "end" }
  | { what: "home" };

export interface Wave {
  at: V3;
  /** Seconds since it was let go. Less than nothing: not yet. */
  since: number;
  radius: number;
}

export interface Watch {
  eye: V3;
  ahead: V3;
  up: V3;
  fov: number;
}

interface Follower {
  at: V3;
  was: V3;
  /** Its place in the flock, from the one you fly. */
  place: V3;
  beat: number;
  rate: number;
  seed: number;
  bank: number;
  /** Seconds since it came. */
  since: number;
  leaving: number;
}

interface Bit {
  at: V3;
  going: V3;
  life: number;
  lasts: number;
  size: number;
  tint: V3;
  kind: number;
  seed: number;
}

export interface Obstacles {
  letters: Letters | null;
  buildings: Building[];
  boats: { x: number; z: number; r: number; tall: number }[];
  ground: (x: number, z: number) => number;
}

export class Flight {
  readonly course: Course;
  time = 0;
  at: V3;
  speed = 0;
  /** Sideways and up, a second. */
  private vx = 0;
  private vy = 0;
  /** How much of that is only the way going round a bend. */
  private bend = [0, 0];
  bank = 0;
  pitch = 0;
  yaw = 0;
  beat = 0;
  power = 0.8;
  flap = 1;
  tuck = 0;
  fan = 0.2;
  /** How much of a hurry it is in, 0 to 1. */
  rush = 0;
  private burst = 0;
  /** Since it hit something: falls from 1 to 0. */
  knock = 0;
  private safe = 0;
  hits = 0;
  caught = 0;
  done = false;
  /** How long it has been going since the end. */
  after = 0;
  readonly waves: Wave[];
  readonly flock: Follower[] = [];
  readonly bits: Bit[] = [];
  readonly happened: Happening[] = [];
  watch: Watch;
  sun: { toward: V3; low: number; up: number };
  private random = dice(3);
  private start: { eye: V3; size: number };
  private at0: V3;
  private cameraX: number;
  private cameraY: number;
  private roll = 0;
  /** How far the camera has been lifted over what it would have gone into. */
  private lift = 0;
  /** And how far to the side; and which side of each of the boats it went. */
  private aside = 0;
  private sides = new Map<Obstacles["boats"][number], number>();
  private shake = 0;
  private fov: number;
  private wander = 0;
  private gliding = 0;
  /** Once it is going home: for how long it has been, and what it left. */
  private going: { since: number; speed: number; watch: Watch } | null = null;
  /** Less swinging about, for whoever has asked for less motion. */
  calm = false;

  constructor(
    page: Page,
    /** What the window showed: its middle on the page, and its height, in the world. */
    from: { x: number; z: number; tall: number },
    private wide: number,
    private things: Obstacles,
    /** How long the drawn bird was, in the world. */
    size: number,
  ) {
    const [x] = page.place(page.perch.x, page.perch.y);
    // (A tall window shows less to either side, so less goes on there.)
    this.course = course(
      x,
      page.name.x,
      mix(0.66, 0.8, clamp((wide - 0.5) / 0.8)),
    );
    this.at = [x, 0, 0];
    this.at0 = [x, 0, 0];
    this.fov = this.view(0);
    this.start = {
      eye: [from.x, from.tall / 2 / Math.tan(this.fov / 2), from.z],
      size,
    };
    this.cameraX = x;
    this.cameraY = 10;
    this.waves = Array.from({ length: WAVES }, () => ({
      at: [0, 0, 0] as V3,
      since: -1,
      radius: 0,
    }));
    this.watch = {
      eye: this.start.eye,
      ahead: [0, -1, 0],
      up: [0, 0, -1],
      fov: this.fov,
    };
    this.sun = this.sunAt();
    // Nothing to catch is inside anything.
    for (const mote of this.course.motes) {
      const [mx, , mz] = mote.at;
      let under = things.letters ? this.lettersNear(mx, mz, 3) : 0;
      for (const b of things.buildings)
        if (
          Math.abs(b.x - mx) < b.w / 2 + 3 &&
          Math.abs(b.z - mz) < b.d / 2 + 3
        )
          under = Math.max(under, b.from + b.tall);
      if (under > 60) mote.at[0] = this.course.x(mz);
      else mote.at[1] = Math.max(mote.at[1], under + 4);
      for (const b of things.boats) {
        const off = Math.hypot(b.x - mx, b.z - mz);
        const room = b.r + 9;
        if (off < room && mote.at[1] < b.tall)
          mote.at[0] = b.x + Math.sign(mx - b.x || 1) * room;
      }
    }
  }

  /** The window has changed shape. */
  fit(wide: number) {
    this.wide = wide;
  }

  /** How much the camera takes in: more across a tall window. */
  private view(rush: number) {
    const base = this.wide > 1 ? 0.98 : 1.24;
    return base + (this.calm ? 0.05 : 0.2) * rush;
  }

  private lettersNear(x: number, z: number, r: number) {
    const f = this.things.letters?.heightAt;
    if (!f) return 0;
    return Math.max(
      f(x, z),
      f(x - r, z),
      f(x + r, z),
      f(x, z - r),
      f(x, z + r),
    );
  }

  /** How much of the push from a gate is left. */
  get burstNow() {
    return this.burst;
  }
  get leg() {
    return legAt(this.at[2]);
  }
  /** The last wave that has been let go, or -1. */
  get reached() {
    let top = -1;
    this.waves.forEach((w, i) => {
      if (w.since >= 0) top = i;
    });
    return top;
  }
  get total() {
    return this.course.motes.length;
  }
  /** How far there is to go from the middle of the way: across, and up. */
  get room() {
    const z = this.at[2];
    return [this.course.wide(z), this.course.tall(z)];
  }
  /** Where it is in that, as a wish would put it; or will be, if let go. */
  where(soon = 0) {
    const [x, y, z] = this.at;
    const [wide, tall] = this.room;
    return [
      (x + (this.vx - this.bend[0]) * soon - this.course.x(z)) / wide,
      (y + (this.vy - this.bend[1]) * soon - this.course.y(z)) / tall,
    ];
  }

  private sunAt() {
    let z = -this.at[2];
    // The last gate brings the end of the day down all at once; and then it
    // waits for you to catch up with it.
    const { since } = this.waves[SUNSET];
    if (since > 0)
      z += 1000 * smooth(0.2, 2.3, since) * (1 - smooth(4500, 6100, z));
    const key = (points: [number, number][]) => {
      let i = 0;
      while (i < points.length - 2 && points[i + 1][0] < z) i++;
      const [a, b] = [points[i], points[i + 1]];
      return mix(a[1], b[1], smooth(a[0], b[0], z));
    };
    const up =
      (key([
        [0, 40],
        [1700, 40],
        [2650, 38],
        [2950, 32],
        [3700, 21],
        [4400, 13],
        [5000, 7.2],
        [5500, 4.7],
        [6200, 3.1],
        [7600, 1.3],
      ]) *
        Math.PI) /
      180;
    const round =
      (key([
        [0, -128],
        [1100, -122],
        [1800, -126],
        [2620, -137],
        [2900, -122],
        [3300, -72],
        [3700, -24],
        [4400, -1],
        [5000, 3.5],
        [5500, 2],
        [6400, -2],
        [7600, -4],
      ]) *
        Math.PI) /
      180;
    return {
      toward: [
        Math.sin(round) * Math.cos(up),
        Math.sin(up),
        -Math.cos(round) * Math.cos(up),
      ] as V3,
      low: 1 - smooth(0.07, 0.36, Math.sin(up)),
      up: Math.sin(up),
    };
  }

  /* --- a moment later ------------------------------------------------------ */

  step(dt: number, wish: Wish) {
    this.time += dt;
    if (this.going) wish = this.rise(dt);
    const off = clamp(this.time / TAKE_OFF);
    const before = this.at[2];
    this.move(dt, off, wish);
    this.pose(dt, off);
    this.meet(before, dt);
    if (!this.going) this.spread(dt);
    this.lead(dt);
    this.sun = this.sunAt();
    this.scatter(dt);
    this.film(dt, off);
    if (this.going) this.undo(dt);

    if (!this.done && this.at[2] < END) {
      this.done = true;
      this.happened.push({ what: "end" });
    }
    if (this.done) this.after += dt;
  }

  private move(dt: number, off: number, wish: Wish) {
    const c = this.course;
    const [x, y, z] = this.at;
    // Where to, and how fast.
    const hurry = wish.hurry && off >= 1 && !this.knock;
    this.rush += ((hurry ? 1 : 0) - this.rush) * ease(hurry ? 3.5 : 1.8, dt);
    this.burst = Math.max(0, this.burst - dt * 0.8);
    this.knock = Math.max(0, this.knock - dt * 0.9);
    this.safe = Math.max(0, this.safe - dt);
    const fast =
      (CRUISE + HURRY * this.rush + 26 * this.burst) *
      (this.done ? 0.62 : 1) *
      smooth(0.05, 0.8, off) *
      (1 - 0.5 * this.knock);
    this.speed += (fast - this.speed) * ease(2.6, dt);
    const nz = z - this.speed * dt;

    const steer = smooth(0.35, 1, off);
    const to = this.toward(wish, z, nz, dt);
    this.bend = [to.bend[0] * steer, to.bend[1] * steer];
    this.vx += this.pull(to.x - x, this.vx, this.bend[0], ACROSS, steer) * dt;
    this.vy += this.pull(to.y - y, this.vy, this.bend[1], UP, steer) * dt;
    const most = 62;
    this.vx = clamp(this.vx, -most, most);
    this.vy = clamp(this.vy, -most, most * 0.8);
    let nx = x + this.vx * dt;
    let ny = y + this.vy * dt;
    if (off < 1) ny = Math.max(ny, 20 * smooth(0, 0.9, off));

    // Never into the ground, nor the water.
    const floor = Math.max(this.things.ground(nx, nz), -3) + 1.6;
    if (this.waves[0].radius > 200 && ny < floor) {
      ny = floor;
      this.vy = Math.max(this.vy, 4);
    }
    this.at = [nx, ny, nz];
  }

  /** Where a wish would have it by `nz`, and how fast the way itself turns. */
  private toward(wish: Wish, z: number, nz: number, dt: number) {
    const c = this.course;
    const at = (z: number) => [
      c.x(z) + clamp(wish.x, -1.15, 1.15) * c.wide(z),
      Math.max(c.y(z) + clamp(wish.y, -1.15, 1.15) * c.tall(z), 2.6),
    ];
    const [ax, ay] = at(z);
    const [x, y] = at(nz);
    return { x, y, bend: [(x - ax) / dt, (y - ay) / dt] };
  }

  /**
   * A spring with just enough give: it leans into a turn and out again. The
   * bends it goes round by itself; and it takes its time over the rest.
   */
  private pull(far: number, v: number, bend: number, most: number, k = 1) {
    const reach = ((most * DRAG) / SPRING) * mix(0.7, 1, this.speed / CRUISE);
    return clamp(far, -reach, reach) * SPRING * k - (v - bend) * DRAG;
  }

  private pose(dt: number, off: number) {
    const ahead = Math.max(this.speed, 18);
    const yaw = Math.atan2(this.vx, ahead);
    const climb = Math.atan2(this.vy, ahead);
    const before = this.yaw;
    this.yaw += (yaw - this.yaw) * ease(9, dt);
    this.pitch += (clamp(climb, -0.9, 0.9) - this.pitch) * ease(7, dt);
    const turning = (this.yaw - before) / Math.max(dt, 1e-4);
    const lean = clamp(this.yaw * 0.95 + turning * 0.42, -1.25, 1.25);
    this.bank +=
      (lean + this.knock * Math.sin(this.time * 34) * 0.5 - this.bank) *
      ease(8, dt);

    // Birds do not beat all the time: a few strokes and a glide, unless there
    // is climbing or hurrying to be done.
    this.wander -= dt;
    if (this.wander < 0) {
      this.gliding = this.gliding ? 0 : 1;
      this.wander = this.gliding
        ? 0.8 + this.random() * 1.1
        : 1.3 + this.random() * 1.2;
    }
    const need = clamp(
      0.5 + this.pitch * 2.2 + this.rush * 0.6 + this.burst * 0.4,
      0,
      1,
    );
    const working = off < 1 || need > 0.72 || !this.gliding ? 1 : 0;
    this.flap += ((this.pitch < -0.28 ? 0 : working) - this.flap) * ease(5, dt);
    this.power += (clamp(0.48 + need * 0.5, 0.4, 1) - this.power) * ease(5, dt);
    this.tuck +=
      (clamp(-this.pitch * 1.3 - 0.18, 0, 0.8) - this.tuck) * ease(6, dt);
    this.fan +=
      (clamp(
        0.12 +
          Math.abs(this.bank) * 0.45 +
          Math.max(0, this.pitch) * 0.7 +
          (1 - off) * 0.7,
        0,
        1,
      ) -
        this.fan) *
      ease(6, dt);
    this.beat +=
      dt * Math.PI * 2 * mix(2.5, 4.3, need) * mix(0.35, 1, this.flap);
  }

  /** What there was between there and here. */
  private meet(before: number, dt: number) {
    const [x, y, z] = this.at;
    const c = this.course;
    for (const mote of c.motes) {
      if (mote.taken) {
        mote.since += dt;
        continue;
      }
      const dz = mote.at[2] - z;
      if (dz > 14 || dz < -46) continue;
      const dx = mote.at[0] - x;
      const dy = mote.at[1] - y;
      const near = Math.hypot(dx, dy);
      if (near < DRAWN && Math.abs(dz) < 26) {
        const pull = 0.13 * (1 - near / DRAWN);
        mote.at[0] -= dx * pull;
        mote.at[1] -= dy * pull;
      }
      if (near < REACH && mote.at[2] <= before + 2 && dz >= -2.4)
        this.take(mote);
    }
    for (const gate of c.gates) {
      if (gate.passed || z > gate.at[2]) continue;
      const near = Math.hypot(gate.at[0] - x, gate.at[1] - y);
      if (near < gate.size * 1.06 || gate.misses > 2) this.through(gate);
      else {
        again(gate, c, z);
        this.happened.push({ what: "missed" });
      }
    }
    if (this.safe <= 0 && this.time > TAKE_OFF && this.blocked(x, y, z))
      this.hit();
  }

  private take(mote: Mote) {
    mote.taken = true;
    this.caught++;
    this.happened.push({ what: "caught", count: this.caught, leg: mote.leg });
    if (this.caught % JOINS === 0 && this.flock.length < MOST_BIRDS)
      this.join();
    for (let i = 0; i < 7; i++) {
      const a = this.random() * Math.PI * 2;
      const v = 4 + this.random() * 9;
      this.bits.push({
        at: [...mote.at],
        going: [
          Math.cos(a) * v,
          Math.sin(a) * v,
          -this.speed * (0.7 + 0.35 * this.random()),
        ],
        life: 0,
        lasts: 0.45 + this.random() * 0.4,
        size: 0.16 + this.random() * 0.2,
        tint: [1, 0.66, 0.3],
        kind: 3,
        seed: this.random(),
      });
    }
    this.bits.push({
      at: [...mote.at],
      going: [0, 0, -this.speed * 0.86],
      life: 0,
      lasts: 0.36,
      size: 2.4,
      tint: [1, 0.68, 0.34],
      kind: 2,
      seed: 0,
    });
  }

  private through(gate: Gate) {
    gate.passed = true;
    const wave = this.waves[gate.wave];
    wave.at = [gate.at[0], gate.at[1] * 0.4, gate.at[2]];
    wave.since = 0;
    this.burst = 1;
    this.happened.push({ what: "gate", wave: gate.wave });
  }

  /** Whether there is something here, or nearly. */
  blocked(x: number, y: number, z: number, near = 0) {
    if (y < this.lettersNear(x, z, 0.9 + near) + 0.4 + near) return true;
    for (const b of this.things.buildings) {
      if (Math.abs(b.z - z) > 60) continue;
      const t = clamp((y - b.from) / b.tall);
      const k = 1 - b.taper * t;
      if (
        y > b.from - 1 &&
        y < b.from + b.tall + 0.6 + near &&
        Math.abs(b.x - x) < (b.w / 2) * k + 0.8 + near &&
        Math.abs(b.z - z) < (b.d / 2) * k + 0.8 + near
      )
        return true;
    }
    for (const b of this.things.boats)
      if (Math.hypot(b.x - x, b.z - z) < b.r + near && y < b.tall - 3)
        return true;
    if (Math.abs(z - BRIDGE.z) > 330) return false;
    const [along, across] = into(x, z);
    const { half, side, deck, height } = BRIDGE;
    if (
      Math.abs(along) < half + side &&
      Math.abs(across) < 12 + near &&
      y > deck - 8 - near &&
      y < deck + 2.6 + near
    )
      return true;
    if (Math.abs(Math.abs(along) - half) < 7.4 + near && y < height + 4)
      if (
        Math.abs(across) < 15 &&
        (Math.abs(across) > 6.8 || y < deck || y > 84)
      )
        return true;
    return (
      Math.abs(Math.abs(across) - 10.4) < 1.1 &&
      Math.abs(y - cable(along)) < 1.4
    );
  }

  /** How many seconds before this gets it into something: at most SEEN. */
  foresee(wish: Wish) {
    let [x, y, z] = this.at;
    let { vx, vy } = this;
    const dt = 0.04;
    for (let t = 0; t < SEEN; t += dt) {
      const to = this.toward(wish, z, z - this.speed * dt, dt);
      z -= this.speed * dt;
      vx += this.pull(to.x - x, vx, to.bend[0], ACROSS) * dt;
      vy += this.pull(to.y - y, vy, to.bend[1], UP) * dt;
      x += vx * dt;
      y += vy * dt;
      if (this.blocked(x, y, z, 1.6)) return t;
    }
    return SEEN;
  }

  /** It costs you: speed, some of the flock, and for a moment the world. */
  private hit() {
    this.hits++;
    this.knock = 1;
    this.safe = 2.2;
    this.shake = 1;
    this.vy = 26;
    this.vx *= -0.35;
    this.speed *= 0.45;
    const top = Math.min(this.reached, DETAIL);
    if (top >= 0) {
      const wave = this.waves[top];
      wave.at = [...this.at];
      wave.since = -0.001;
      wave.radius = 0;
      wave.since = 0;
    }
    let scared = Math.min(3, this.flock.length);
    for (const bird of [...this.flock].reverse()) {
      if (!scared) break;
      if (bird.leaving) continue;
      bird.leaving = 0.001;
      scared--;
    }
    this.happened.push({ what: "hit" });
  }

  /** The waves go out: slowly, then all at once. */
  private spread(dt: number) {
    for (const wave of this.waves) {
      if (wave.since < 0) continue;
      wave.since += dt;
      const t = wave.since;
      wave.radius = t > 5 ? 1e5 : 80 * t + 210 * t * t + 110 * t ** 5;
    }
  }

  /* --- and home ---------------------------------------------------------------- */

  /**
   * Up and out of the picture, with everybody after it; and the world comes
   * undone behind them, a wave at a time, until there is only paper.
   */
  leave() {
    if (this.going) return;
    this.going = { since: 0, speed: this.speed, watch: { ...this.watch } };
    this.safe = Infinity;
    for (const mote of this.course.motes) mote.taken = true;
    for (const wave of this.waves) wave.since = -1;
  }

  private rise(dt: number): Wish {
    const go = smooth(0, 0.45, (this.going!.since += dt));
    this.vy += (48 - this.vy) * go * ease(13, dt);
    this.vx += (30 - this.vx) * go * ease(7.6, dt);
    this.speed += (22 - this.speed) * go * ease(5.6, dt);
    return { x: 0.4, y: 1.1, hurry: false };
  }

  private undo(dt: number) {
    const { since, speed, watch } = this.going!;
    // Whoever was at the back has the furthest to go.
    const late = 40 * smooth(0.5, 1.4, since) * dt;
    for (const bird of this.flock)
      bird.at = [bird.at[0], bird.at[1] + late, bird.at[2]];
    // Nobody is being followed now: it comes to a stop, and level.
    watch.eye = [
      watch.eye[0],
      watch.eye[1],
      watch.eye[2] - speed * (1 - 0.9 * smooth(0, 1.1, since)) * dt,
    ];
    watch.up = [watch.up[0] * (1 - ease(2.5, dt)), watch.up[1], watch.up[2]];
    this.watch = { ...watch, fov: this.fov };
    this.waves.forEach((wave, i) => {
      const k = clamp((since - UNDONE[i]) / TAKES);
      if (!k) return;
      wave.at = add(watch.eye, watch.ahead, 30);
      wave.radius = 6500 * (1 - k) ** 2.2;
    });
    if (since - dt < HOME && since >= HOME)
      this.happened.push({ what: "home" });
  }

  /* --- the flock ------------------------------------------------------------- */

  private join() {
    const n = this.flock.length;
    const side = n % 2 ? 1 : -1;
    const row = Math.floor(n / 2);
    const place: V3 = [
      side *
        (5.5 +
          (row % 5) * 4.3 +
          this.random() * 2.2 +
          Math.floor(row / 5) * 2.4),
      (this.random() - 0.35) * 8.5 + Math.floor(row / 5) * 3,
      -(1 + (row % 5) * 3.4 + Math.floor(row / 5) * 9 + this.random() * 3),
    ];
    // They come up from behind, off to one side.
    const from: V3 = [this.at[0] + side * 30, this.at[1] + 8, this.at[2] + 26];
    this.flock.push({
      at: from,
      was: from,
      place,
      beat: this.random() * 6,
      rate: 0.9 + this.random() * 0.3,
      seed: this.random(),
      bank: 0,
      since: 0,
      leaving: 0,
    });
    this.happened.push({ what: "joined", birds: this.flock.length });
  }

  private lead(dt: number) {
    // Nobody in anybody's way.
    for (const a of this.flock)
      for (const b of this.flock) {
        if (a === b) break;
        const d = sub(a.at, b.at);
        const near = Math.hypot(...d) || 1;
        if (near > 5) continue;
        const push = ((5 - near) / near) * 0.5 * ease(4, dt);
        a.at = add(a.at, d, push);
        b.at = add(b.at, d, -push);
      }
    for (const bird of this.flock) {
      bird.since += dt;
      bird.was = bird.at;
      const s = bird.seed * 60;
      const t = this.time;
      const loose = 0.9;
      const to: V3 = [
        this.at[0] +
          bird.place[0] +
          Math.sin(t * 0.9 + s) * loose -
          this.vx * 0.1,
        Math.max(
          this.at[1] +
            bird.place[1] +
            Math.sin(t * 1.23 + s * 2) * loose -
            this.vy * 0.12,
          -1,
        ),
        this.at[2] + bird.place[2] + Math.sin(t * 0.7 + s * 3) * 1.6,
      ];
      if (bird.leaving) {
        bird.leaving += dt;
        to[0] += Math.sign(bird.place[0]) * bird.leaving * 60;
        to[1] += bird.leaving * 34;
        to[2] += bird.leaving * 24;
      }
      const k = ease(mix(0.8, 3.4, smooth(0, 2.4, bird.since)), dt);
      bird.at = [
        mix(bird.at[0], to[0], k),
        mix(bird.at[1], to[1], k),
        mix(bird.at[2] - this.speed * dt, to[2], k),
      ];
      const side = (bird.at[0] - bird.was[0]) / Math.max(dt, 1e-4) / 50;
      bird.bank += (clamp(side * 1.4, -1, 1) - bird.bank) * ease(5, dt);
      bird.beat += dt * Math.PI * 2 * 3.6 * bird.rate;
    }
    for (let i = this.flock.length - 1; i >= 0; i--)
      if (this.flock[i].leaving > 2.2) this.flock.splice(i, 1);
  }

  /** The birds that are staying. */
  get birds() {
    return this.flock.reduce((n, b) => n + (b.leaving ? 0 : 1), 0);
  }

  /* --- bits of light, spray and dust ------------------------------------------ */

  private scatter(dt: number) {
    const [x, y, z] = this.at;
    const real = this.waves[DETAIL].radius > 100;
    // Close over the water, the wings bring some of it up.
    if (real && y < 5.5 && z < SHORE - 60 && this.random() < dt * 90) {
      const side = this.random() < 0.5 ? -1 : 1;
      this.bits.push({
        at: [x + side * (1 + this.random() * 1.4), -2.6, z + 1],
        going: [
          side * (1 + 3 * this.random()),
          3 + this.random() * 5,
          -this.speed * 0.72,
        ],
        life: 0,
        lasts: 0.5 + this.random() * 0.5,
        size: 0.12 + this.random() * 0.26,
        tint: [0.75, 0.7, 0.68],
        kind: 3,
        seed: this.random(),
      });
    }
    // Motes in the last of the light.
    if (this.waves[SUNSET].since > 1 && this.random() < dt * 34)
      this.bits.push({
        at: [
          x + (this.random() - 0.5) * 60,
          y + (this.random() - 0.4) * 30,
          z - 60 - this.random() * 60,
        ],
        going: [0, 0.4, 0],
        life: 0,
        lasts: 2.6,
        size: 0.09 + this.random() * 0.1,
        tint: [1.6, 0.9, 0.42],
        kind: 3,
        seed: this.random(),
      });
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.life += dt;
      if (b.life > b.lasts) {
        this.bits.splice(i, 1);
        continue;
      }
      b.at = add(b.at, b.going, dt);
      if (b.kind === 3) b.going[1] -= 9 * dt * (b.lasts > 2 ? 0 : 1);
    }
    if (this.bits.length > 260) this.bits.splice(0, this.bits.length - 260);
  }

  /* --- watching it ------------------------------------------------------------- */

  /** From behind it: where to stand, and what to look at. */
  private follow(dt: number): { eye: V3; look: V3 } {
    const [x, y, z] = this.at;
    const c = this.course;
    // The camera cuts the corners the bird takes.
    const middle = c.x(z - 40);
    const toX = mix(middle, x, mix(0.94, 0.8, clamp(this.wide - 0.5)));
    const toY = mix(c.y(z), y, 0.86);
    this.cameraX += (toX - this.cameraX) * ease(6.5, dt);
    this.cameraY += (toY - this.cameraY) * ease(5.5, dt);
    this.roll += ((this.calm ? 0 : this.bank * 0.24) - this.roll) * ease(4, dt);
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.fov +=
      (this.view(this.rush * 0.8 + this.burst * 0.5) - this.fov) * ease(3, dt);

    const end = smooth(0, 7, this.after);
    // (On a small screen held upright, from nearer: it is easily lost.)
    const near = mix(0.8, 1, clamp(this.wide - 0.4));
    const back = mix(11.8, 9.6, this.rush) * near + end * 3.4;
    const over = mix(2.5, 3.1, clamp((y - 20) / 60)) - end * 1.2;
    const jolt = this.calm ? 0 : this.shake * this.shake * 1.1;
    // The words are in the way of the camera as well as the bird, and it is
    // some way behind: up and over them, starting in good time.
    let under = 0;
    if (z > SHORE)
      for (let d = back; d > -8; d -= 3)
        under = Math.max(under, this.lettersNear(this.cameraX, z + d, 3.4));
    const need = under ? Math.max(0, under + 3 - this.cameraY - over) : 0;
    this.lift += (need - this.lift) * ease(need > this.lift ? 11 : 2.2, dt);
    const eye: V3 = [
      this.cameraX + Math.sin(this.time * 61) * jolt,
      Math.max(
        this.cameraY + over + this.lift + Math.sin(this.time * 53) * jolt,
        -1.4,
      ),
      z + back,
    ];
    // Round a boat, not through its sails: on the side the bird went, even if
    // it has cut in behind it since; and starting in good time.
    let aside = 0;
    for (const b of this.things.boats) {
      const room = b.r + 2.5;
      const near = smooth(room + 44, room, Math.abs(eye[2] - b.z));
      const low = smooth(b.tall + 5, b.tall, eye[1]);
      if (z > b.z) this.sides.set(b, x < b.x ? -1 : 1);
      const side = this.sides.get(b) ?? 1;
      const short = room - (eye[0] - b.x) * side;
      if (short > 0) aside += side * short * near * low;
    }
    this.aside += (aside - this.aside) * ease(4.5, dt);
    eye[0] += this.aside;
    // Looking where it is going, which on a climb is up.
    const slope = (c.y(z - 60) - c.y(z)) / 60;
    const look: V3 = [
      mix(x, c.x(z - 90), 0.55 * Math.min(1, this.wide)),
      mix(y, c.y(z - 90), 0.35) + slope * 14 + 1.1 - stoop(-z),
      z - 52,
    ];
    // And however it turns, the bird is in the picture.
    const half = Math.tan(this.fov / 2);
    const deep = eye[2] - z;
    const keep = (i: 0 | 1, half: number) => {
      const room = Math.atan(half);
      const bird = Math.atan2(this.at[i] - eye[i], deep);
      const off = bird - Math.atan2(look[i] - eye[i], eye[2] - look[2]);
      const to = bird - room * Math.tanh(off / room);
      look[i] = eye[i] + Math.tan(to) * (eye[2] - look[2]);
    };
    keep(0, half * this.wide * 0.52);
    keep(1, half * 0.62);
    return { eye, look };
  }

  private film(dt: number, off: number) {
    const [x, y, z] = this.at;
    const { eye, look } = this.follow(dt);
    let ahead = unit([look[0] - eye[0], look[1] - eye[1], look[2] - eye[2]]);
    let up: V3 = [Math.sin(this.roll), Math.cos(this.roll), 0];

    if (off < 1) {
      // From straight above the page, down and round behind the bird: and
      // the bird is always in the picture, going from where it sat on the
      // page to where it will be.
      const k = off * off * off * (off * (off * 6 - 15) + 10);
      const from = this.start.eye;
      const tip = mix(
        -Math.PI / 2,
        Math.asin(clamp(ahead[1], -1, 1)),
        smooth(0.02, 0.9, off),
      );
      const yaw = Math.atan2(ahead[0], -ahead[2]) * k;
      const right = unit(cross(ahead, [0, 1, 0]));
      const over = cross(right, ahead);
      const to: V3 = [x - eye[0], y - eye[1], z - eye[2]];
      const deep = dot(to, ahead);
      const edge = Math.tan(this.fov / 2) * this.wide * 0.6;
      const across = mix(
        (this.at0[0] - from[0]) / from[1],
        clamp(dot(to, right) / deep, -edge, edge),
        k,
      );
      const above = mix(
        -(this.at0[2] - from[2]) / from[1],
        dot(to, over) / deep,
        k,
      );
      const away = Math.exp(
        mix(Math.log(from[1]), Math.log(deep), smooth(0, 1, off)),
      );
      ahead = [
        Math.sin(yaw) * Math.cos(tip),
        Math.sin(tip),
        -Math.cos(yaw) * Math.cos(tip),
      ];
      const top: V3 = [
        -Math.sin(yaw) * Math.sin(tip),
        Math.cos(tip),
        Math.cos(yaw) * Math.sin(tip),
      ];
      const side = cross(ahead, top);
      this.watch.eye = add(
        add(add([x, y, z], ahead, -away), side, -across * away),
        top,
        -above * away,
      );
      up = add(
        scale(top, Math.cos(this.roll * k)),
        side,
        Math.sin(this.roll * k),
      );
    } else this.watch.eye = eye;
    this.watch.ahead = ahead;
    this.watch.up = up;
    this.watch.fov = this.fov;
  }

  /** How big the bird is drawn: as it was on the page, to begin with. */
  get size() {
    const off = clamp(this.time / TAKE_OFF);
    if (off >= 1) return BIRD;
    const k = smooth(0, 0.9, off);
    return Math.exp(mix(Math.log(this.start.size), Math.log(BIRD), k));
  }

  /** Which way it is pointing, and which way its back is. */
  facing(yaw = this.yaw, pitch = this.pitch, bank = this.bank): [V3, V3] {
    const f: V3 = [
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    ];
    const r = unit(cross(f, [0, 1, 0]));
    const u = cross(r, f);
    const back = add(scale(u, Math.cos(bank)), r, Math.sin(bank));
    return [f, back];
  }
}

/* --- flying itself ------------------------------------------------------------- */

/**
 * Someone to fly it when nobody is: it goes after whatever is next, and
 * round whatever is in the way. For the film, and for trying the course out.
 */
export function autopilot(flight: Flight): Wish {
  const c = flight.course;
  const z = flight.at[2];
  // The next thing worth going for, a little way ahead.
  const next = [
    ...c.motes.filter((m) => !m.taken).map((m) => m.at),
    ...c.gates.filter((g) => !g.passed).map((g) => g.at),
  ]
    .filter((p) => p[2] < z - 9 && p[2] > z - 190)
    .sort((a, b) => b[2] - a[2]);
  const lead = flight.speed * 0.32;
  let to: [number, number] = [c.x(z - lead), c.y(z - lead)];
  if (next.length) {
    const [a, b = next[0]] = next;
    const t = a[2] === b[2] ? 0 : clamp((z - lead - a[2]) / (b[2] - a[2]));
    to = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    const far = clamp((z - a[2] - 60) / 90);
    to = [
      mix(to[0], c.x(z - lead), far * 0.6),
      mix(to[1], c.y(z - lead), far * 0.6),
    ];
  }
  const wish: Wish = {
    x: clamp((to[0] - c.x(z - lead)) / c.wide(z), -1.1, 1.1),
    y: clamp((to[1] - c.y(z - lead)) / c.tall(z), -1.1, 1.1),
    hurry: false,
  };
  // Round or over whatever is standing in the way: by as little as will do.
  if (flight.foresee(wish) < SEEN) {
    let best = -1e9;
    const { x: ux, y: uy } = wish;
    for (const dx of [0, -0.2, 0.2, -0.45, 0.45, -0.8, 0.8, -1.3, 1.3])
      for (const dy of [0, 0.25, 0.55, 1, 1.6, -0.3]) {
        const x = clamp(ux + dx, -1.1, 1.1);
        const y = clamp(uy + dy, -1.1, 1.1);
        const good =
          flight.foresee({ x, y, hurry: false }) * 4 -
          Math.hypot(x - ux, y - uy);
        if (good <= best) continue;
        best = good;
        wish.x = x;
        wish.y = y;
      }
  }
  return wish;
}
