import { type Cell, MONO, SANS, alpha, rng, smooth } from "../kit";

// Cell 083: the boss keeps asking if the CARS are done, then finds out they
// were three quarters done all along, and lets them cook. A made-up life-like
// automaton, stepped once per whole beat. The blue bar sweeping down is the boss.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";
const AGE_INK = [RED, INK, BLUE]; // newborn, middle-aged, old cells

// Two rules, swapped each bar. born[n] / keep[n]: does a cell with n live
// neighbours come alive, or stay alive?
const RULE_LIFE = { born: [0, 0, 0, 1, 0, 0, 0, 0, 0], keep: [0, 0, 1, 1, 0, 0, 0, 0, 0] };
const RULE_HIGH = { born: [0, 0, 0, 1, 0, 0, 1, 0, 0], keep: [0, 0, 1, 1, 0, 0, 0, 0, 0] };
type Rule = typeof RULE_LIFE;

// The grid, its spare copy, each cell's age, and the worker's own dice.
let cols = 0;
let rows = 0;
let cs = 1; // size of one cell, in pixels
let grid = new Uint8Array(0);
let nxt = new Uint8Array(0);
let age = new Uint8Array(0);
let madeFor = "";
let lastBeat = -1;
let r = rng(0);

// Made again when the box changes size: about fourteen cells across the short side.
function build(w: number, h: number, seed: number) {
  cs = Math.min(w, h) / 14;
  cols = Math.max(4, Math.floor(w / cs));
  rows = Math.max(4, Math.floor(h / cs));
  grid = new Uint8Array(cols * rows);
  nxt = new Uint8Array(cols * rows);
  age = new Uint8Array(cols * rows);
  const make = rng(seed);
  for (let i = 0; i < grid.length; i++) grid[i] = make() < 0.3 ? 1 : 0;
  r = rng(seed + 7);
  lastBeat = -1;
}

// One generation: count live neighbours (the edges wrap round), then apply the rule.
function step(rule: Rule) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) n += grid[((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols)];
        }
      }
      const i = y * cols + x;
      const live = grid[i] === 1;
      const on = live ? rule.keep[n] === 1 : rule.born[n] === 1;
      nxt[i] = on ? 1 : 0;
      age[i] = on ? (live ? Math.min(age[i] + 1, 2) : 0) : 0;
    }
  }
  const spare = grid;
  grid = nxt;
  nxt = spare;
}

// Top the grid up with new cells until it is `frac` full. The boss is very sure of this.
function topUp(frac: number) {
  const want = Math.floor(grid.length * frac);
  let have = 0;
  for (let i = 0; i < grid.length; i++) have += grid[i];
  for (let guard = 0; have < want && guard < 5000; guard++) {
    const i = Math.floor(r() * grid.length);
    if (!grid[i]) {
      grid[i] = 1;
      age[i] = 0;
      have++;
    }
  }
}

// Called once for every whole beat. The story runs on a 16-beat loop.
function onBeat(b: number, heat: number) {
  const rule = Math.floor(b / 4) % 2 === 0 ? RULE_LIFE : RULE_HIGH;
  const phase = b % 16;

  if (b % 4 === 0) {
    // New bar, new arrangement: a band of noise on a random pair of rows.
    const top = Math.floor(r() * rows);
    for (let y = top; y < Math.min(rows, top + 2); y++) {
      for (let x = 0; x < cols; x++) {
        grid[y * cols + x] = r() < 0.5 ? 1 : 0;
        age[y * cols + x] = 0;
      }
    }
  }

  if (phase < 8) {
    // Unhurried CARS: one generation every other beat, the boss looking on.
    if (b % 2 === 0) step(rule);
  } else if (phase < 12) {
    // The asking: a row of CARS drives across, a generation every beat.
    const row = b % rows;
    for (let x = 0; x < cols; x++) {
      if ((x + b * 2) % 4 === 0) {
        grid[row * cols + x] = 1;
        age[row * cols + x] = 0;
      }
    }
    step(rule);
  } else {
    // The answer: the cars were three quarters done. Top up, then let it cook.
    topUp(0.75);
    if (phase >= 15) step(rule);
  }

  // Heat throws in stray cells: none when quiet, several at the drop.
  const flips = Math.floor(heat * 8);
  for (let k = 0; k < flips; k++) {
    const i = Math.floor(r() * grid.length);
    grid[i] ^= 1;
    age[i] = 0;
  }
}

const cell: Cell = {
  title: "Three Quarters All Along",
  note: "The boss keeps asking after the cars, then learns they were three quarters done.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);

    // Made the first time, and again when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      build(w, h, f.seed);
    }

    // Step only on a whole beat, however many frames were skipped.
    const b = Math.floor(f.beat);
    if (f.beat >= 0 && b !== lastBeat) {
      lastBeat = b;
      onBeat(b, f.heat);
    }

    const ox = (w - cols * cs) / 2;
    const oy = (h - rows * cs) / 2;
    const pb = f.beat % 16; // where we are in the 16-beat story
    const bar = Math.floor(f.beat / 4);

    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // Live cells, one fill per ink, sorted by age.
    const gap = cs * 0.14;
    for (let a = 0; a < 3; a++) {
      ctx.fillStyle = AGE_INK[a];
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          if (grid[i] && age[i] === a) {
            ctx.rect(ox + x * cs + gap, oy + y * cs + gap, cs - 2 * gap, cs - 2 * gap);
          }
        }
      }
      ctx.fill();
    }

    // The boss's voice: a blue bar that sweeps down the grid on every beat.
    const sweep = f.beat - Math.floor(f.beat);
    const by = oy + ((Math.floor(f.beat) % rows) + sweep) * cs;
    ctx.fillStyle = alpha(BLUE, 0.15 + 0.4 * f.kick);
    ctx.fillRect(ox, by, cols * cs, cs * 0.1);

    // The words: CARS? while he asks, COOK once he has learnt the answer.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${unit * 0.2}px ${SANS}`;
    if (pb >= 8 && pb < 12) {
      ctx.fillStyle = alpha(RED, 0.9 * smooth(8, 8.4, pb) * (1 - smooth(11.4, 12, pb)));
      ctx.fillText("CARS?", w / 2, h / 2);
    }
    if (pb >= 12) {
      ctx.fillStyle = alpha(BLUE, 0.9 * smooth(12, 12.6, pb) * (1 - smooth(15.4, 16, pb)));
      ctx.fillText("COOK", w / 2, h / 2);
    }

    // A swarm term in the top corner, and a progress bar with a red tick at three quarters.
    ctx.font = `${Math.max(9, unit * 0.04)}px ${MONO}`;
    ctx.fillStyle = alpha(INK, 0.85);
    ctx.textAlign = "left";
    ctx.fillText(bar % 2 ? "MEGA COOK" : "SWARM IT HARD", unit * 0.04, unit * 0.05);

    let alive = 0;
    for (let i = 0; i < grid.length; i++) alive += grid[i];
    const frac = alive / grid.length;
    const bw = w * 0.6;
    const bx = (w - bw) / 2;
    const byy = h - unit * 0.07;
    ctx.fillStyle = alpha(INK, 0.12);
    ctx.fillRect(bx, byy, bw, unit * 0.02);
    ctx.fillStyle = INK;
    ctx.fillRect(bx, byy, bw * frac, unit * 0.02);
    ctx.fillStyle = RED;
    ctx.fillRect(bx + bw * 0.75 - unit * 0.004, byy - unit * 0.02, unit * 0.008, unit * 0.06);

    // A kick flashes a red frame round the box.
    if (f.kick > 0.5) {
      ctx.strokeStyle = alpha(RED, f.kick * 0.7);
      ctx.lineWidth = unit * 0.02;
      ctx.strokeRect(0, 0, w, h);
    }
    ctx.restore();
  },
};

export default cell;
