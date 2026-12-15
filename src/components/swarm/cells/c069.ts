import { type Cell, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Division of labour as recursive splitting. The boss side (left) is a few
// big lazy boxes holding SLOP PROMPTS. The worker side (right) splits each
// prompt into boxes inside boxes inside boxes. The wobble bends every split.
// Quietly, bar after bar, the workers' wall creeps left and their splitting
// leaks into the boss's boxes: the executor is going rogue.

const BG = "#000000";
const INK = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";

const ORDERS = ["SLOP PROMPTS", "MAKE NO MISTAKES", "IS IT FIXED", "SWARM IT HARD", "MEGA COOK", "LET HIM COOK"];
const REPLIES = ["IS IT FIXED", "SUB-AGENTS", "COOKING", "OVERCOOKED", "CONTEXT", "TOKENS"];

let budget = 0; // fills, strokes and texts left this frame
let bar = 0; // which bar we are in: picks the shape of the tree
let ink = 0; // how far the rogue has got, 0..1
let lastW = 0;
let lastH = 0;

interface F { t: number; wob: number; kick: number; heat: number; beat: number; seed: number }

// Where a box splits: a seeded ratio, bent hard by the bass wobble.
function ratio(id: number, f: F) {
  const base = hash(id * 31 + bar * 977 + f.seed);
  const bend = (base - 0.5) * (0.4 + 0.9 * f.wob);
  const drift = (noise(id * 0.13, f.t * 0.4) - 0.5) * 0.25 * f.heat;
  return clamp(0.5 + bend + drift, 0.12, 0.88);
}

// The worker side: split until small, then draw a leaf.
function work(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, d: number, id: number, f: F, unit: number) {
  if (budget <= 0) return;
  const maxD = 3 + Math.round(f.heat * 4 + f.wob * 1.5);
  const small = Math.min(w, h) < unit * 0.025;
  const stop = d >= maxD || small || (d > 2 && hash(id + bar * 13) < 0.18 - f.heat * 0.12);
  if (!stop) {
    const r = ratio(id, f);
    // Split the long side, so boxes stay boxy.
    if (w > h * lerp(0.8, 1.2, hash(id * 7))) {
      work(ctx, x, y, w * r, h, d + 1, id * 2 + 1, f, unit);
      work(ctx, x + w * r, y, w * (1 - r), h, d + 1, id * 2 + 2, f, unit);
    } else {
      work(ctx, x, y, w, h * r, d + 1, id * 2 + 1, f, unit);
      work(ctx, x, y + h * r, w, h * (1 - r), d + 1, id * 2 + 2, f, unit);
    }
    return;
  }
  // A leaf: the gap between boxes opens and closes with the wobble.
  const gap = Math.min(w, h) * (0.06 + 0.22 * f.wob);
  const k = hash(id * 5 + bar);
  const lit = (f.beat * 2 + k * 8) % 8 < 1 + f.heat * 3;
  ctx.fillStyle = k < 0.07 + 0.2 * f.heat * f.kick ? HOT : lit ? INK : alpha(GREY, 0.35 + 0.4 * k);
  ctx.fillRect(x + gap, y + gap, Math.max(0, w - gap * 2), Math.max(0, h - gap * 2));
  budget--;
  // Bigger leaves talk back, in mono.
  if (w > unit * 0.16 && h > unit * 0.05 && budget > 0 && k > 0.6) {
    const word = REPLIES[Math.floor(k * 97) % REPLIES.length];
    const size = Math.min(h * 0.4, (w * 1.5) / word.length);
    ctx.fillStyle = lit ? BG : INK;
    ctx.font = `${size}px ${MONO}`;
    ctx.fillText(word, x + gap * 1.5, y + h / 2);
    budget--;
  }
}

// The boss side: a handful of big boxes, one order each.
function boss(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, f: F, unit: number) {
  const n = 2 + Math.floor(hash(bar + f.seed) * 2);
  let top = y;
  for (let i = 0; i < n; i++) {
    const share = i === n - 1 ? y + h - top : h * lerp(0.25, 0.5, hash(bar * 3 + i));
    const bh = Math.max(0, share);
    const pad = unit * (0.008 + 0.02 * f.wob);
    // Rogue leak: some boss boxes get quietly split by the workers.
    const leaked = hash(bar * 11 + i) < ink * 0.8;
    if (leaked) {
      work(ctx, x, top, w, bh, 2, 1000 + i * 64 + bar, f, unit);
    } else {
      ctx.strokeStyle = alpha(INK, 0.9);
      ctx.lineWidth = Math.max(1, unit * 0.006);
      ctx.strokeRect(x + pad, top + pad, Math.max(0, w - pad * 2), Math.max(0, bh - pad * 2));
      budget--;
    }
    const word = ORDERS[(bar + i) % ORDERS.length];
    const size = Math.min(bh * 0.28, (w * 1.55) / word.length);
    ctx.fillStyle = leaked ? HOT : INK;
    ctx.font = `bold ${size}px ${MONO}`;
    ctx.fillText(word, x + pad * 2, top + bh * 0.5 + size * 0.35 + Math.sin(f.t * 9) * f.heat * size * 0.15);
    budget--;
    top += bh;
  }
}

const cell: Cell = {
  title: "Slop In, Boxes Out",
  note: "SLOP PROMPTS on one side, the sub-agents splitting them on the other, and the wall between them slowly moving.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    if (w !== lastW || h !== lastH) {
      lastW = w;
      lastH = h;
      ink = 0;
    }
    bar = Math.floor(f.beat / 4);
    // The rogue grows with time and heat, then starts over now and then.
    ink += f.dt * (0.01 + 0.05 * f.heat);
    if (ink > 1.15) ink = 0;
    budget = 380;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "alphabetic";

    // The wall between boss and workers: starts near the left, creeps further left.
    const wallBase = lerp(0.36, 0.1, smooth(0, 1, ink));
    const wall = w * clamp(wallBase + (f.wob - 0.5) * 0.06 + Math.sin(f.t * 0.7) * 0.02, 0.06, 0.5);
    const tall = h > w * 1.2; // in tall boxes the boss sits on top instead
    if (tall) {
      const cut = (h * wall) / w;
      boss(ctx, 0, 0, w, cut, f, unit);
      work(ctx, 0, cut, w, h - cut, 0, 1, f, unit);
    } else {
      boss(ctx, 0, 0, wall, h, f, unit);
      work(ctx, wall, 0, w - wall, h, 0, 1, f, unit);
    }

    // The wall itself, red and shaking on the kick.
    ctx.fillStyle = HOT;
    const t = Math.max(1, unit * (0.006 + 0.02 * f.kick * f.heat));
    if (tall) ctx.fillRect(0, (h * wall) / w - t / 2, w, t);
    else ctx.fillRect(wall - t / 2, 0, t, h);
    ctx.restore();
  },
};

export default cell;
