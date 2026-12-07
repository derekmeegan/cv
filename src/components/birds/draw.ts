import { scaleAt, type Bird, type Flock, type Wire } from "@/lib/flock";

/**
 * Drawing the flock (lib/flock.ts says where everything is).
 *
 * A bird is the fewest shapes that still read as one: a body, a tail, and two
 * wings that each bend once. Those few points are placed in the air, facing
 * the way the bird faces, and flattened onto the screen, so that the same
 * drawing is a bird seen from the side, from behind or from underneath as it
 * turns. On the wire it is a different drawing: an egg, a head and a tail.
 */

/** The depths the tones run between: ink at the nearest, pale at the furthest. */
const NEAREST = -0.85;
const FURTHEST = 1.05;
/** How far toward the paper the furthest birds fade. */
const FADE = 0.55;

type Rgb = [number, number, number];

function rgb(color: string, fallback: Rgb): Rgb {
  const parts = color.match(/[\d.]+/g);
  if (!parts || parts.length < 3) return fallback;
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

/** The tones from near to far: the page's ink, fading toward its paper. */
export function tones(ink: string, paper: string, count = 24) {
  const from = rgb(ink, [17, 17, 17]);
  const to = rgb(paper, [255, 255, 255]);
  return Array.from({ length: count }, (_, i) => {
    const t = (i / (count - 1)) * FADE;
    const c = from.map((v, k) => Math.round(v + (to[k] - v) * t));
    return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  });
}

function tone(shades: string[], z: number, lighter = 0) {
  const t = (z - NEAREST) / (FURTHEST - NEAREST);
  const k = Math.min(1, Math.max(0, t + lighter * (1 - t)));
  return shades[Math.round(k * (shades.length - 1))];
}

const order: Bird[] = [];

export function paint(
  ctx: CanvasRenderingContext2D,
  flock: Flock,
  width: number,
  height: number,
  shades: string[],
) {
  ctx.clearRect(0, 0, width, height);
  const unit = flock.unit;
  const cx = width / 2;
  const cy = height / 2;
  ctx.lineJoin = "round";

  // Far to near, the wires taking their turn among the birds.
  order.length = 0;
  for (const b of flock.birds) order.push(b);
  order.sort((p, q) => q.z - p.z);
  const wires = [...flock.wires].sort((p, q) => q.z - p.z);
  let next = 0;

  for (const b of order) {
    while (next < wires.length && wires[next].z >= b.z)
      wire(ctx, wires[next++], cx, cy, unit, shades);
    const s = scaleAt(b.z);
    const x = cx + b.x * s * unit;
    const y = cy - b.y * s * unit;
    const len = flock.body * unit * s * b.size;
    ctx.fillStyle = ctx.strokeStyle = tone(shades, b.z);
    if (b.mode === "perch") sitting(ctx, b, x, y, len);
    else flying(ctx, b, x, y, len);
  }
  while (next < wires.length) wire(ctx, wires[next++], cx, cy, unit, shades);
}

function wire(
  ctx: CanvasRenderingContext2D,
  w: Wire,
  cx: number,
  cy: number,
  unit: number,
  shades: string[],
) {
  const s = scaleAt(w.z);
  // A parabola is one curve: its control point hangs twice the sag below
  // the middle.
  ctx.beginPath();
  ctx.moveTo(cx + w.x0 * unit, cy - w.y0 * unit);
  ctx.quadraticCurveTo(
    cx + ((w.x0 + w.x1) / 2) * unit,
    cy - ((w.y0 + w.y1) / 2 - 2 * w.sag) * unit,
    cx + w.x1 * unit,
    cy - w.y1 * unit,
  );
  ctx.lineWidth = 0.9 * s;
  ctx.lineCap = "butt";
  ctx.strokeStyle = tone(shades, w.z, 0.45);
  ctx.stroke();
}

/* --- in the air ----------------------------------------------------------- */

/** Wing lengths, in body lengths: shoulder to wrist, wrist to tip. */
const ARM = 0.42;
const HAND = 0.64;

function flying(
  ctx: CanvasRenderingContext2D,
  b: Bird,
  x: number,
  y: number,
  len: number,
) {
  // The bird's own directions as they fall on the screen: ahead, to its
  // right (ahead × back), and out of its back.
  const fx = b.fx * len;
  const fy = -b.fy * len;
  const rx = (b.fy * b.uz - b.fz * b.uy) * len;
  const ry = -(b.fz * b.ux - b.fx * b.uz) * len;
  const ux = b.ux * len;
  const uy = -b.uy * len;

  // The stroke. The hand follows the arm a little late and tucks in on the
  // way up; gliding, the wings are held in a shallow M.
  const k = b.flap;
  const hard = 1 + 0.3 * Math.max(b.lift, b.flare);
  const arm = mix(0.2, 0.1 + 0.82 * hard * Math.sin(b.beat), k);
  const hand = mix(-0.06, -0.1 + 0.9 * hard * Math.sin(b.beat - 0.9), k);
  const tuck = 1 - 0.28 * k * Math.max(0, Math.cos(b.beat - 0.3));
  const wristOut = 0.06 + ARM * Math.cos(arm);
  const wristUp = 0.03 + ARM * Math.sin(arm);
  const tipOut = wristOut + HAND * tuck * Math.cos(hand);
  const tipUp = wristUp + HAND * tuck * Math.sin(hand);

  ctx.lineWidth = Math.max(0.55, len * 0.055);
  for (let side = -1; side <= 1; side += 2) {
    ctx.beginPath();
    at(ctx, true, x, y, fx, fy, rx, ry, ux, uy, 0.2, 0.06 * side, 0.03);
    at(
      ctx,
      false,
      x,
      y,
      fx,
      fy,
      rx,
      ry,
      ux,
      uy,
      0.26,
      wristOut * side,
      wristUp,
    );
    at(ctx, false, x, y, fx, fy, rx, ry, ux, uy, -0.1, tipOut * side, tipUp);
    at(
      ctx,
      false,
      x,
      y,
      fx,
      fy,
      rx,
      ry,
      ux,
      uy,
      -0.18,
      wristOut * 0.86 * side,
      wristUp * 0.86,
    );
    at(ctx, false, x, y, fx, fy, rx, ry, ux, uy, -0.15, 0.06 * side, 0.03);
    ctx.closePath();
    ctx.fill();
    // An outline too, so that a wing seen edge-on is still a line.
    ctx.stroke();
  }

  // The tail, spread flat like the wings.
  ctx.beginPath();
  at(ctx, true, x, y, fx, fy, rx, ry, ux, uy, -0.18, 0.05, 0);
  at(ctx, false, x, y, fx, fy, rx, ry, ux, uy, -0.56, 0.14, 0);
  at(ctx, false, x, y, fx, fy, rx, ry, ux, uy, -0.56, -0.14, 0);
  at(ctx, false, x, y, fx, fy, rx, ry, ux, uy, -0.18, -0.05, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // The body: a thick line with round ends, so that head-on it is a dot.
  ctx.beginPath();
  ctx.moveTo(x - 0.24 * fx, y - 0.24 * fy);
  ctx.lineTo(x + 0.37 * fx, y + 0.37 * fy);
  ctx.lineWidth = len * 0.22;
  ctx.lineCap = "round";
  ctx.stroke();
}

/** A point given as so far ahead, to the right and up, in body lengths. */
function at(
  ctx: CanvasRenderingContext2D,
  first: boolean,
  x: number,
  y: number,
  fx: number,
  fy: number,
  rx: number,
  ry: number,
  ux: number,
  uy: number,
  ahead: number,
  right: number,
  up: number,
) {
  const px = x + ahead * fx + right * rx + up * ux;
  const py = y + ahead * fy + right * ry + up * uy;
  if (first) ctx.moveTo(px, py);
  else ctx.lineTo(px, py);
}

/* --- on the wire ---------------------------------------------------------- */

function sitting(
  ctx: CanvasRenderingContext2D,
  b: Bird,
  x: number,
  y: number,
  len: number,
) {
  const d = b.face;

  // Just down: the wings are still out, and fold away.
  if (b.fold < 1) {
    const open = 1 - b.fold;
    const beat = Math.sin(b.beat + b.fold * 9);
    ctx.lineWidth = Math.max(0.55, len * 0.055);
    for (let side = -1; side <= 1; side += 2) {
      const reach = len * open * (0.95 + 0.1 * side);
      const lift = (0.75 + 0.35 * beat) * reach;
      const sx = x - d * 0.04 * len;
      const sy = y - 0.52 * len;
      ctx.beginPath();
      ctx.moveTo(sx + d * 0.14 * len, sy);
      ctx.lineTo(sx - d * (0.1 + 0.28 * side) * reach, sy - lift);
      ctx.lineTo(sx - d * (0.62 + 0.2 * side) * reach, sy - lift * 0.55);
      ctx.lineTo(sx - d * 0.2 * len, sy + 0.1 * len);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // The tail, down past the wire behind it.
  ctx.beginPath();
  ctx.moveTo(x - d * 0.16 * len, y - 0.24 * len);
  ctx.lineTo(x - d * 0.34 * len, y - 0.34 * len);
  ctx.lineTo(x - d * 0.66 * len, y + 0.2 * len);
  ctx.lineTo(x - d * 0.54 * len, y + 0.27 * len);
  ctx.closePath();
  ctx.fill();

  // The body: an egg leaning forward. Then the head, and a beak.
  ctx.beginPath();
  ctx.ellipse(
    x - d * 0.02 * len,
    y - 0.42 * len,
    0.41 * len,
    0.26 * len,
    -d * 0.93,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + d * 0.23 * len, y - 0.8 * len, 0.17 * len, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + d * 0.36 * len, y - 0.87 * len);
  ctx.lineTo(x + d * 0.54 * len, y - 0.77 * len);
  ctx.lineTo(x + d * 0.36 * len, y - 0.72 * len);
  ctx.closePath();
  ctx.fill();
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
