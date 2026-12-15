import { type Cell, MONO, alpha, hash, rng } from "../kit";

// Five departments fight over one editor window. The window is a grid of
// cells, each owned by a department or by nobody. Each beat the grid steps
// like a life-like automaton: cells are born, starve, get taken over or
// change their minds. Each bar a department is handed a block of the window
// (MEGA COOK), the window cracks, and when the heat is high it tips over.

const BG = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";
const COLS = 24;
const ROWS = 16;
const DEPTS = ["MAIN", "CARS", "GRAPHICS", "FUNCTIONALITY", "ISLAND"];
const TERMS = ["SWARM IT HARD", "MEGA COOK", "OVERCOOKED", "LET HIM COOK", "COOKING", "SWARMS OF AGENTS", "MEGA COOKING", "MASS SWARMING"];
// The inks the departments can have; each bar shuffles who gets which.
const INKS = [INK, RED, BLUE, alpha(INK, 0.5), alpha(RED, 0.55)];

// 0 is nobody; 1 to 5 are the departments.
let grid = new Uint8Array(COLS * ROWS);
let next = new Uint8Array(COLS * ROWS);
const count = new Uint8Array(6); // neighbour counts per department, reused

let ready = false;
let lastBeat = -1;
let lastBar = -1;
let perm = [0, 1, 2, 3, 4]; // department d+1 uses INKS[perm[d]]
let sag = 0; // jumps to 1 on each step, then slumps back
let crack = 0; // jumps to 1 on each bar, then fades
let cracks: number[] = []; // four cracks, four numbers each, 0..1

/** Paint a block of the grid with one department (clipped to the grid). */
const seedBlock = (dept: number, x0: number, y0: number, bw: number, bh: number) => {
  for (let y = y0; y < y0 + bh; y++) {
    for (let x = x0; x < x0 + bw; x++) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) grid[y * COLS + x] = dept;
    }
  }
};

/** Start the fight again: five departments, each with a block. */
const reset = (seed: number) => {
  const r = rng(seed);
  grid.fill(0);
  for (let d = 1; d <= 5; d++) {
    seedBlock(d, Math.floor(r() * COLS), Math.floor(r() * ROWS), 3 + Math.floor(r() * 5), 2 + Math.floor(r() * 4));
  }
};

/** One generation: cells live or die by their neighbours. */
const stepGrid = (beatN: number, heat: number) => {
  const mutate = 0.01 + 0.07 * heat; // hotter, more cells change their minds
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      count.fill(0);
      // Count the eight neighbours by department; the office wraps round.
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) count[grid[((y + dy + ROWS) % ROWS) * COLS + ((x + dx + COLS) % COLS)]]++;
        }
      }
      // The strongest rival department around this cell.
      let best = 1;
      for (let d = 2; d <= 5; d++) if (count[d] > count[best]) best = d;

      const cur = grid[i];
      let out = cur;
      if (cur === 0) {
        if (count[best] === 3) out = best; // born into the strongest department
      } else if (count[cur] < 2) {
        out = count[best] >= 3 ? best : 0; // starved: taken over, or left empty
      } else if (count[cur] > 3 && count[best] > count[cur]) {
        out = best; // crowded out by a bigger department
      }
      // Sometimes a cell simply changes its mind.
      if (hash(i * 31 + beatN * 977) < mutate) out = 1 + Math.floor(hash(i * 13 + beatN * 41) * 5);
      next[i] = out;
    }
  }
  const t = grid;
  grid = next;
  next = t;
};

/** A shuffle of the five ink slots, one per department. */
const shuffled = (seed: number) => {
  const r = rng(seed);
  const a = [0, 1, 2, 3, 4];
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const cell: Cell = {
  title: "Five departments, one editor, MEGA COOK",
  note: "A life-like grid of five departments, stepped on the beat, that tips over.",
  draw(ctx, f) {
    const { w, h, heat } = f;
    const unit = Math.min(w, h);
    if (!ready) { ready = true; reset(f.seed); }

    // Step once per beat; when quiet, only on even beats.
    const beatN = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    if (beatN !== lastBeat && (heat > 0.3 || beatN % 2 === 0)) {
      stepGrid(beatN, heat);
      sag = 1;
    }
    lastBeat = beatN;
    // Once per bar: new inks, a block handed to a department, new cracks.
    if (bar !== lastBar) {
      lastBar = bar;
      crack = 1;
      perm = shuffled(bar * 97 + f.seed);
      const r = rng(bar * 7919 + f.seed);
      seedBlock(1 + Math.floor(r() * 5), Math.floor(r() * COLS), Math.floor(r() * ROWS), 3 + Math.floor(r() * 6), 2 + Math.floor(r() * 5));
      cracks = [];
      for (let k = 0; k < 16; k++) cracks.push(r());
    }
    sag = Math.max(0, sag - f.dt * 4);
    crack = Math.max(0, crack - f.dt * 1.2);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // Window geometry, all from the box size.
    const m = unit * 0.05;
    const tb = Math.max(8, unit * 0.09); // title bar height
    const fh = unit >= 260 ? unit * 0.07 : 0; // legend strip height
    const left = m, top = m, right = w - m, bottom = h - m;

    // The window tips over, wobbling with the bass, more the hotter it is.
    ctx.translate(w / 2, h / 2);
    ctx.rotate(heat * (0.04 * Math.sin(f.t * 0.9) + 0.03 * f.wob) * (0.5 + sag));
    ctx.translate(-w / 2, -h / 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, unit * 0.008);
    ctx.strokeRect(left, top, right - left, bottom - top);

    // Title bar: black, going red on a kick, with three buttons.
    ctx.fillStyle = f.kick > 0.5 ? RED : INK;
    ctx.fillRect(left, top, right - left, tb);
    [BG, RED, BLUE].forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.fillRect(left + tb * (0.5 + k * 0.7), top + tb * 0.4, tb * 0.2, tb * 0.2);
    });
    // The term of the bar, if the bar is tall enough to read it.
    if (tb >= 12) {
      ctx.fillStyle = BG;
      ctx.font = `${Math.round(tb * 0.55)}px ${MONO}`;
      ctx.textBaseline = "middle";
      ctx.fillText(TERMS[bar % TERMS.length], left + tb * 2.8, top + tb / 2);
    }

    // The grid, inside the window.
    const pad = unit * 0.035;
    const gx = left + pad;
    const gy = top + tb + pad;
    const gw = right - left - pad * 2;
    const gh = bottom - gy - pad - fh;
    const cw = gw / COLS;
    const ch = gh / ROWS;
    const gap = Math.min(cw, ch) * 0.12;
    const slide = sag * heat * ch * 0.6; // sags more toward the right edge

    // One fill per department, each in its own ink.
    for (let d = 1; d <= 5; d++) {
      ctx.fillStyle = INKS[perm[d - 1]];
      ctx.beginPath();
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (grid[y * COLS + x] === d) {
            ctx.rect(gx + x * cw + gap, gy + y * ch + gap + slide * (x / COLS), cw - gap * 2, ch - gap * 2);
          }
        }
      }
      ctx.fill();
    }

    // Four cracks across the window, fading after each bar.
    if (crack > 0.01) {
      ctx.strokeStyle = alpha(RED, crack);
      ctx.lineWidth = Math.max(1, unit * 0.006);
      ctx.beginPath();
      for (let k = 0; k < 16; k += 4) {
        const x2 = cracks[k] + (cracks[k + 2] - 0.5) * 0.3;
        const y2 = cracks[k + 1] + (cracks[k + 3] - 0.5) * 0.3;
        ctx.moveTo(left + cracks[k] * (right - left), top + cracks[k + 1] * (bottom - top));
        ctx.lineTo(left + x2 * (right - left), top + y2 * (bottom - top));
      }
      ctx.stroke();
    }

    // Legend: the five departments, each in its own ink.
    ctx.font = `${Math.round(fh * 0.45)}px ${MONO}`;
    ctx.textBaseline = "middle";
    DEPTS.forEach((name, d) => {
      ctx.fillStyle = INKS[perm[d]];
      if (fh > 0) ctx.fillText(name, gx + d * (gw / DEPTS.length), bottom - pad / 2 - fh / 2);
    });
    ctx.restore();
  },
};

export default cell;
