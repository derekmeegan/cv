/**
 * The one or two birds that come up the About page from the flock below it
 * (components/birds/scouts.tsx puts them on the screen and moves the page).
 * They fly over the window, not in it: positions are pixels from the middle
 * of the window, y up, and the page scrolling underneath is only something
 * they are told about, so that they can look as if they are flying along it.
 *
 * What they can be asked to do:
 *   visit  — up from the bottom edge, a turn about the window, and out again
 *   lead   — hold a place in the window while the page scrolls, flying the
 *            way it is going (down to the flock, or back up from it)
 *   head   — make for a point in the window
 *   leave  — off the top, or off the bottom
 *   loop   — once round a circle where they are, and off one side
 *   follow — after a finger or a mouse, wherever it goes, and round it
 */

import {
  UP_Y,
  bodyFor,
  clamp,
  gust,
  hatchFlier,
  mix,
  pose,
  seeded,
  unitFor,
  wings,
  type Flier,
} from "./flight";
import type { Crossing } from "./flock";

/** How much longer a scout is drawn than a bird of the flock at depth 0. */
const BIGGER = 1.45;

/** How hard they can turn: their speed over this is the tightest circle. */
const TURN = 1.9;

/** Following a hand, and near it: this much of their speed, round a ring. */
const SLOW = 0.62;

/** How long a scout is drawn, in pixels, in a window this size. */
export const scoutLength = (width: number, height: number) =>
  bodyFor(unitFor(width, height)) * BIGGER;

export interface Scout extends Flier {
  /**
   * For the second of two: how far behind the first it flies (in seconds
   * along its path, and in lengths when holding a place), and to which side.
   */
  back: number;
  side: number;
}

type Task =
  | { kind: "route"; points: number[]; at: number; since: number }
  | { kind: "lead"; x: number; y: number }
  | { kind: "head"; x: number; y: number }
  | { kind: "follow"; x: number; y: number; angle: number; turn: number }
  | { kind: "leave"; x: number; y: number };

export class Scouts {
  birds: Scout[] = [];
  time = 0;
  /** A scout's length and its flying speed, in pixels (a second). */
  len = 14;
  speed = 240;
  /** 1 as a rule; less while they are being reached for, to be catchable. */
  ease = 1;

  private rand: () => number;
  private hw = 1;
  private hh = 1;
  private task: Task = { kind: "leave", x: 0, y: -1e4 };
  private pace = 1;
  /** Where the first bird has been: time, x, y, over and over. */
  private wake: number[] = [];

  constructor(seed: number, width: number, height: number) {
    this.rand = seeded(seed);
    this.resize(width, height);
  }

  resize(width: number, height: number) {
    this.hw = width / 2;
    this.hh = height / 2;
    this.len = scoutLength(width, height);
    this.speed = clamp(0.27 * Math.min(width, height), 140, 240);
  }

  private hatch(follows: number): Scout {
    const rand = this.rand;
    return {
      ...hatchFlier(rand),
      size: 1,
      back: follows ? 0.4 + 0.3 * rand() : 0,
      side: follows ? (rand() < 0.5 ? -1 : 1) * (0.6 + 0.8 * rand()) : 0,
    };
  }

  /* --- what they are asked to do --------------------------------------------- */

  /** Up from the bottom of the window, about it, and back out the bottom. */
  visit(count: number) {
    const rand = this.rand;
    const { hw, hh, len } = this;
    const w = hw * 2;
    const h = hh * 2;
    const dir = rand() < 0.5 ? 1 : -1;
    const reach = Math.max(48, 0.15 * Math.min(w, h));
    const edge = hw - 30;
    const out = -hh - 4 * len;
    const points: number[] = [];
    const via = (x: number, y: number, r = reach) =>
      points.push(clamp(x, -edge, edge), y, r);
    const kind = rand();
    let x0: number;

    if (kind < 0.36) {
      // Over: up one side, across the top of its climb, down the other.
      x0 = (rand() * 0.4 - 0.2 - dir * 0.2) * w;
      via(x0 + dir * 0.09 * w, (-0.14 + 0.1 * rand()) * h);
      via(x0 + dir * (0.22 + 0.06 * rand()) * w, (0.16 + 0.2 * rand()) * h);
      via(x0 + dir * (0.4 + 0.08 * rand()) * w, (0.02 + 0.14 * rand()) * h);
      via(x0 + dir * 0.52 * w, out);
    } else if (kind < 0.68) {
      // Round: up, once about a circle (no tighter than it can turn), away.
      x0 = (rand() * 0.5 - 0.25 - dir * 0.1) * w;
      const r = Math.max(
        clamp(0.15 * Math.min(w, h), 55, 140),
        (this.speed / TURN) * 1.15,
      );
      const cx = clamp(x0 + dir * r, -edge + r, edge - r);
      const cy = (0.02 + 0.2 * rand()) * h;
      via(cx - dir * r, cy - 0.6 * r, 0.6 * r);
      via(cx, cy + r, 0.6 * r);
      via(cx + dir * r, cy, 0.6 * r);
      via(cx, cy - r, 0.6 * r);
      via(cx - dir * r, cy, 0.6 * r);
      via(cx, cy + r, 0.6 * r);
      via(cx + dir * 1.6 * r, cy - 0.2 * r, 0.6 * r);
      via(cx + dir * 3 * r, out);
    } else {
      // Across: in at one side, the width of the window in a long wave, and
      // out at the other.
      x0 = -dir * (0.28 + 0.1 * rand()) * w;
      const high = (0.14 + 0.16 * rand()) * h;
      const low = (-0.12 + 0.12 * rand()) * h;
      via(x0 + dir * 0.06 * w, -0.16 * h);
      via(x0 + dir * 0.2 * w, high);
      via(x0 + dir * 0.36 * w, low);
      via(x0 + dir * 0.52 * w, high * (0.6 + 0.6 * rand()));
      via(x0 + dir * 0.66 * w, low);
      via(x0 + dir * 0.74 * w, out);
    }

    this.birds = [];
    this.wake.length = 0;
    for (let i = 0; i < count; i++) {
      const b = this.hatch(i);
      b.x = clamp(x0 - dir * i * b.side * len, -edge, edge);
      b.y = -hh - 2 * len - i * b.back * this.speed;
      b.vx = dir * 0.15 * this.speed;
      b.vy = this.speed;
      pose(b, 1, b.vx, b.vy, 0, 0, 0, 0, this.speed);
      this.birds.push(b);
    }
    this.task = { kind: "route", points, at: 0, since: 0 };
  }

  /** Takes on a bird that has flown up out of the flock. */
  adopt(from: Crossing) {
    const b = this.hatch(0);
    const bird = from.bird;
    if (bird) {
      b.beat = bird.beat;
      b.rate = bird.rate;
      b.flap = bird.flap;
      b.power = bird.power;
      b.fx = bird.fx;
      b.fy = bird.fy;
      b.fz = bird.fz;
      b.ux = bird.ux;
      b.uy = bird.uy;
      b.uz = bird.uz;
    }
    b.x = from.x - this.hw;
    b.y = this.hh - from.y;
    b.vx = from.vx;
    b.vy = -from.vy;
    b.size = from.len / this.len;
    this.birds = [b];
    this.wake.length = 0;
  }

  /**
   * Holds a place in the window while the page scrolls under them: low in
   * it going down (1), high in it coming back up (-1).
   */
  lead(dir: 1 | -1) {
    const first = this.birds[0];
    const x = first ? clamp(first.x, -0.22 * this.hw, 0.22 * this.hw) : 0;
    this.task = {
      kind: "lead",
      x,
      y: dir > 0 ? -0.24 * this.hh : 0.42 * this.hh,
    };
  }

  /** Makes for a point in the window (pixels from its top left). */
  head(x: number, y: number) {
    this.task = { kind: "head", x: x - this.hw, y: this.hh - y };
  }

  /**
   * Goes wherever it is led: after this place in the window (pixels from
   * its top left), and round and round it once it is there, since it cannot
   * stop. Call it again whenever the place moves.
   */
  follow(x: number, y: number) {
    const edge = 3 * this.len;
    const px = clamp(x - this.hw, -this.hw + edge, this.hw - edge);
    const py = clamp(this.hh - y, -this.hh + edge, this.hh - edge);
    const task = this.task;
    if (task.kind === "follow") {
      task.x = px;
      task.y = py;
    } else {
      this.task = {
        kind: "follow",
        x: px,
        y: py,
        angle: this.rand() * 6.283,
        turn: this.rand() < 0.5 ? -1 : 1,
      };
    }
  }

  /** Is it being led about? */
  get following() {
    return this.task.kind === "follow";
  }

  /**
   * How far from the hand it goes round, following it (pixels): no nearer
   * than it can turn at that speed, nor than a few lengths.
   */
  ring(pace = 1) {
    return Math.max(2.6 * this.len, (this.speed * pace * SLOW) / (TURN * 1.45));
  }

  /** Off the top of the window (1), or off the bottom (-1). */
  leave(dir: 1 | -1) {
    const first = this.birds[0];
    const x = first ? first.x : 0;
    const side = (first && first.vx < 0 ? -1 : 1) * 0.3 * this.hw;
    this.task = {
      kind: "leave",
      x: clamp(x + side, -this.hw, this.hw),
      y: dir * (this.hh + 6 * this.len),
    };
  }

  /**
   * A loop where it is, over the top and round, and then away off the left
   * of the window or the right.
   */
  loopOff() {
    const first = this.birds[0];
    if (!first) return;
    const rand = this.rand;
    const { hw, hh, len } = this;
    const dir = rand() < 0.5 ? 1 : -1;
    // No tighter than it can turn, and all of it in the window.
    const r = Math.min(
      Math.max(
        clamp(0.15 * Math.min(hw, hh) * 2, 55, 140),
        (this.speed / TURN) * 1.15,
      ),
      0.9 * (hw - 2 * len),
    );
    const room = Math.max(0, hw - r - 2 * len);
    const cx = clamp(first.x + dir * r, -room, room);
    const cy = Math.min(first.y + 0.1 * r, hh - r - 2 * len);
    // Up and over toward the side it will leave by, round underneath, up
    // again, and out across the top: marks close enough together to be
    // flown round rather than between.
    const points: number[] = [];
    for (let k = 1; k <= 14; k++) {
      const turn = (k * Math.PI) / 6;
      points.push(
        cx - dir * r * Math.cos(turn),
        cy + r * Math.sin(turn),
        0.4 * r,
      );
    }
    points.push(dir * (hw + 8 * len), cy + r * (0.4 + 0.9 * rand()), r);
    this.task = { kind: "route", points, at: 0, since: this.time };
  }

  /** Are they all out of the window, with nothing left to do in it? */
  get gone() {
    const task = this.task;
    if (task.kind === "follow") return false;
    if (task.kind === "route" && task.at < task.points.length - 3) return false;
    const edge = 2.5 * this.len;
    return this.birds.every(
      (b) => Math.abs(b.x) > this.hw + edge || Math.abs(b.y) > this.hh + edge,
    );
  }

  /** Where they are in the window, for whoever takes them on. */
  crossings(): Crossing[] {
    return this.birds.map((b) => ({
      x: this.hw + b.x,
      y: this.hh - b.y,
      vx: b.vx,
      vy: -b.vy,
      len: this.len * b.size,
      bird: b,
    }));
  }

  /* --- one step ------------------------------------------------------------- */

  /**
   * `scroll` is how fast the page is going by under them, in pixels a
   * second (down the page is positive): it is added to the way they face
   * and to how hard they work, and to nothing else.
   */
  step(dt: number, scroll: number) {
    if (!(dt > 0)) return;
    const t = (this.time += dt);
    const rand = this.rand;
    const task = this.task;
    this.pace += (this.ease - this.pace) * Math.min(1, dt * 4);
    const speed = this.speed * this.pace;
    const first = this.birds[0];
    if (!first) return;

    if (task.kind === "route") {
      // On to the next point once the first bird is near this one, or has
      // been trying for it too long to be going to get there.
      const p = task.points;
      const last = p.length - 3;
      if (task.at < last) {
        const far = Math.hypot(p[task.at] - first.x, p[task.at + 1] - first.y);
        if (far < p[task.at + 2] || t - task.since > 3.5) {
          task.at += 3;
          task.since = t;
        }
      }
    }
    // Where the first one has been, for the second to come along after.
    const wake = this.wake;
    wake.push(t, first.x, first.y);
    if (wake.length > 600) wake.splice(0, 150);

    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      gust(b, dt, rand);
      b.size += (1 - b.size) * Math.min(1, dt * 1.2);
      let ax: number;
      let ay: number;
      let most = speed * TURN;

      if (task.kind === "lead") {
        // A place to hold, a little apart from each other.
        const x = task.x + b.side * 2.4 * this.len;
        const y = task.y - Math.sign(task.y) * i * 2.6 * this.len;
        let wx = (x - b.x) * 2.2;
        let wy = (y - b.y) * 2.2;
        const want = Math.hypot(wx, wy);
        const top = this.speed * 1.3;
        if (want > top) {
          wx *= top / want;
          wy *= top / want;
        }
        ax = (wx - b.vx) * 4 + this.speed * 0.3 * b.gx;
        ay = (wy - b.vy) * 4 + this.speed * 0.25 * b.gy;
        most = this.speed * 4;
      } else if (task.kind === "follow") {
        // After the hand; and near it, slower, round a ring about it.
        const r = this.ring(this.pace);
        task.angle += ((task.turn * speed * SLOW) / r) * dt;
        const x = task.x + r * Math.cos(task.angle) + i * 3 * this.len;
        const y = task.y + r * Math.sin(task.angle);
        const dx = x - b.x;
        const dy = y - b.y;
        const far = Math.hypot(dx, dy) || 1;
        const away = Math.hypot(task.x - b.x, task.y - b.y);
        const go =
          speed *
          clamp(SLOW + (away - r) / (7 * this.len), SLOW, 1.6) *
          (1 - 0.12 * (dy / far));
        ax = ((dx / far) * go - b.vx) * 3.4 + speed * 0.3 * b.gx;
        ay = ((dy / far) * go - b.vy) * 3.4 + speed * 0.25 * b.gy;
        most = speed * TURN * 1.7;
      } else if (i > 0 && task.kind !== "leave") {
        // Along the way the first one went, a moment behind it, drifting
        // from one side of its line to the other.
        let k = wake.length - 3;
        while (k > 0 && wake[k] > t - b.back) k -= 3;
        const j = Math.max(0, k - 3);
        const tx = wake[k + 1] - wake[j + 1];
        const ty = wake[k + 2] - wake[j + 2];
        const tl = Math.hypot(tx, ty) || 1;
        const off = (b.side + 0.9 * b.gz) * this.len;
        const x = wake[k + 1] - (ty / tl) * off;
        const y = wake[k + 2] + (tx / tl) * off;
        const dx = x - b.x;
        const dy = y - b.y;
        const far = Math.hypot(dx, dy) || 1;
        // As fast as the first, and faster the further it has fallen back.
        const go =
          speed * clamp(0.75 + (far / (2.5 * this.len)) * 0.25, 0.7, 1.5);
        const ahead = Math.min(1, far / (1.5 * this.len));
        const wx = mix((tx / tl) * go, (dx / far) * go, ahead);
        const wy = mix((ty / tl) * go, (dy / far) * go, ahead);
        ax = (wx - b.vx) * 3 + speed * 0.5 * b.gx;
        ay = (wy - b.vy) * 3 + speed * 0.4 * b.gy;
        most = speed * TURN * 1.2;
      } else {
        // Toward wherever it is going, at flying speed: quicker downhill.
        let x: number;
        let y: number;
        if (task.kind === "route") {
          x = task.points[task.at];
          y = task.points[task.at + 1];
        } else {
          x = task.x + (i ? b.side * 4 * this.len : 0);
          y = task.y;
        }
        const dx = x - b.x;
        const dy = y - b.y;
        const far = Math.hypot(dx, dy) || 1;
        const go =
          speed * (1 - 0.16 * (dy / far)) * (task.kind === "leave" ? 1.3 : 1);
        ax = ((dx / far) * go - b.vx) * 2.4 + speed * 0.45 * b.gx;
        ay = ((dy / far) * go - b.vy) * 2.4 + speed * 0.35 * b.gy;
        if (task.kind !== "route") most = speed * 3;
      }

      const a = Math.hypot(ax, ay);
      if (a > most) {
        ax *= most / a;
        ay *= most / a;
      }
      b.vx += ax * dt;
      b.vy += ay * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Not always seen square on: now turned a little toward you, now away.
      b.vz += (this.speed * 0.3 * b.gz - b.vz) * Math.min(1, dt * 2);

      // The way it is going over the page, which is what it faces.
      const vy = b.vy - scroll;
      pose(b, dt, b.vx, vy, b.vz, ax, ay, 0, this.speed * 1.7);
      const v = Math.hypot(b.vx, vy, b.vz) || 1;
      const climb = (vy * UP_Y) / v;
      const thrust = (ax * b.fx + ay * b.fy) / (this.speed * 2);
      const dive = clamp((-climb - 0.3) * 1.6, 0, 1);
      wings(b, t, dt, 1 + 1.1 * climb + 0.5 * thrust, dive, rand);
    }
  }
}
