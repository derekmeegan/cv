import { type Cell, MONO, TAU, alpha, hash } from "../kit";

// MEGA COOK in a Truchet grid. One tile rule (two quarter-arcs, turned either
// way round) is re-rolled by a sequencer: each bar gets a new base pattern,
// and each beat flips a growing slice of the tiles. The last beat's board
// stays behind as a red ghost, like an unsaved copy of the same file. Every
// tile is joined to the next by one MULTI-PC chain.

const BG = "#0d0d0d";
const YELLOW = "#ffd400";
const RED = "#ff3b30";
const WHITE = "#ffffff";

// Terms from the brief, shown as a banner once per bar.
const TERMS = [
  "MEGA COOK",
  "SWARMS",
  "USE GIT",
  "MULTI-PC",
  "SWARM IT HARD",
  "MASS SWARMING",
  "AGENT SWARM",
  "OVERCOOKED",
  "LET HIM COOK",
  "SUB-AGENTS",
];

let cols = 0; // tiles across and down
let rows = 0;
let ts = 1; // size of one tile
let ox = 0; // where the grid starts (it is centred)
let oy = 0;
let orient = new Uint8Array(0); // this beat's tile rule, 0 or 1
let prev = new Uint8Array(0); // last beat's rule: the ghost copy
let flipped = new Uint8Array(0); // tiles the sequencer flipped this beat
let madeFor = "";
let lastBeat = -1;
let fresh = false;

// Draws one tile: two quarter circles, joined on the tile's edges.
function tile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, o: number) {
  const r = s / 2;
  ctx.beginPath();
  if (o === 0) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI / 2);
    ctx.moveTo(x + s - r, y + s);
    ctx.arc(x + s, y + s, r, Math.PI, Math.PI * 1.5);
  } else {
    ctx.moveTo(x + s, y + r);
    ctx.arc(x + s, y, r, Math.PI / 2, Math.PI);
    ctx.moveTo(x, y + s - r);
    ctx.arc(x, y + s, r, Math.PI * 1.5, TAU);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "MEGA COOK, MULTI-PC, USE GIT",
  note: "Truchet tiles re-rolled each bar by a sequencer, USE GIT ghosts, and a MULTI-PC chain.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    // More tiles, and more flipping, the hotter it gets.
    const N = 5 + Math.round(f.heat * 2);
    const key = `${Math.round(w)}x${Math.round(h)}x${N}`;
    if (key !== madeFor) {
      madeFor = key;
      ts = unit / N;
      cols = Math.ceil(w / ts);
      rows = Math.ceil(h / ts);
      ox = (w - cols * ts) / 2;
      oy = (h - rows * ts) / 2;
      const n = cols * rows;
      orient = new Uint8Array(n);
      prev = new Uint8Array(n);
      flipped = new Uint8Array(n);
      lastBeat = -1;
      fresh = true;
    }

    // The sequencer: a bar is four beats, and a beat is one step.
    const beat = Math.max(0, f.beat);
    const beatNo = Math.floor(beat);
    const bar = Math.floor(beat / 4);
    const step = beatNo % 4;

    if (beatNo !== lastBeat) {
      lastBeat = beatNo;
      if (!fresh) prev.set(orient); // keep last beat as the ghost
      for (let i = 0; i < orient.length; i++) {
        // A bar re-rolls the base rule; the beat decides which tiles flip.
        const base = hash(bar * 1009 + i * 7 + f.seed * 13) < 0.5 ? 1 : 0;
        const level = hash(bar * 733 + i * 19 + f.seed * 3 + 5);
        const flip = level < (0.2 + 0.25 * step) * (0.4 + 0.6 * f.heat) ? 1 : 0;
        flipped[i] = flip;
        orient[i] = base ^ flip;
      }
      if (fresh) {
        prev.set(orient);
        fresh = false;
      }
    }

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "butt";
    ctx.lineWidth = ts * (0.1 + 0.03 * f.kick + 0.02 * f.wob);

    // Ghosts first: the previous beat's tile where it no longer matches.
    const drift = ts * (0.08 + 0.12 * f.heat);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (prev[i] === orient[i]) continue;
        ctx.strokeStyle = alpha(RED, 0.25 + 0.35 * f.kick);
        tile(ctx, ox + c * ts + drift, oy + r * ts + drift, ts, prev[i]);
      }
    }

    // The board: white where the sequencer flipped, otherwise yellow and red in a checker.
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        ctx.strokeStyle = flipped[i] ? WHITE : (r + c) & 1 ? YELLOW : RED;
        tile(ctx, ox + c * ts, oy + r * ts, ts, orient[i]);
      }
    }

    // MULTI-PC: one chain through every tile centre, snaking row by row.
    ctx.strokeStyle = alpha(WHITE, 0.22);
    ctx.lineWidth = Math.max(1, ts * 0.02);
    ctx.beginPath();
    const node = ts * 0.06 * (1 + f.kick);
    const pts: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const c = r % 2 ? cols - 1 - k : k;
        pts.push(ox + c * ts + ts / 2, oy + r * ts + ts / 2);
      }
    }
    if (pts.length >= 2) ctx.moveTo(pts[0], pts[1]);
    for (let p = 2; p < pts.length; p += 2) ctx.lineTo(pts[p], pts[p + 1]);
    ctx.stroke();

    // One node per machine on the chain, the same as the tiles' centres.
    ctx.fillStyle = alpha(WHITE, 0.7);
    ctx.beginPath();
    for (let p = 0; p < pts.length; p += 2) {
      ctx.moveTo(pts[p] + node, pts[p + 1]);
      ctx.arc(pts[p], pts[p + 1], node, 0, TAU);
    }
    ctx.fill();

    // The term banner: on every bar's first two beats, and on even bars.
    if (bar % 2 === 0 || step < 2) {
      const term = TERMS[(bar + f.seed) % TERMS.length];
      const bh = unit * 0.16;
      ctx.fillStyle = alpha(BG, 0.92);
      ctx.fillRect(0, h / 2 - bh / 2, w, bh);
      ctx.fillStyle = YELLOW;
      ctx.fillRect(0, h / 2 - bh / 2, w, Math.max(1, unit * 0.01));
      ctx.fillRect(0, h / 2 + bh / 2 - Math.max(1, unit * 0.01), w, Math.max(1, unit * 0.01));

      let fs = unit * 0.09;
      ctx.font = `800 ${fs}px ${MONO}`;
      const wide = ctx.measureText(term).width;
      if (wide > w * 0.92) {
        fs *= (w * 0.92) / wide; // shrink to fit the box
        ctx.font = `800 ${fs}px ${MONO}`;
      }
      ctx.fillStyle = f.kick > 0.5 ? RED : WHITE;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(term, w / 2, h / 2);
    }

    // The sequencer's four steps, lit up as they play.
    const sq = unit * 0.03;
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = s === step ? YELLOW : alpha(WHITE, 0.18);
      ctx.fillRect(w * 0.04 + s * sq * 1.6, h * 0.94 - sq, sq, sq);
    }
    ctx.restore();
  },
};

export default cell;
