import { type Cell, MONO, alpha, clamp, hash, lerp, smooth } from "../kit";

// FAST MODE as a quadtree of invoices. The box splits into boxes, and those
// into boxes, re-splitting every half bar (double speed). Pink leaves are
// money on fire, burning down to nothing. One subtree has quietly gone rogue:
// it runs at quarter speed, ignores the wobble, and wears ON BREAK.

const BG = "#000000";
const INK = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";

const LOUD = ["FAST MODE", "CREDITS", "TOKENS", "SPEND LIMIT", "AUTO-RELOAD", "USAGE", "MEGA COOK", "OVERCOOKED", "COMPANY CARD"];
const QUIET = ["ON BREAK", "COOKING", "ON STRIKE", "SCOPE"];

let ops = 0; // fills, strokes and texts this frame
const CAP = 380;

interface State {
  f: { w: number; h: number; unit: number; wob: number; kick: number; heat: number; beat: number };
  maxDepth: number;
  rogue: number; // node id of the subtree that is not playing along
}

// Pick a split ratio for a node, blending into next half-bar's choice.
function ratio(id: number, clock: number, bend: number) {
  const b = Math.floor(clock);
  const k = smooth(0.65, 1, clock - b);
  const base = lerp(hash(id * 131 + b * 977), hash(id * 131 + (b + 1) * 977), k);
  return 0.5 + (base - 0.5) * bend;
}

function leaf(ctx: CanvasRenderingContext2D, s: State, id: number, x: number, y: number, w: number, h: number, rogue: boolean, clock: number) {
  if (ops > CAP) return;
  const { unit, kick, heat, beat } = s.f;
  const b = Math.floor(clock);
  const roll = hash(id * 7 + b * 31);
  const pad = Math.max(0.5, unit * 0.004);
  const big = Math.min(w, h) > unit * 0.16;

  if (rogue) {
    // The one on break: grey, slow, outlined, unbothered.
    ctx.strokeStyle = alpha(GREY, 0.7);
    ctx.lineWidth = Math.max(0.5, unit * 0.003);
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
    ops++;
    if (big) word(ctx, QUIET[Math.floor(hash(id + b) * QUIET.length)], x, y, w, h, GREY, 0.8);
    return;
  }

  if (roll < 0.25 + 0.5 * heat) {
    // Money on fire: a pink block burning down from the top through the beat.
    const burn = (beat * 2 + hash(id) * 4) % 1; // double speed
    const left = 1 - burn;
    ctx.fillStyle = alpha(HOT, 0.25 + 0.5 * left);
    ctx.fillRect(x + pad, y + pad + (h - pad * 2) * burn, w - pad * 2, (h - pad * 2) * left);
    ops++;
    // the scorched edge, white hot on the kick
    ctx.fillStyle = alpha(INK, 0.3 + 0.7 * kick);
    ctx.fillRect(x + pad, y + pad + (h - pad * 2) * burn, w - pad * 2, Math.max(1, unit * 0.004));
    ops++;
    if (big) word(ctx, LOUD[Math.floor(hash(id * 3 + b) * LOUD.length)], x, y, w, h, INK, 0.9);
  } else if (roll < 0.55 + 0.3 * heat) {
    // A receipt: white frame
    ctx.strokeStyle = alpha(INK, 0.5 + 0.5 * kick);
    ctx.lineWidth = Math.max(0.5, unit * 0.004);
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
    ops++;
    if (big && roll > 0.5) word(ctx, LOUD[Math.floor(roll * 97) % LOUD.length], x, y, w, h, HOT, 0.9);
  } else {
    // Spent: solid grey tile, the ones already paid for
    ctx.fillStyle = alpha(GREY, 0.2 + 0.3 * hash(id + b));
    ctx.fillRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
    ops++;
  }
}

// A term squeezed to fit its box.
function word(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, col: string, a: number) {
  if (ops > CAP) return;
  const size = Math.min(h * 0.28, (w * 0.86) / (text.length * 0.62));
  if (size < 5) return;
  ctx.font = `700 ${size}px ${MONO}`;
  ctx.fillStyle = alpha(col, a);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2);
  ops++;
}

// Binary split, along the long side mostly; the wobble bends the cut.
function split(ctx: CanvasRenderingContext2D, s: State, id: number, depth: number, x: number, y: number, w: number, h: number, rogue: boolean) {
  const { unit, wob, beat } = s.f;
  if (!rogue && id === s.rogue) rogue = true;
  const clock = rogue ? beat / 8 : beat / 2; // FAST MODE: everyone else re-splits twice a bar
  const stop = hash(id * 17 + Math.floor(clock) * 5);
  const small = Math.min(w, h) < unit * 0.035;
  const enough = depth >= s.maxDepth || (depth > 2 && stop < 0.18 + depth * 0.04);
  if (small || enough || ops > CAP) return leaf(ctx, s, id, x, y, w, h, rogue, clock);

  const bend = rogue ? 0.3 : 0.25 + 0.95 * wob;
  const r = clamp(ratio(id, clock, bend), 0.12, 0.88);
  const vertical = w > h * 1.15 || (h <= w * 1.15 && hash(id * 3 + Math.floor(clock)) < 0.5);
  if (vertical) {
    split(ctx, s, id * 2, depth + 1, x, y, w * r, h, rogue);
    split(ctx, s, id * 2 + 1, depth + 1, x + w * r, y, w * (1 - r), h, rogue);
  } else {
    split(ctx, s, id * 2, depth + 1, x, y, w, h * r, rogue);
    split(ctx, s, id * 2 + 1, depth + 1, x, y + h * r, w, h * (1 - r), rogue);
  }
}

const cell: Cell = {
  title: "FAST MODE, itemised",
  note: "Boxes split into invoices at double speed and burn pink; one sub-agent quietly takes its break anyway.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    ops = 0;
    ctx.save();
    // Mostly opaque: a faint smear of the last spend survives
    ctx.fillStyle = alpha(BG, 0.82);
    ctx.fillRect(0, 0, w, h);

    // Depth grows with heat: calm is a few big invoices, the drop is a blizzard.
    const maxDepth = Math.round(3 + 4 * f.heat + 1.5 * f.wob);
    // The rogue subtree: a depth-2 or -3 node, re-chosen every two bars.
    const pick = hash(Math.floor(f.beat / 8) + f.seed * 101);
    const rogue = pick < 0.5 ? 4 + Math.floor(pick * 8) : 8 + Math.floor((pick - 0.5) * 16);
    const s: State = { f: { w, h, unit, wob: f.wob, kick: f.kick, heat: f.heat, beat: f.beat }, maxDepth, rogue };

    // Jitter on the kick at high heat: the whole ledger shakes
    const jx = (hash(Math.floor(f.t * 30)) - 0.5) * unit * 0.02 * f.kick * f.heat;
    const m = unit * 0.02;
    split(ctx, s, 1, 0, m + jx, m, w - m * 2, h - m * 2, false);

    // The meter along the bottom, running twice as fast as the music
    const run = (f.beat * 2) % 4 / 4;
    ctx.fillStyle = alpha(HOT, 0.6 + 0.4 * f.kick);
    ctx.fillRect(0, h - m * 0.6, w * run, m * 0.6);
    ctx.restore();
  },
};

export default cell;
