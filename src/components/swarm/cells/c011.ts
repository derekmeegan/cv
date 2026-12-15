import { type Cell, MONO, TAU, clamp, hash, rng } from "../kit";

// Cell 011: a blocky island city built by a hundred hands at once.
// One Truchet rule (two quarter-arcs per tile) draws the streets. The beat
// flips them one by one, and each bar rebuilds the whole island in new chunks.

const GROUND = "#0d0d0d";
const YELLOW = "#ffd400";
const RED = "#ff3b30";
const WHITE = "#ffffff";

// Terms from the swarm's own list, shown as the bar's caption.
const TERMS = [
  "SWARM", "SWARM IT HARD", "MASS SWARMING", "MEGA SWARM", "SWARM HARDER",
  "AGENT SWARM", "SUB-AGENTS", "MEGA COOK", "OVERCOOKED", "LET HIM COOK",
  "OUT THE WAZOO", "ON BREAK", "COOKING", "BOARD MEETING", "TOKENS",
];

// Dice pips on a 3x3 grid, one list per face (1 to 6).
const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

// Tile kinds: 0 street, 1 street with a gold dot, 2 block (a building),
// 3 broken street (one arc only: it does not meet), 4 volcano.
interface Island {
  cols: number;
  rows: number;
  step: number; // last beat that flipped streets
  orient: Uint8Array; // 0 or 1: which way the arcs face
  kind: Uint8Array;
  casino: number; // which tile is the casino
  caption: string;
}

let isl: Island | null = null;
let madeFor = "";

// Lay the whole island out again: a new chunk for every bar.
function build(cols: number, rows: number, bar: number, seed: number, step: number): Island {
  const next = rng(seed * 97 + bar * 131 + 7);
  const n = cols * rows;
  const orient = new Uint8Array(n);
  const kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    orient[i] = next() < 0.5 ? 0 : 1;
    const r = next();
    kind[i] = r < 0.4 ? 0 : r < 0.6 ? 1 : r < 0.88 ? 2 : 3;
  }
  // The volcano: a plus of five tiles at the middle, when there is room.
  if (cols >= 5 && rows >= 5) {
    const cc = Math.floor(cols / 2);
    const rr = Math.floor(rows / 2);
    for (let r = rr - 1; r <= rr + 1; r++)
      for (let c = cc - 1; c <= cc + 1; c++)
        if (Math.abs(c - cc) + Math.abs(r - rr) <= 1) kind[r * cols + c] = 4;
  }
  return {
    cols,
    rows,
    step,
    orient,
    kind,
    casino: Math.floor(hash(seed + bar * 17) * n),
    caption: TERMS[(bar * 7 + seed) % TERMS.length],
  };
}

// The quarter-arcs of a Truchet tile, joining the midpoints of its edges.
// Orientation 0 curves through the top-left and bottom-right corners, 1 through the others.
function arcs(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, o: number, both: boolean) {
  const r = s / 2;
  ctx.beginPath();
  if (o === 0) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU / 4);
    if (both) {
      ctx.moveTo(x + r, y + s);
      ctx.arc(x + s, y + s, r, TAU / 2, (TAU * 3) / 4);
    }
  } else {
    ctx.moveTo(x + s, y + r);
    ctx.arc(x + s, y, r, TAU / 4, TAU / 2);
    if (both) {
      ctx.moveTo(x, y + r);
      ctx.arc(x, y + s, r, -TAU / 4, 0);
    }
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Island city, rebuilt in chunks",
  note: "Truchet streets that never quite meet: a casino, a volcano, and a bar-by-bar rebuild.",
  draw(ctx, f) {
    const { w, h, heat, kick, beat, seed } = f;
    const unit = Math.min(w, h);
    // About eight tiles along the short side: 128 at most, so the draw stays cheap.
    const cols = Math.max(2, Math.round(w / (unit / 8)));
    const rows = Math.max(2, Math.round(h / (unit / 8)));
    const s = Math.min(w / cols, h / rows);
    const ox = (w - cols * s) / 2;
    const oy = (h - rows * s) / 2;
    const bar = Math.floor(beat / 4);
    const beatStep = Math.floor(beat);

    // Made again for each new bar, or when the box changes shape.
    const key = `${cols}x${rows}x${bar}x${seed}`;
    if (key !== madeFor || !isl) {
      madeFor = key;
      isl = build(cols, rows, bar, seed, beatStep);
    }
    const I = isl;

    // Every beat not yet seen flips some streets (at most the last four).
    const n = cols * rows;
    for (let st = Math.max(I.step + 1, beatStep - 3); st <= beatStep; st++) {
      for (let i = 0; i < n; i++) {
        if (hash(i * 7 + st * 13 + seed) < 0.1 + 0.45 * heat) I.orient[i] ^= 1;
      }
    }
    I.step = Math.max(I.step, beatStep);

    ctx.save();
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "butt";

    // Streets get brighter and thicker the hotter the show.
    const sw = s * (0.12 + 0.06 * heat);
    const ink = `rgba(255,255,255,${clamp(0.35 + 0.65 * heat)})`;
    const lift = s * (0.04 + 0.1 * kick); // blocks jump on the kick

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = ox + c * s;
        const y = oy + r * s;
        const k = I.kind[i];
        const o = I.orient[i];

        // Volcano: red stepped block, a yellow crater that puffs on the kick, a white drip.
        if (k === 4) {
          ctx.fillStyle = RED;
          ctx.fillRect(x, y, s, s);
          const inset = s * (0.25 - 0.2 * kick);
          ctx.fillStyle = YELLOW;
          ctx.fillRect(x + inset, y + inset, s - 2 * inset, s - 2 * inset);
          const dy = (beat * 2) % 1;
          ctx.fillStyle = WHITE;
          ctx.fillRect(x + s * 0.44, y + s * (1 - dy) - s * 0.06, s * 0.12, s * 0.12);
          continue;
        }

        // Casino: a yellow block with dice pips that roll on every beat.
        if (i === I.casino) {
          ctx.fillStyle = YELLOW;
          ctx.fillRect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8);
          ctx.fillStyle = GROUND;
          for (const p of PIPS[beatStep % 6]) {
            const px = x + s * (0.28 + 0.22 * (p % 3));
            const py = y + s * (0.28 + 0.22 * Math.floor(p / 3));
            ctx.fillRect(px, py, s * 0.1, s * 0.1);
          }
          continue;
        }

        // Building: a red shadow jumps out on the kick, a yellow block sits on top.
        if (k === 2) {
          ctx.fillStyle = RED;
          ctx.fillRect(x + s * 0.22 + lift, y + s * 0.22 + lift, s * 0.56, s * 0.56);
          ctx.fillStyle = YELLOW;
          ctx.fillRect(x + s * 0.22, y + s * 0.22, s * 0.56, s * 0.56);
          continue;
        }

        // Streets: the one tile rule. Kind 3 is broken, one arc only, and red.
        ctx.strokeStyle = k === 3 ? RED : ink;
        ctx.lineWidth = sw;
        arcs(ctx, x, y, s, o, k !== 3);
        if (k === 1) {
          // A gold dot where two streets would meet.
          ctx.fillStyle = YELLOW;
          ctx.beginPath();
          ctx.arc(x + s / 2, y + s / 2, s * 0.1, 0, TAU);
          ctx.fill();
        }
      }
    }

    // A sixteen-step sequencer strip along the top, one lit square per sixteenth.
    if (unit >= 160) {
      const lit = Math.floor(beat * 4) % 16;
      const pip = unit * 0.035;
      const x0 = (w - 16 * pip * 1.5) / 2;
      for (let q = 0; q < 16; q++) {
        ctx.fillStyle = q === lit ? YELLOW : "rgba(255,255,255,0.18)";
        ctx.fillRect(x0 + q * pip * 1.5, unit * 0.03, pip, pip);
      }
    }

    // The bar's caption: a term from the swarm's list, on a yellow strip.
    if (unit >= 220) {
      const size = unit * 0.05;
      ctx.font = `bold ${size}px ${MONO}`;
      ctx.textBaseline = "top";
      const tx = unit * 0.04;
      const ty = h - unit * 0.03 - size * 1.4;
      const tw = ctx.measureText(I.caption).width;
      ctx.fillStyle = YELLOW;
      ctx.fillRect(tx - unit * 0.01, ty, tw + unit * 0.02, size * 1.4);
      ctx.fillStyle = GROUND;
      ctx.fillText(I.caption, tx, ty + size * 0.2);
    }

    ctx.restore();
  },
};

export default cell;
