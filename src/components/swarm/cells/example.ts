import { type Cell, TAU, alpha, hash, rng } from "../kit";

// The example every agent of the swarm was shown: not one of the hundred,
// and not in the show. One dot in the middle sends out workers; they go
// round it, and jump outward on the kick.

const INK = "#f2f2f2";
const HOT = "#ff2bd6";
const DARK = "#0a0a0a";

interface Worker {
  /** Where on its ring it is, and how fast it goes round. */
  angle: number;
  speed: number;
  /** How far out its ring is: a share of the box. */
  ring: number;
}

let workers: Worker[] = [];
let madeFor = "";

const cell: Cell = {
  title: "Example: one sends for many",
  note: "The orchestrator in the middle, and everyone it has spawned so far.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    // Made the first time, and again when the box changes.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed);
      workers = Array.from({ length: 60 }, () => ({
        angle: next() * TAU,
        speed: 0.3 + next() * 1.2,
        ring: 0.12 + next() * 0.36,
      }));
    }

    ctx.save();
    // Translucent, so yesterday's frame stays as a trail.
    ctx.fillStyle = alpha(DARK, 0.25);
    ctx.fillRect(0, 0, w, h);

    // More of them the hotter it gets.
    const out = Math.round(workers.length * (0.25 + 0.75 * f.heat));
    ctx.fillStyle = INK;
    for (let i = 0; i < out; i++) {
      const one = workers[i];
      one.angle += one.speed * f.dt * (1 + f.wob);
      const far = (one.ring + 0.06 * f.kick * hash(i)) * unit;
      const x = w / 2 + Math.cos(one.angle) * far * (w / unit);
      const y = h / 2 + Math.sin(one.angle) * far * (h / unit);
      const size = Math.max(1, unit * 0.012);
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }

    ctx.fillStyle = HOT;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, unit * (0.04 + 0.03 * f.kick), 0, TAU);
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
