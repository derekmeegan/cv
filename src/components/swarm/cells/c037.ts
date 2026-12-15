import { type Cell, type Frame, TAU, MONO, alpha, clamp, hash, lerp } from "../kit";

// A DIVINE loot box: halo, wings, beams, the works. Opened on the wobble.
// Inside: a TV. On the TV: another divine box. Inside that: another TV.
// Everything is drawn by things going round things going round things.

const BG = "#0b0614";
const VIO = "#9b5cff";
const PINK = "#ff4fd8";
const INK = "#f2f2f2";

let clock = 0; // the worker's own clock: it sags when it is tired
let madeFor = "";

// One point of a chain of epicycles: arm k has radius r[k], speed s[k].
const epi = (r: number[], s: number[], p: number, a: number) => {
  let x = 0, y = 0;
  for (let k = 0; k < r.length; k++) {
    x += r[k] * Math.cos(s[k] * a + p * (k + 1));
    y += r[k] * Math.sin(s[k] * a + p * (k + 1));
  }
  return [x, y];
};

// The halo: a hypotrochoid, squashed into perspective.
function halo(ctx: CanvasRenderingContext2D, u: number, lobes: number, f: Frame) {
  const R = u * 0.5;
  const r = R / lobes;
  const d = r * (0.6 + 1.4 * f.wob);
  ctx.beginPath();
  for (let i = 0; i <= 180; i++) {
    const a = (i / 180) * TAU;
    const x = (R - r) * Math.cos(a + clock * 0.3) + d * Math.cos(((R - r) / r) * a);
    const y = (R - r) * Math.sin(a + clock * 0.3) - d * Math.sin(((R - r) / r) * a);
    if (i) ctx.lineTo(x, y * 0.3);
    else ctx.moveTo(x, y * 0.3);
  }
  ctx.stroke();
}

// A wing: one closed epicycle loop, flapping (bending) with the wobble.
function wing(ctx: CanvasRenderingContext2D, u: number, side: number, bar: number, f: Frame) {
  const r = [u * 0.28, u * 0.11 * (1 + f.wob), u * 0.05 * (1 + f.heat)];
  const s = [1, -(3 + Math.floor(hash(bar) * 4)), 7 + Math.floor(hash(bar + 9) * 5)];
  ctx.save();
  ctx.scale(side, 1);
  ctx.translate(u * 0.5, -u * 0.15);
  ctx.rotate(-0.5 + f.wob * 0.9 - 0.25 * Math.sin(clock * 2));
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const [x, y] = epi(r, s, clock * 0.4, (i / 140) * TAU);
    const px = Math.abs(x) + u * 0.12; // keep the feathers outward
    if (i) ctx.lineTo(px, y * 0.8);
    else ctx.moveTo(px, y * 0.8);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// A gear with teeth, turning.
function gear(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, turn: number) {
  ctx.beginPath();
  const teeth = 10;
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU + turn;
    const rr = i % 2 ? rad : rad * 0.78;
    if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.stroke();
}

// The shrine, at size u, around the origin. depth: how many boxes down.
function shrine(ctx: CanvasRenderingContext2D, u: number, depth: number, f: Frame, bar: number) {
  const lw = Math.max(0.5, u * 0.008);
  ctx.lineWidth = lw;
  const open = clamp(f.wob * 1.15 + 0.08 * Math.sin(clock + depth)); // lid, on the wob
  const box = u * 0.34;

  // Beams of divine light out of the open box.
  if (open > 0.15) {
    ctx.fillStyle = alpha(PINK, 0.12 + 0.18 * open);
    ctx.beginPath();
    const n = 5 + Math.floor(f.heat * 6);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i / (n - 1)) - 0.5) * (0.6 + open * 1.6);
      const L = u * (0.9 + 0.4 * f.kick);
      ctx.moveTo(0, -box * 0.5);
      ctx.lineTo(Math.cos(a - 0.05) * L, -box * 0.5 + Math.sin(a - 0.05) * L);
      ctx.lineTo(Math.cos(a + 0.05) * L, -box * 0.5 + Math.sin(a + 0.05) * L);
    }
    ctx.fill();
  }

  // Wings, both sides.
  ctx.fillStyle = alpha(VIO, 0.18);
  ctx.strokeStyle = alpha(VIO, 0.9);
  wing(ctx, u, 1, bar + depth, f);
  wing(ctx, u, -1, bar + depth, f);

  // Gears going round gears going round the box, at three speeds.
  ctx.strokeStyle = alpha(INK, 0.55);
  let gx = 0, gy = 0;
  let rad = u * 0.42;
  for (let k = 0; k < 3; k++) {
    const a = clock * (0.7 + k * 1.3) * (k % 2 ? -1 : 1) + depth;
    gx += Math.cos(a) * rad;
    gy += Math.sin(a) * rad * 0.8;
    gear(ctx, gx, gy, rad * 0.22, -a * 3);
    rad *= 0.42 + 0.2 * f.wob;
  }

  // The TV, rising out of the box as the lid opens.
  const rise = open * box * 0.95;
  const tw = box * 0.82;
  const th = tw * 0.72;
  const ty = -box * 0.5 - rise * 0.9 + th * 0.2;
  ctx.fillStyle = BG;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-tw * 0.15, ty - th / 2); ctx.lineTo(-tw * 0.35, ty - th / 2 - th * 0.45 * open);
  ctx.moveTo(tw * 0.15, ty - th / 2); ctx.lineTo(tw * 0.38, ty - th / 2 - th * 0.4 * open);
  ctx.stroke();
  ctx.fillRect(-tw / 2, ty - th / 2, tw, th);
  ctx.strokeRect(-tw / 2, ty - th / 2, tw, th);
  // On the screen: the next box down, which will also hold a TV.
  if (depth > 0 && open > 0.2) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-tw * 0.42, ty - th * 0.42, tw * 0.84, th * 0.84);
    ctx.clip();
    ctx.translate(0, ty + th * 0.12);
    shrine(ctx, th * 0.55, depth - 1, f, bar);
    ctx.restore();
    ctx.lineWidth = lw;
  } else {
    ctx.fillStyle = alpha(VIO, 0.3 + 0.5 * f.kick);
    ctx.fillRect(-tw * 0.42, ty - th * 0.42, tw * 0.84, th * 0.84);
  }

  // The crate, and its lid on a back hinge.
  ctx.fillStyle = alpha(VIO, 0.85);
  ctx.strokeStyle = INK;
  ctx.fillRect(-box / 2, -box / 2, box, box);
  ctx.strokeRect(-box / 2, -box / 2, box, box);
  ctx.beginPath();
  ctx.moveTo(-box / 2, 0); ctx.lineTo(box / 2, 0); ctx.moveTo(0, -box / 2); ctx.lineTo(0, box / 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(box / 2, -box / 2);
  ctx.rotate(-open * 2.1);
  ctx.fillStyle = PINK;
  ctx.fillRect(-box * 1.04, -box * 0.16, box * 1.08, box * 0.16);
  ctx.strokeRect(-box * 1.04, -box * 0.16, box * 1.08, box * 0.16);
  ctx.restore();

  // The halo, hovering over the lot.
  ctx.save();
  ctx.translate(0, -box * 0.5 - rise - u * 0.32);
  ctx.strokeStyle = alpha(PINK, 0.9);
  halo(ctx, u * (0.6 + 0.2 * f.kick), 3 + Math.floor(hash(bar * 7 + depth) * 6), f);
  ctx.restore();
}

const cell: Cell = {
  title: "Divine Crate, Day Four",
  note: "A winged, haloed loot box opens with full ceremony on the wobble, and holds a TV. The TV holds another one.",
  draw(ctx, f) {
    const { w, h } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      clock = hash(f.seed) * 100;
    }
    const bar = Math.floor(f.beat / 4);
    // Some bars the worker is ON BREAK: everything slows and droops.
    const onBreak = hash(bar * 13 + 5) < 0.25 - 0.2 * f.heat;
    const sag = onBreak ? 0.12 : 0.55 + 0.45 * Math.sin(f.t * 0.21) ** 2;
    clock += f.dt * sag * (0.6 + 2.2 * f.heat + f.wob);

    ctx.save();
    // Trails, so the gears leave spirographs behind them.
    ctx.fillStyle = alpha(BG, onBreak ? 0.12 : 0.28 + 0.2 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);

    // The whole shrine droops when tired, and shakes when hot.
    const shake = f.heat * f.kick * u * 0.02;
    ctx.translate(w / 2 + Math.sin(f.t * 31) * shake, h * 0.6 + (onBreak ? u * 0.06 : 0) + Math.cos(f.t * 27) * shake);
    ctx.rotate((onBreak ? 0.25 : 0.05) * Math.sin(clock * 0.5) + f.heat * 0.1 * Math.sin(f.beat * Math.PI));
    const depth = 1 + Math.round(f.heat * 2);
    shrine(ctx, u * lerp(0.42, 0.5, f.kick * 0.3), depth, f, bar);
    ctx.restore();

    // The status line, worn out.
    if (u > 90) {
      ctx.save();
      const words = onBreak
        ? "ON BREAK"
        : f.heat > 0.7
          ? ["MEGA COOK", "SWARM IT HARD", "SWARMS OF AGENTS", "OVERCOOKED"][bar % 4]
          : ["MEGA COOKING", "IS IT FIXED", "LET HIM COOK", "CREDITS"][bar % 4];
      ctx.font = `bold ${Math.round(u * 0.055)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = alpha(onBreak ? INK : PINK, 0.5 + 0.5 * f.kick);
      ctx.fillText(words, w / 2, h - u * 0.05);
      ctx.restore();
    }
  },
};

export default cell;
