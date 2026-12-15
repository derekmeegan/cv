import { type Cell, MONO, alpha, clamp, hash, rng } from "../kit";

// Two departments on strike. Each holds a stack of unfinished work, and
// neither will touch a single bar until somebody hands over SCOPE.
// The stacks re-arrange on every bar of the music; the picket steps on beats.

const BG = "#0b0614";
const VIO = "#9b5cff";
const PNK = "#ff4fd8";
const WHT = "#f2f2f2";
const ROWS = 11;

// The swarm's own terms, one shown on the gutter banner per bar.
const TERMS = [
  "ON STRIKE",
  "ON BREAK",
  "COOKING",
  "SCOPE",
  "BOARD MEETING",
  "SWARMS OF AGENTS",
  "LET HIM COOK",
  "SWARM IT HARD",
  "MEGA COOK",
  "OVERCOOKED",
];

interface Slab {
  /** Which department (0 left, 1 right) and which row of its stack. */
  dept: number;
  row: number;
  /** Start and length, as shares of the department's width. */
  x: number;
  len: number;
  /** The one bar a department asks for: it is tagged SCOPE. */
  scope: boolean;
  /** Shelved work: dimmed, untouched, waiting. */
  shelved: boolean;
}

let slabs: Slab[] = [];
let madeFor = "";
let lastBar = -1;
let lastStep = -1;
let term = "ON STRIKE";

// Re-arranges both departments. Called once per bar of the music.
function arrange(bar: number, seed: number) {
  const next = rng(seed * 101 + bar * 17 + 3);
  slabs = [];
  for (let dept = 0; dept < 2; dept++) {
    for (let row = 0; row < ROWS; row++) {
      if (next() < 0.15) continue; // an empty row: nothing left to strike over
      const pieces = 1 + Math.floor(next() * 2);
      let x = next() * 0.2;
      for (let p = 0; p < pieces; p++) {
        const len = 0.15 + next() * 0.3;
        slabs.push({
          dept,
          row,
          x,
          len: Math.min(len, 0.95 - x),
          scope: false,
          shelved: next() < 0.3,
        });
        x += len + 0.05;
        if (x > 0.9) break;
      }
    }
  }
  // One slab in each department is the one they want SCOPE on.
  for (let dept = 0; dept < 2; dept++) {
    const mine = slabs.filter((s) => s.dept === dept);
    if (mine.length) mine[Math.floor(next() * mine.length)].scope = true;
  }
  term = TERMS[Math.floor(hash(seed * 7 + bar) * TERMS.length)];
}

const cell: Cell = {
  title: "Two departments, on strike",
  note: "Two stacks of unfinished work, held back until somebody hands over SCOPE.",
  draw(ctx, f) {
    const { w, h } = f;
    const u = Math.min(w, h);

    // Made again when the box changes size, or when the bar changes.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      lastBar = -1;
      lastStep = -1;
    }
    const bar = Math.floor(f.beat / 4);
    if (bar !== lastBar) {
      lastBar = bar;
      arrange(bar, f.seed);
    }
    const step = Math.floor(f.beat);
    const flash = step !== lastStep; // true for one frame on each beat
    lastStep = step;
    const fr = f.beat - step; // 0 on the beat, climbing to 1 before the next
    // The one slab the picket walks out on this beat.
    const picket = slabs.length ? (step * 5 + bar) % slabs.length : -1;

    ctx.save();

    // Trails: a translucent wash over last frame, so nothing sits still.
    ctx.fillStyle = alpha(BG, 0.55);
    ctx.fillRect(0, 0, w, h);

    // Layout: two departments with a picket line between them.
    const top = h * 0.14;
    const bottom = h * 0.9;
    const rh = (bottom - top) / ROWS;
    const bh = rh * 0.62;
    const deptW = w * 0.42;
    const left = [w * 0.04, w * 0.54];
    // How far the colour split goes: wider on the kick and the bass.
    const split = u * 0.008 * (0.5 + f.heat * 2.5) * (1 + f.wob * 0.5) + f.kick * u * 0.015 * f.heat;

    ctx.fillStyle = alpha(VIO, 0.35);
    ctx.fillRect(w * 0.5 - 1, top, 2, bottom - top);

    slabs.forEach((s, i) => {
      const x0 = left[s.dept] + s.x * deptW;
      const y = top + s.row * rh;
      const ww = s.len * deptW;
      // The picket slab lurches out on each beat, then snaps home.
      const lurch = i === picket ? (1 - fr) * (1 - fr) * u * 0.06 * (s.dept ? 1 : -1) : 0;
      // Hot enough, and the rows stop lining up.
      const jitter = f.heat > 0.6 ? (hash(i * 3 + step) - 0.5) * u * 0.02 * f.heat : 0;
      const x = x0 + lurch + jitter;
      const dim = s.shelved && !s.scope;
      // Colour split: magenta to the left, violet to the right.
      ctx.fillStyle = alpha(PNK, dim ? 0.18 : 0.75);
      ctx.fillRect(x - split, y, ww, bh);
      ctx.fillStyle = alpha(VIO, dim ? 0.18 : 0.75);
      ctx.fillRect(x + split, y, ww, bh);
      // The bright core: the SCOPE slab, or the one walking out.
      if (s.scope || i === picket) {
        ctx.fillStyle = s.scope ? WHT : alpha(WHT, 0.8);
        ctx.fillRect(x, y, ww, bh);
      }
      // SCOPE is written on the slab, if it fits.
      if (s.scope && ww > bh * 3.2) {
        ctx.fillStyle = BG;
        ctx.font = `${Math.max(6, bh * 0.7)}px ${MONO}`;
        ctx.textBaseline = "middle";
        ctx.fillText("SCOPE", x + ww * 0.08, y + bh / 2);
      }
    });

    // Tearing: bands of the picture knocked sideways, more as heat rises.
    // Quiet at 0 (no tears), unhinged at 1 (three bands a frame).
    const tears = Math.round(clamp(f.heat) * 3);
    const k = ctx.canvas.width / w; // backing pixels per CSS pixel
    for (let i = 0; i < tears; i++) {
      const sy = hash(step * 31 + i * 7 + f.seed) * h * 0.9;
      const sh = Math.max(2, h * (0.02 + hash(step + i) * 0.07));
      const dx = (hash(step * 13 + i) - 0.5) * w * 0.18 * f.heat + f.wob * u * 0.01;
      ctx.drawImage(ctx.canvas, 0, sy * k, ctx.canvas.width, sh * k, dx, sy, w, sh);
    }

    // Scanlines, spaced so there are never more than about 120 of them.
    ctx.fillStyle = alpha(BG, 0.35);
    const gap = Math.max(3, h / 120);
    for (let y = 0; y < h; y += gap) ctx.fillRect(0, y, w, Math.max(1, gap * 0.4));

    // The term for this bar, rotated up the picket line. Pink on each beat.
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = flash ? PNK : WHT;
    ctx.font = `bold ${Math.max(8, u * 0.05)}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(term, 0, 0);
    ctx.restore();

    ctx.restore();
  },
};

export default cell;
