import { type Cell, MONO, rng } from "../kit";

// The usage meter: a grid of life-like cells that steps on every beat and
// is re-seeded on every bar. A strip along the bottom is the meter, filling
// up. When it tops out the SPEND LIMIT goes up and a red tally gets a mark.
// The new hire labels the bars with terms it has only half learned.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

// Rules as [neighbour counts that birth a cell, counts that keep one alive].
const RULES: [number[], number[]][] = [
  [[3], [2, 3]], // plain life
  [[3, 6], [2, 3]], // HIGHLIFE-ish
  [[3, 6, 7, 8], [3, 4, 6, 7, 8]], // day and night
  [[2], []], // SEEDS: everything dies, only sparks
];

// The terms the meter is labelled with, one per bar, in the order they come.
const TERMS = [
  "CREDITS",
  "TOKENS",
  "AUTO-RELOAD",
  "SPEND LIMIT",
  "USAGE",
  "COMPANY CARD",
  "OUT THE WAZOO",
];

// Grid state, made again when the box changes size.
let cols = 0;
let rows = 0;
let cur = new Uint8Array(0); // 1 where a cell is alive
let nxt = new Uint8Array(0);
let age = new Uint8Array(0); // how many beats it has survived, capped
let madeFor = "";

let lastStep = -1; // the last beat a step was taken on
let lastBar = -1; // the bar the grid was last re-seeded for
let rule = 0;
let meter = 0; // the usage meter, 0..1
let raises = 0; // how many times the SPEND LIMIT has gone up

// Fill the grid with noise from a seeded run of numbers.
function reseed(r: () => number) {
  for (let i = 0; i < cur.length; i++) {
    cur[i] = r() < 0.3 ? 1 : 0;
    age[i] = 0;
  }
}

// One beat of the automaton on a wrapping grid. Heat adds sparks.
function step(heat: number, r: () => number) {
  const [born, live] = RULES[rule];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // Count the eight neighbours, wrapping at the edges.
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = (x + dx + cols) % cols;
          const yy = (y + dy + rows) % rows;
          n += cur[yy * cols + xx];
        }
      }
      const i = y * cols + x;
      const alive = cur[i] === 1;
      const on = alive ? live.includes(n) : born.includes(n);
      nxt[i] = on ? 1 : 0;
      age[i] = on ? (alive ? Math.min(age[i] + 1, 9) : 0) : 0;
    }
  }
  // Swap the two grids: the next one is now the current one.
  const t = cur;
  cur = nxt;
  nxt = t;
  // The hotter it gets, the more random sparks land on the grid.
  const sparks = Math.round(heat * heat * 8);
  for (let k = 0; k < sparks; k++) {
    const i = Math.floor(r() * cur.length);
    cur[i] = 1;
    age[i] = 0;
  }
}

const cell: Cell = {
  title: "Usage meter, stepped on the beat",
  note: "Watching CREDITS and SPEND LIMIT tick up while the swarm cooks.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    // Cells are one eighteenth of the short side; the grid fills the box.
    const s = unit / 18;
    const c = Math.max(4, Math.floor(w / s));
    const r = Math.max(4, Math.floor(h / s));

    // Made the first time, and again when the box changes size.
    const key = `${c}x${r}`;
    if (key !== madeFor) {
      madeFor = key;
      cols = c;
      rows = r;
      cur = new Uint8Array(cols * rows);
      nxt = new Uint8Array(cols * rows);
      age = new Uint8Array(cols * rows);
      lastBar = -1; // forces a re-seed on the next beat
    }

    // Advance the automaton once for each new beat, and reseed each bar.
    const stepNo = Math.floor(f.beat);
    if (stepNo !== lastStep) {
      lastStep = stepNo;
      const bar = Math.floor(stepNo / 4);
      const r2 = rng(f.seed * 7919 + stepNo);
      meter += 0.02 + 0.05 * f.heat;
      if (meter >= 1) {
        meter -= 1;
        raises++;
      }
      if (bar !== lastBar) {
        // A new bar: a new rule and a fresh seed, so no two bars match.
        lastBar = bar;
        rule = Math.floor(r2() * RULES.length);
        reseed(r2);
      } else {
        step(f.heat, r2);
      }
    }

    ctx.save();
    // Paper every frame: the grid is drawn fresh, with no trails.
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // The grid, centred, rocking a little on the bass.
    const ox = (w - cols * s) / 2 + f.wob * s * 0.2;
    const oy = (h - rows * s) / 2;
    // Cells shrink on the kick, so the grid pulses.
    const inset = s * (0.08 + 0.12 * f.kick);
    const side = s - inset * 2;

    // Three passes, one per colour: newborn red, young blue, old ink.
    const passes: [string, (a: number) => boolean][] = [
      [RED, (a) => a === 0],
      [BLUE, (a) => a >= 1 && a <= 2],
      [INK, (a) => a >= 3],
    ];
    for (const [colour, pick] of passes) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          if (cur[i] === 1 && pick(age[i])) {
            ctx.rect(ox + x * s + inset, oy + y * s + inset, side, side);
          }
        }
      }
      ctx.fill();
    }

    // The label: the term for this bar, with the bar number under it.
    const pad = unit * 0.04;
    const fs = Math.max(9, unit * 0.045);
    ctx.font = `${fs}px ${MONO}`;
    ctx.fillStyle = INK;
    const bar = Math.max(0, lastBar);
    ctx.fillText(TERMS[bar % TERMS.length], pad, pad + fs);
    ctx.fillStyle = BLUE;
    ctx.fillText(`BAR ${bar}`, pad, pad + fs * 2.3);

    // The tally of SPEND LIMIT raises: a red mark for each, up to twenty.
    ctx.fillStyle = RED;
    const marks = Math.min(raises, 20);
    const mw = Math.max(1, unit * 0.008);
    for (let k = 0; k < marks; k++) {
      ctx.fillRect(w - pad - (k + 1) * mw * 2, pad, mw, fs * 1.4);
    }

    // The usage meter: a blue strip along the bottom that fills to the top.
    const stripH = Math.max(3, unit * 0.025);
    ctx.fillStyle = INK;
    ctx.fillRect(0, h - stripH, w, stripH);
    ctx.fillStyle = BLUE;
    ctx.fillRect(0, h - stripH, w * meter, stripH);

    ctx.restore();
  },
};

export default cell;
