import { type Cell, type Frame, SANS, alpha, clamp, hash, smooth } from "../kit";

// MEGA COOK: a hundred cooks, one pot. Truchet tiles, one rule: each tile
// holds two quarter arcs, turned one way or the other. The grid re-rolls on
// every beat like a sequencer step, and each four-beat bar switches how the
// rolls are made (random, weave, maze). Past the heat it goes OVERCOOKED.

const BG = "#0d0d0d";
const YEL = "#ffd400";
const RED = "#ff3b30";
const WHT = "#ffffff";

// The grid, made the first time draw runs in a box and again when it changes.
let madeFor = "";
let cols = 1;
let rows = 1;
let tile = 1;
// Orientation of each tile now, and before the last beat's re-roll.
let bits: Uint8Array = new Uint8Array(0);
let prevBits: Uint8Array = new Uint8Array(0);
let lastStep = -1;

const WORDS = [
  "MEGA COOK",
  "OVERCOOKED",
  "LET HIM COOK",
  "SWARM IT HARD",
  "MASS SWARMING",
  "COOKING",
];

// Which way a tile turns (0 or 1) on a given step, in a given bar's mode.
function orient(c: number, r: number, step: number, bar: number, f: Frame) {
  const mode = bar % 3;
  // Mode 0: a coin per tile, re-rolled each beat.
  if (mode === 0) {
    return hash(c * 7919 + r * 104729 + step * 1299709 + f.seed * 15485863) < 0.5 ? 0 : 1;
  }
  // Mode 1: weave, diagonal stripes that march along with the beat.
  if (mode === 1) return (c + r + step) & 1;
  // Mode 2: maze, sparse runs that the heat thickens.
  return (c * 3 + r + step) % 5 < 2 + Math.round(f.heat * 2) ? 0 : 1;
}

// The one rule: two quarter arcs, each centred on a corner of the tile.
// `swell` breathes them outward on the kick.
function arcs(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, b: number, swell: number) {
  const R = (s / 2) * swell;
  const PI = Math.PI;
  ctx.beginPath();
  if (b === 0) {
    // Arc around the top-left corner, then one around the bottom-right.
    ctx.moveTo(x + R, y);
    ctx.arc(x, y, R, 0, PI / 2);
    ctx.moveTo(x + s - R, y + s);
    ctx.arc(x + s, y + s, R, PI, (PI * 3) / 2);
  } else {
    // Arc around the top-right corner, then one around the bottom-left.
    ctx.moveTo(x + s - R, y);
    ctx.arc(x + s, y, R, PI / 2, PI);
    ctx.moveTo(x + R, y + s);
    ctx.arc(x, y + s, R, -PI / 2, 0);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Mega Cook: a hundred cooks, one pot",
  note: "Truchet tiles that flip like a sequencer each beat: a hundred cooks, one pot, then OVERCOOKED.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);

    // Make the grid for this box size: about seven tiles across the short side.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      tile = unit / 7;
      cols = Math.ceil(w / tile);
      rows = Math.ceil(h / tile);
      bits = new Uint8Array(cols * rows);
      prevBits = new Uint8Array(cols * rows);
      lastStep = -1;
    }

    // One sequencer step per beat; four beats to a bar.
    const step = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    const frac = f.beat - step;
    if (step !== lastStep) {
      lastStep = step;
      prevBits.set(bits);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bits[r * cols + c] = orient(c, r, step, bar, f);
        }
      }
    }

    // How overcooked it is: 0 is a quiet pot, 1 is the whole kitchen on fire.
    const sharp = clamp(f.heat);
    const lw = tile * (0.05 + 0.08 * sharp) * (1 + 0.15 * f.wob);
    const swell = 1 + 0.07 * f.kick;
    // The card flip runs over the first third of each beat.
    const k = clamp(frac / 0.3);

    ctx.save();
    // Opaque background: nobody clears the canvas for us.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = c * tile;
        const y = r * tile;

        // Some tiles catch fire: a red wash, more of them as the heat climbs.
        if (hash(i * 31 + step * 7 + f.seed) < sharp * 0.6) {
          ctx.fillStyle = alpha(RED, 0.2 + 0.25 * sharp);
          ctx.fillRect(x, y, tile, tile);
        }

        // Ink rotates through the three colours, diagonally.
        const ink = [YEL, RED, WHT][(c * 2 + r + step) % 3];
        ctx.strokeStyle = alpha(ink, 0.55 + 0.45 * sharp);
        ctx.lineWidth = lw;

        if (prevBits[i] !== bits[i] && k < 1) {
          // Flipping: squash the tile to a line at the middle of the turn,
          // then open it onto its new side.
          const side = k < 0.5 ? prevBits[i] : bits[i];
          const sx = Math.max(0.04, Math.abs(Math.cos(Math.PI * k)));
          const cx = x + tile / 2;
          const cy = y + tile / 2;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(sx, 1);
          ctx.translate(-cx, -cy);
          arcs(ctx, x, y, tile, side, swell);
          ctx.restore();
        } else {
          arcs(ctx, x, y, tile, bits[i], swell);
        }

        // Faint grid lines, so the tiles read as a grid at thumbnail size.
        ctx.strokeStyle = alpha(WHT, 0.08);
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, tile, tile);
      }
    }

    // OVERCOOKED stamp: a yellow band across the middle, once it is hot enough.
    if (sharp > 0.35) {
      const word = WORDS[Math.floor(f.beat / 8) % WORDS.length];
      const size = unit * (0.1 + 0.02 * f.kick);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.09 + 0.02 * Math.sin(f.t * 3));
      ctx.fillStyle = alpha(YEL, 0.92);
      ctx.fillRect(-w, -size * 0.6, w * 2, size * 1.2);
      ctx.fillStyle = BG;
      ctx.font = `bold ${size}px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      // Shrink the word to fit the box if it runs wide.
      const fit = Math.min(1, (w * 0.9) / Math.max(1, ctx.measureText(word).width));
      ctx.scale(fit, fit);
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  },
};

export default cell;
