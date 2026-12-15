import { type Cell, MONO, TAU, alpha, clamp, hash, noise, smooth } from "../kit";

// A scope screen. The boss asks CARS for a status, again and again: his voice
// is the busy line along the bottom. The Lissajous knot in the middle is the
// work, and it was three quarters drawn all along (the bright part is 75% of
// the loop). Then he reads the scope, and the voice settles to one plain
// sine: oh.

const BG = "#020b05";
const HOT = "#00ff66";
const DIM = "#0a7a3a";
const PALE = "#d5ffe3";

// Pairs of whole-number ratios; a new pair every sixteen beats.
const RATIOS = [
  [3, 2], [5, 4], [3, 4], [5, 6], [7, 4], [2, 5], [7, 6], [4, 3],
];

// Trace a closed Lissajous knot from s0 to s1 as one path.
function knot(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, rx: number, ry: number,
  a: number, b: number, ph: number,
  s0: number, s1: number, steps: number,
) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const s = s0 + ((s1 - s0) * i) / steps;
    const x = cx + Math.sin(a * s + ph) * rx;
    const y = cy + Math.sin(b * s) * ry;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Three quarters all along",
  note: "Asking CARS for a status, again and again. The scope showed 75% the whole time. One plain sine: oh.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat, t } = f;
    const unit = Math.min(w, h);
    const bar = beat / 16;
    const u = bar - Math.floor(bar); // where we are in the ask/answer story
    const n = Math.floor(bar) + f.seed;
    // 1 while he keeps asking, 0 once he has read the scope.
    const asking = (1 - smooth(0.58, 0.66, u)) + smooth(0.96, 1, u);
    const settled = 1 - clamp(asking);

    ctx.save();
    // Phosphor: the last frame fades slowly, slower when it is quiet.
    ctx.fillStyle = alpha(BG, 0.3 - 0.12 * heat);
    ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Graticule: faint scope grid, brighter with heat.
    ctx.strokeStyle = alpha(DIM, 0.08 + 0.2 * heat);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      ctx.moveTo((w * i) / 8, 0); ctx.lineTo((w * i) / 8, h);
      ctx.moveTo(0, (h * i) / 8); ctx.lineTo(w, (h * i) / 8);
    }
    ctx.stroke();

    // The knot: the work. More layers, bigger and busier as heat rises.
    const layers = 1 + Math.floor(heat * 4.99);
    const cy = h * 0.42;
    const size = (0.1 + 0.34 * Math.sqrt(heat) + 0.05 * kick) * unit;
    for (let L = 0; L < layers; L++) {
      const [ra, rb] = RATIOS[(n + L * 3) % RATIOS.length];
      const spread = 1 - L * 0.16;
      const ph = t * (0.35 + 0.2 * L) * (1 + wob * heat) + L * 0.9;
      const rx = size * spread * (w / unit > 1 ? 1.3 : 1);
      const ry = size * spread;
      const front = L === 0;
      // The whole loop, faint: what the job was always going to be.
      ctx.strokeStyle = alpha(DIM, front ? 0.55 : 0.25);
      ctx.lineWidth = Math.max(1, unit * 0.006);
      knot(ctx, w / 2, cy, rx, ry, ra, rb, ph, 0, TAU, 160);
      // Three quarters of it, bright: done already. The gap travels round.
      const s0 = t * (0.6 + 0.3 * L) + L;
      ctx.strokeStyle = alpha(front ? PALE : HOT, front ? 0.95 : 0.6);
      ctx.lineWidth = Math.max(1.5, unit * (front ? 0.014 : 0.008) * (1 + kick * 0.6));
      knot(ctx, w / 2, cy, rx, ry, ra, rb, ph, s0, s0 + TAU * 0.75, 150);
    }

    // The voice: a line along the bottom. Asking over and over is busy
    // noise; the answer is one plain sine.
    const vy = h * 0.82;
    const amp = (0.012 + 0.2 * heat) * unit;
    const vsteps = 120;
    ctx.strokeStyle = alpha(HOT, 0.4 + 0.6 * heat);
    ctx.lineWidth = Math.max(1.5, unit * 0.01);
    ctx.beginPath();
    for (let i = 0; i <= vsteps; i++) {
      const x = (w * i) / vsteps;
      const k = i / vsteps;
      const busy = (noise(i * 0.9, t * 14) - 0.5) * 2 * (0.5 + 0.5 * Math.sin(k * 9 + t * 5));
      const plain = Math.sin(k * TAU * 2 - t * 2) * 0.35;
      const env = Math.sin(k * Math.PI); // quiet at the edges
      const v = (busy * clamp(asking) * (1 + kick) + plain * settled) * env;
      const y = vy + v * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Words, only once the show is going hard enough to read them. The
    // question sits still under the trace; so does the answer.
    if (heat > 0.25) {
      const word = asking > 0.5 ? "CARS?" : "OH.";
      ctx.font = `bold ${Math.round(unit * (0.08 + 0.05 * hash(n)))}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(PALE, 0.5 * smooth(0.25, 0.6, heat));
      ctx.fillText(word, w / 2, h * 0.94);
      // The reading: a small 75% that appears once he looks.
      if (settled > 0.2) {
        ctx.font = `${Math.round(unit * 0.06)}px ${MONO}`;
        ctx.fillStyle = alpha(HOT, settled * 0.8);
        ctx.fillText("75%", w * 0.86, h * 0.1);
      }
    }
    ctx.restore();
  },
};

export default cell;
