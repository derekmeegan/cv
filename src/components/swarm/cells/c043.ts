import { type Cell, TAU, MONO, alpha, clamp, hash, rng } from "../kit";

// Rota by committee. A grid of new hires, each one working, on break, on ONE
// MORE TASK, or off shift. The grid steps once per beat, every fourth beat the
// BOARD MEETING sits and gives one row its break, and the heat puts extra
// SUB-AGENTS on shift at random.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b"; // ON BREAK
const BLUE = "#0038ff"; // ONE MORE TASK

// Cell states.
const EMPTY = 0; // off shift
const LIVE = 1; // working: LET HIM COOK
const BREAK = 2; // ON BREAK
const MORE = 3; // ONE MORE TASK

let cols = 0;
let rows = 0;
let grid = new Uint8Array(0); // current states
let nextGrid = new Uint8Array(0); // scratch buffer for the next beat
let age = new Uint8Array(0); // beats spent on break
let madeFor = "";
let lastStep = -1; // the last whole beat we stepped on
let prevKick = 0;
let meetingRow = -1; // the row the BOARD MEETING last gave its break

// Made the first time, and again when the box changes shape.
function build(w: number, h: number, seed: number) {
  const unit = Math.min(w, h);
  // About seven hires across a square box, never more than twelve wide.
  cols = clamp(Math.round(w / (unit / 7)), 4, 12);
  rows = clamp(Math.round(h / (w / cols)), 3, 14);
  const n = cols * rows;
  grid = new Uint8Array(n);
  nextGrid = new Uint8Array(n);
  age = new Uint8Array(n);
  const next = rng(seed);
  for (let i = 0; i < n; i++) if (next() < 0.35) grid[i] = LIVE;
  meetingRow = -1;
  lastStep = -1;
}

// How many live neighbours a cell has, with the grid wrapping round.
function liveNeighbours(i: number) {
  const c = i % cols;
  const r = (i - c) / cols;
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const rr = (r + dr + rows) % rows;
      const cc = (c + dc + cols) % cols;
      if (grid[rr * cols + cc] === LIVE) n++;
    }
  }
  return n;
}

// One generation: the rule of the rota.
function step(stepNo: number, heat: number, seed: number) {
  for (let i = 0; i < grid.length; i++) {
    const n = liveNeighbours(i);
    const s = grid[i];
    let out = s;
    if (s === LIVE) {
      // Too crowded takes a break, too quiet clocks off.
      out = n === 2 || n === 3 ? LIVE : n >= 4 ? BREAK : EMPTY;
    } else if (s === BREAK) {
      age[i]++;
      out = age[i] >= 3 ? MORE : BREAK;
    } else if (s === MORE) {
      // One more task, then home, unless three neighbours are still at it.
      out = n === 3 ? LIVE : EMPTY;
    } else if (n === 3) {
      out = LIVE; // clocks on
    }
    if (out === BREAK && s !== BREAK) age[i] = 0;
    nextGrid[i] = out;
  }
  const swap = grid;
  grid = nextGrid;
  nextGrid = swap;

  // The BOARD MEETING: every fourth beat it sits and gives one row its break.
  if (stepNo % 4 === 0) {
    meetingRow = Math.floor(hash(stepNo * 7 + seed) * rows);
    for (let c = 0; c < cols; c++) {
      const i = meetingRow * cols + c;
      if (grid[i] === LIVE) {
        grid[i] = BREAK;
        age[i] = 0;
      }
    }
  }

  // The heat puts SUB-AGENTS on shift at random, more the hotter it gets.
  const pick = rng(stepNo * 131 + seed);
  const extra = Math.round(heat * grid.length * 0.08);
  for (let k = 0; k < extra; k++) {
    const i = Math.floor(pick() * grid.length);
    if (grid[i] === EMPTY) grid[i] = LIVE;
  }
}

const cell: Cell = {
  title: "Rota by committee",
  note: "Hires work, break when the BOARD MEETING sits, take ONE MORE TASK, clock off.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      build(w, h, f.seed);
    }

    // Step on whole beats only, and catch up at most two beats a frame.
    const beatNo = Math.floor(f.beat);
    if (lastStep < 0) lastStep = beatNo;
    if (beatNo < lastStep) lastStep = beatNo;
    const todo = Math.min(2, beatNo - lastStep);
    for (let k = 0; k < todo; k++) step(lastStep + 1 + k, f.heat, f.seed);
    if (beatNo > lastStep) lastStep = beatNo;

    // On a kick drum hit at high heat, one hire picks up ONE MORE TASK.
    const kickEdge = f.kick > 0.8 && prevKick <= 0.8;
    prevKick = f.kick;
    if (kickEdge && f.heat > 0.6) {
      grid[Math.floor(hash(beatNo + f.seed * 3) * grid.length)] = MORE;
    }

    // Layout: a header strip when the box is big enough to read it.
    const m = unit * 0.06;
    const head = unit > 220 ? unit * 0.1 : 0;
    const x0 = m;
    const y0 = m + head;
    const bw = w - 2 * m;
    const bh = h - 2 * m - head;
    const cw = bw / cols;
    const ch = bh / rows;
    const gap = Math.min(cw, ch) * 0.14;
    const jiggle = f.kick * unit * 0.012; // the kick drum, felt in the grid

    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // The minutes: a red outline round the row whose break the board called.
    if (meetingRow >= 0 && meetingRow < rows) {
      ctx.strokeStyle = alpha(RED, 0.35 + 0.4 * f.heat);
      ctx.lineWidth = Math.max(1, unit * 0.008);
      ctx.strokeRect(x0 - gap, y0 + meetingRow * ch, bw + gap * 2, ch);
    }

    // Each hire: black when working, red when on break, blue on ONE MORE TASK.
    for (let i = 0; i < grid.length; i++) {
      const s = grid[i];
      if (s === EMPTY) continue;
      const c = i % cols;
      const r = (i - c) / cols;
      const x = x0 + c * cw + gap / 2;
      const y = y0 + r * ch + gap / 2;
      const sw = cw - gap;
      const sh = ch - gap;
      // Each kick drum hit jiggles the squares, each by its own amount.
      const j = jiggle * (hash(i + beatNo) - 0.5);
      if (s === LIVE) {
        ctx.fillStyle = INK;
        ctx.fillRect(x + j, y, sw, sh);
      } else if (s === BREAK) {
        ctx.fillStyle = RED;
        ctx.beginPath();
        ctx.ellipse(x + sw / 2 + j, y + sh / 2, sw * 0.5, sh * 0.22, 0, 0, TAU);
        ctx.fill();
      } else if (s === MORE) {
        // An outlined box with a slash through it: a task half done.
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = Math.max(1, Math.min(sw, sh) * 0.12);
        ctx.strokeRect(x + j, y, sw, sh);
        ctx.beginPath();
        ctx.moveTo(x + j, y + sh);
        ctx.lineTo(x + j + sw, y);
        ctx.stroke();
      }
    }

    // Words only when there is room: the swarm's own terms, as shapes of type.
    if (head > 0) {
      const size = head * 0.42;
      ctx.font = `${size}px ${MONO}`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.fillText("BOARD MEETING", x0, m + head / 2);
      ctx.fillStyle = BLUE;
      ctx.textAlign = "right";
      ctx.fillText("ONE MORE TASK", w - m, m + head / 2);
    }
    if (unit > 260) {
      // A footer count of SUB-AGENTS working right now.
      let live = 0;
      for (let i = 0; i < grid.length; i++) if (grid[i] === LIVE) live++;
      const size = unit * 0.035;
      ctx.font = `${size}px ${MONO}`;
      ctx.textBaseline = "bottom";
      ctx.textAlign = "left";
      ctx.fillStyle = RED;
      ctx.fillText("ON BREAK", x0, h - m * 0.4);
      ctx.textAlign = "right";
      ctx.fillStyle = INK;
      ctx.fillText(`SUB-AGENTS ${live}`, w - m, h - m * 0.4);
    }
    ctx.restore();
  },
};

export default cell;
