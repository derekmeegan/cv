import { type Cell, TAU, MONO, alpha, clamp, hash, rng } from "../kit";

// A blocky island city on a diamond grid, built by too many hands at once.
// Four districts (chunks) drift apart and bend on the bass wobble; each bar
// one district is rebuilt, and when it gets hot another is knocked flat.
// The builders overshoot every target: towers keep going past the plan.

const BG = "#0d0d0d";
const YEL = "#ffd400";
const RED = "#ff3b30";
const WHT = "#ffffff";
const N = 7; // grid is N by N columns
const MAXH = 6; // tallest a column is ever planned
const TERMS = ["MEGA COOK", "ISLAND", "SCOPE", "SWARM IT HARD", "OUT THE WAZOO",
  "OVERCOOKED", "DEPARTMENTS", "LET HIM COOK", "MASS SWARMING", "FUNCTIONALITY"];

interface Col { h: number; target: number; ink: string; }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; ink: string; }

let cols: Col[] = [];
let bits: Bit[] = [];
let madeFor = "";
let lastBar = -1;
let rand = rng(61);

// Which district a column belongs to: four quadrants of the island.
const chunkOf = (i: number, j: number) => (i < N / 2 ? 0 : 1) + (j < N / 2 ? 0 : 2);
const isVolcano = (i: number, j: number) => i === 3 && j === 3;
const isCasino = (i: number, j: number) => i === 1 && j === 5;

const cell: Cell = {
  title: "Island, Rebuilt In Chunks",
  note: "A hundred hands stacking one blocky island; it is too big, so whole districts get knocked down and redone.",
  draw(ctx, f) {
    const { w, h } = f;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      rand = rng(f.seed + 61);
      bits = [];
      cols = [];
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const r = rand();
          cols.push({ h: 0, target: 1 + Math.floor(rand() * 3), ink: r < 0.5 ? YEL : r < 0.8 ? WHT : RED });
        }
    }
    const heat = clamp(f.heat);
    const wob = clamp(f.wob);
    const dt = f.dt;

    // Each bar: rebuild one district, maybe flatten another.
    const bar = Math.floor(f.beat / 4);
    if (bar !== lastBar) {
      lastBar = bar;
      const build = bar % 4;
      const wreck = hash(bar * 7 + 1) < 0.25 + 0.6 * heat ? Math.floor(hash(bar * 13) * 4) : -1;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const c = cols[j * N + i];
          const q = chunkOf(i, j);
          if (q === build) c.target = 1 + Math.floor(rand() * (2 + heat * (MAXH - 2)));
          if (q === wreck && q !== build) c.target = 0;
          if (isVolcano(i, j)) c.target = Math.max(c.target, 4);
        }
    }

    // Sizes from the box: tile width, tile depth, brick height.
    const tw = Math.min((w * 0.86) / N, (h * 0.82) / (N / 2 + MAXH * 0.34));
    const th = tw / 2;
    const bh = tw * 0.34;
    const cx = w / 2;
    const cy = h * 0.5 - (N * th) / 2 + MAXH * bh * 0.45;
    const unit = Math.min(w, h);

    ctx.save();
    ctx.fillStyle = alpha(BG, 1 - 0.45 * heat);
    ctx.fillRect(0, 0, w, h);

    // Districts drift apart with the wobble and bob on the kick.
    const spread = tw * (0.15 + 1.1 * wob * (0.4 + 0.6 * heat));
    const off = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], q) => [
      (a - b) * spread * 0.5,
      (a + b) * spread * 0.25 - f.kick * bh * 0.6 * hash(q + bar),
    ]);

    // Streets that do not meet: dashed lines between districts, cut short.
    ctx.strokeStyle = alpha(YEL, 0.5);
    ctx.lineWidth = Math.max(1, tw * 0.05);
    ctx.setLineDash([tw * 0.2, tw * 0.15]);
    ctx.beginPath();
    for (let q = 0; q < 4; q++) {
      const a = off[q], b = off[(q + 1) % 4];
      const ax = cx + a[0], ay = cy + N * th * 0.5 + a[1];
      ctx.moveTo(ax + (b[0] - a[0]) * 0.1 + Math.sin(f.t + q) * tw, ay);
      ctx.lineTo(ax + (b[0] - a[0]) * 0.35, ay + (b[1] - a[1]) * 0.35 + (q - 1.5) * th);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Bricks, painted back to front. Budget keeps it under the fill limit.
    let budget = 340;
    const bend = wob * (0.25 + 0.75 * heat);
    for (let s = 0; s < 2 * N - 1; s++)
      for (let i = 0; i < N; i++) {
        const j = s - i;
        if (j < 0 || j >= N) continue;
        const c = cols[j * N + i];
        // Overeager: aim past the target, a little more the hotter it gets.
        const goal = c.target === 0 ? 0 : c.target + heat * 2 * hash(i * 9 + j + lastBar);
        const before = c.h;
        c.h += (goal - c.h) * Math.min(1, dt * (c.target === 0 ? 9 : 2.5 + 4 * heat));
        // Bricks lost to a knock-down fly off as debris.
        const q = off[chunkOf(i, j)];
        if (Math.floor(before) > Math.floor(c.h) && bits.length < 120)
          for (let n = 0; n < 3; n++)
            bits.push({ x: cx + (i - j) * tw / 2 + q[0], y: cy + (i + j) * th / 2 + q[1] - before * bh,
              vx: (rand() - 0.5) * 3, vy: -1 - rand() * 3, life: 1.4, ink: c.ink });
        const bx = cx + (i - j) * tw / 2 + q[0];
        const by = cy + (i + j) * th / 2 + q[1];
        const full = Math.floor(c.h);
        const frac = c.h - full;
        const count = full + (frac > 0.02 ? 1 : 0);
        for (let k = 0; k < count && budget > 4; k++) {
          // The top brick falls in from above while it is being placed.
          const drop = k === full ? (1 - frac) * bh * 5 : 0;
          const sway = Math.sin(f.t * 2.3 + i * 0.7 - j * 0.5) * bend * k * k * tw * 0.05;
          const x = bx + sway;
          const y = by - k * bh - drop;
          let ink = c.ink;
          if (isVolcano(i, j)) ink = RED;
          if (isCasino(i, j)) ink = (k + Math.floor(f.beat)) % 2 ? YEL : WHT;
          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.moveTo(x, y - th / 2);
          ctx.lineTo(x + tw / 2, y);
          ctx.lineTo(x + tw / 2, y + bh);
          ctx.lineTo(x, y + th / 2 + bh);
          ctx.lineTo(x - tw / 2, y + bh);
          ctx.lineTo(x - tw / 2, y);
          ctx.closePath();
          ctx.fill();
          // Shade both sides in one path: left darker via a second pass.
          ctx.fillStyle = alpha(BG, 0.55);
          ctx.beginPath();
          ctx.moveTo(x - tw / 2, y);
          ctx.lineTo(x, y + th / 2);
          ctx.lineTo(x, y + th / 2 + bh);
          ctx.lineTo(x - tw / 2, y + bh);
          ctx.fill();
          ctx.fillStyle = alpha(BG, 0.25);
          ctx.beginPath();
          ctx.moveTo(x + tw / 2, y);
          ctx.lineTo(x, y + th / 2);
          ctx.lineTo(x, y + th / 2 + bh);
          ctx.lineTo(x + tw / 2, y + bh);
          ctx.fill();
          budget -= 3;
          // A stud on the top brick only (the rest are hidden anyway).
          if (k === count - 1) {
            ctx.fillStyle = alpha(WHT, ink === WHT ? 0.35 : 0.5);
            ctx.beginPath();
            ctx.ellipse(x, y - bh * 0.15, tw * 0.13, th * 0.13, 0, 0, TAU);
            ctx.fill();
            budget--;
          }
        }
        // The volcano spits lava on the kick.
        if (isVolcano(i, j) && f.kick > 0.85 && bits.length < 120 && rand() < 0.5 + heat * 0.5)
          bits.push({ x: bx, y: by - count * bh, vx: (rand() - 0.5) * 2, vy: -3 - rand() * 3 * (1 + heat), life: 1.2, ink: rand() < 0.5 ? YEL : WHT });
      }

    // Debris and lava: little cubes, one fill per colour.
    const g = unit * 4;
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const ink of [YEL, RED, WHT]) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      for (const b of bits) {
        if (b.ink !== ink) continue;
        b.vy += (g / unit) * dt;
        b.x += b.vx * unit * 0.12 * dt;
        b.y += b.vy * unit * 0.12 * dt;
        const r = tw * 0.12 * b.life;
        ctx.rect(b.x - r, b.y - r, r * 2, r * 2);
      }
      ctx.fill();
    }

    // The term of the bar, small, as material in the corner.
    const term = TERMS[(lastBar + f.seed) % TERMS.length];
    ctx.fillStyle = alpha(WHT, 0.35 + 0.5 * f.kick * heat);
    ctx.font = `bold ${Math.max(6, unit * 0.06)}px ${MONO}`;
    ctx.textBaseline = "bottom";
    ctx.fillText(term, unit * 0.04, h - unit * 0.03);
    ctx.restore();
  },
};

export default cell;
