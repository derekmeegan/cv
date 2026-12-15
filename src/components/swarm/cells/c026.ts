import { type Cell, SANS, TAU, alpha, clamp, hash, noise, rng, smooth } from "../kit";

// SWARM, said once, then said again by everyone it said it to.
// A flow field carries thousands of tiny trailing agents; the field is bent
// by the bass. Over it, the word SWARM is a grid that keeps subdividing as
// the heat rises, each copy nudged along the field, until it is only texture.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";
const INKS = [PINK, CYAN, YELLOW];
const TERMS = ["SWARM", "SWARMS", "SWARM IT", "MEGA SWARM", "OUT THE WAZOO", "MASS SWARMING"];
const MAX = 900; // most agents in the pool

// One agent: where it is, and where it was a moment ago.
let px = new Float32Array(MAX);
let py = new Float32Array(MAX);
let qx = new Float32Array(MAX);
let qy = new Float32Array(MAX);
let madeFor = "";

const cell: Cell = {
  title: "SWARM, multiplied",
  note: "The command repeats itself over a bass-bent flow field until the word is just grain.",
  draw(ctx, f) {
    const { w, h, t, heat, kick, wob, beat } = f;
    const unit = Math.min(w, h);

    // Scatter the pool the first time, and again when the box changes.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed + 7);
      for (let i = 0; i < MAX; i++) {
        px[i] = qx[i] = next() * w;
        py[i] = qy[i] = next() * h;
      }
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.save();
    const bar = Math.floor(beat / 4); // a new bar bends the field a new way
    const bend = hash(bar + f.seed * 31);
    // Longer trails when quiet, shorter and denser when hot.
    ctx.fillStyle = alpha(BG, 0.1 + 0.16 * heat);
    ctx.fillRect(0, 0, w, h);

    // The field: noise angle, plus a bass-driven twist around the middle.
    const zoom = (1.6 + 2.4 * heat + bend) / unit;
    const twist = wob * (1 + 3 * heat);
    const angleAt = (x: number, y: number) => {
      const n = noise(x * zoom, y * zoom, t * 0.12 + bend * 9);
      const dx = x - w / 2;
      const dy = y - h / 2;
      const swirl = Math.atan2(dy, dx) + Math.PI / 2;
      return n * TAU * (1.2 + heat) + swirl * twist * 0.35 + kick * heat * 0.8;
    };

    // Agents, a few at rest, a crowd at the drop. One path per ink.
    const count = Math.round(30 + heat * heat * (MAX - 30));
    const speed = unit * (0.05 + 0.4 * heat + 0.15 * kick) * f.dt * 6;
    ctx.lineWidth = Math.max(1, unit * (0.003 + 0.002 * (1 - heat)));
    ctx.lineCap = "round";
    for (let c = 0; c < 3; c++) {
      ctx.strokeStyle = alpha(INKS[c], 0.35 + 0.5 * (1 - heat * 0.4));
      ctx.beginPath();
      for (let i = c; i < count; i += 3) {
        qx[i] = px[i];
        qy[i] = py[i];
        const a = angleAt(px[i], py[i]);
        px[i] += Math.cos(a) * speed * (0.6 + hash(i) * 0.8);
        py[i] += Math.sin(a) * speed * (0.6 + hash(i) * 0.8);
        // Off the edge: come back in somewhere else, without a streak.
        if (px[i] < 0 || px[i] > w || py[i] < 0 || py[i] > h) {
          const r = hash(i * 13 + Math.floor(t * 3));
          px[i] = qx[i] = r * w;
          py[i] = qy[i] = hash(i * 29 + Math.floor(t * 5)) * h;
          continue;
        }
        ctx.moveTo(qx[i], qy[i]);
        ctx.lineTo(px[i], py[i]);
      }
      ctx.stroke();
    }

    // The word, multiplying: 1 copy, then 2x2, 3x3 ... up to 9x9.
    const cols = 1 + Math.floor(smooth(0.05, 1, heat) * 8.99);
    const rows = Math.max(1, Math.round(cols * (h / w)));
    const cw = w / cols;
    const ch = h / rows;
    const size = Math.min(cw / 3.2, ch * 0.8);
    ctx.font = `800 ${size.toFixed(1)}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fade = 1 - smooth(0.55, 1, heat) * 0.65; // by the drop it is grain
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        const cx = (q + 0.5) * cw;
        const cy = (r + 0.5) * ch;
        const a = angleAt(cx, cy);
        const push = size * (0.15 + 1.1 * heat) * wob; // the bass shoves them
        const id = r * 29 + q;
        // Only the first copy always says SWARM; the rest improvise.
        const term = cols === 1 || hash(id + bar) < 0.55 ? TERMS[0] : TERMS[Math.floor(hash(id * 3 + bar) * TERMS.length)];
        ctx.save();
        ctx.translate(cx + Math.cos(a) * push, cy + Math.sin(a) * push);
        ctx.rotate((a - Math.PI) * 0.12 * heat * (1 + kick));
        const long = term.length > 6 ? 6 / term.length : 1; // fit long terms
        ctx.scale(long, 1);
        ctx.fillStyle = alpha(INKS[(id + bar) % 3], (0.25 + 0.55 * kick * (hash(id) < 0.5 ? 1 : 0.4) + 0.2) * fade);
        ctx.fillText(term, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  },
};

export default cell;
