/**
 * What one bird in the air needs, whoever is flying it: the flock at the foot
 * of the About page (lib/flock.ts) and the one or two that come up the page
 * to fetch you (lib/scouts.ts).
 *
 * Space: x to the right, y up the screen, z away from you. The view looks
 * up, so "up" for a bird leans away from you (UP_Y, UP_Z) and it is seen
 * from a little underneath.
 */

const TAU = Math.PI * 2;

/** The camera's distance, which sets how fast things shrink with depth. */
export const FOCAL = 3.2;
/** How far up the view looks (35°). */
const LOOK_UP = 0.61;

export const UP_Y = Math.cos(LOOK_UP);
export const UP_Z = Math.sin(LOOK_UP);

export const scaleAt = (z: number) => FOCAL / (FOCAL + z);

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Pixels to a unit: half the shorter side of whatever the birds fly in. */
export const unitFor = (width: number, height: number) =>
  Math.max(40, Math.min(width, height) / 2);

/** A bird's length in pixels, at depth 0. */
export const bodyFor = (unit: number) => clamp(unit * 0.024, 7, 10.5);

/** A small seeded generator, so one seed is always the same flight. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A bird in the air: where it is, how it is held, and its wings. */
export interface Flier {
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
  /** The wingbeat: where in the stroke, and beats a second. */
  beat: number;
  rate: number;
  /** 1 beating, 0 wings set in a glide; and how deep the stroke is. */
  flap: number;
  power: number;
  /** Wings pulled in to drop faster: 0 spread, 1 half folded. */
  tuck: number;
  glideUntil: number;
  flapUntil: number;
  /** The extra effort of getting off a perch: 1, fading to 0. */
  lift: number;
  /** Braking to land: 0 in level flight, toward 1 over the perch. */
  flare: number;
  /** The air it is flying through: a push that wanders. */
  gx: number;
  gy: number;
  gz: number;
}

export function hatchFlier(rand: () => number): Flier {
  return {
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
    size: 0.86 + 0.28 * rand(),
    beat: rand() * TAU,
    rate: 5 + 1.6 * rand(),
    flap: 1,
    power: 1,
    tuck: 0,
    glideUntil: 0,
    flapUntil: 0,
    lift: 0,
    flare: 0,
    gx: 0,
    gy: 0,
    gz: 0,
  };
}

/**
 * Moves a bird's own bit of weather on: a push that changes all the time
 * but not suddenly, and never the same way twice. (Each part drifts back
 * toward nothing while being knocked about; `settles` is how many seconds
 * that takes.)
 */
export function gust(b: Flier, dt: number, rand: () => number, settles = 0.8) {
  const keep = Math.max(0, 1 - dt / settles);
  // √12 makes an even spread as wide as a bell curve of size 1.
  const knock = Math.sqrt((2 * dt) / settles) * 3.46;
  b.gx = b.gx * keep + (rand() - 0.5) * knock;
  b.gy = b.gy * keep + (rand() - 0.5) * knock;
  b.gz = b.gz * keep + (rand() - 0.5) * knock;
}

/**
 * Turns a bird to face the way it is going (vx, vy, vz), rolled into its
 * turn: the harder it is being pushed sideways (ax, ay, az) against its
 * weight (`heavy`, in the same units), the further over it goes.
 */
export function pose(
  b: Flier,
  dt: number,
  vx: number,
  vy: number,
  vz: number,
  ax: number,
  ay: number,
  az: number,
  heavy: number,
) {
  const v = Math.hypot(vx, vy, vz);
  let fx = b.fx;
  let fy = b.fy;
  let fz = b.fz;
  if (v > 1e-4 * heavy) {
    let tx = vx / v;
    let ty = vy / v;
    let tz = vz / v;
    if (b.flare > 0) {
      // Braking: the body rears up as the speed comes off.
      const k = 0.75 * b.flare;
      tx = tx * (1 - k);
      ty = ty * (1 - k) + k;
      tz = tz * (1 - k);
    }
    const k = Math.min(1, dt * 10);
    fx += (tx - fx) * k;
    fy += (ty - fy) * k;
    fz += (tz - fz) * k;
    const len = Math.hypot(fx, fy, fz) || 1;
    fx /= len;
    fy /= len;
    fz /= len;
  }
  // Its back faces up, tipped toward the inside of the turn.
  const lean = (1 - b.flare) / heavy;
  let ux = ax * lean;
  let uy = UP_Y + ay * lean;
  let uz = UP_Z + az * lean;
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
  const k = Math.min(1, dt * 6);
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

/**
 * The wings, for a bird working this hard (1 is level flight; climbing,
 * catching up and getting off a perch are more, coming down is less). A
 * bird with little to do sets its wings and glides for a moment, then
 * beats again; one with a lot to do beats deeper and faster. Gliding down
 * steeply (`dive`, 0 to 1) it pulls them in.
 */
export function wings(
  b: Flier,
  time: number,
  dt: number,
  effort: number,
  dive: number,
  rand: () => number,
) {
  b.lift = Math.max(0, b.lift - dt / 1.6);
  const was = time - dt < b.glideUntil;
  if (effort > 1.35) {
    b.glideUntil = Math.min(b.glideUntil, time);
  } else if (time >= b.glideUntil && time >= b.flapUntil) {
    const idle = clamp(1.08 - effort, 0, 1);
    if (rand() < (0.12 + 3.4 * idle) * dt) {
      b.glideUntil = time + 0.2 + (0.3 + 1.1 * idle) * rand();
      b.flapUntil = b.glideUntil + 0.3 + 1.1 * rand();
    }
  }
  const gliding = time < b.glideUntil;
  // Out of a glide, the first stroke is a downstroke.
  if (was && !gliding) b.beat = 0.9;
  b.flap += ((gliding ? 0 : 1) - b.flap) * Math.min(1, dt * 9);
  b.tuck += (dive * (1 - b.flap) - b.tuck) * Math.min(1, dt * 5);
  const power = clamp(0.62 + 0.4 * effort, 0.82, 1.3);
  b.power += (power - b.power) * Math.min(1, dt * 5);
  const quick = clamp(0.76 + 0.26 * effort, 0.86, 1.4);
  b.beat += TAU * b.rate * quick * (0.25 + 0.75 * b.flap) * dt;
}
