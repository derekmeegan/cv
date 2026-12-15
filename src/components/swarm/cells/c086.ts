import { type Cell, MONO, TAU, alpha, clamp, lerp, noise, rng, smooth } from "../kit";

// A blocky island city, rebuilt in chunks. Particles ride a flow field that
// is snapped to street angles inside each chunk; every bar a few chunks are
// rebuilt with new street angles, so streets never quite meet. Heat loosens
// the grid into swirl around the volcano and sends far too many workers.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";
const INKS = [PINK, CYAN, YELLOW];
const N = 7; // chunks per side
const MAX = 260; // most workers on the island

interface Chunk {
  off: number; // this chunk's own street pattern
  flash: number; // lights up when rebuilt
}
interface Worker {
  x: number;
  y: number;
  ink: number;
}

let chunks: Chunk[] = [];
let workers: Worker[] = [];
let madeFor = "";
let lastBar = -1;
let next = rng(86);

// Is this point on the island? A wobbly blob around the middle.
const onIsland = (x: number, y: number, f: { w: number; h: number }, t: number) => {
  const nx = (x / f.w - 0.5) * 2;
  const ny = (y / f.h - 0.5) * 2;
  const edge = 0.62 + 0.3 * noise(nx * 1.7 + 5, ny * 1.7 + 5, t * 0.05);
  return Math.hypot(nx, ny) < edge;
};

// Put a worker down somewhere on the island.
const land = (wk: Worker, f: { w: number; h: number }, t: number) => {
  for (let k = 0; k < 8; k++) {
    wk.x = next() * f.w;
    wk.y = next() * f.h;
    if (onIsland(wk.x, wk.y, f, t)) return;
  }
  wk.x = f.w / 2;
  wk.y = f.h / 2;
};

const cell: Cell = {
  title: "Island, rebuilt in chunks",
  note: "A hundred hands built a city too big for one pass; streets in each chunk disagree.",
  draw(ctx, f) {
    const { w, h, t, heat, kick, wob } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      next = rng(f.seed + 1);
      chunks = Array.from({ length: N * N }, () => ({ off: next() * 50, flash: 0 }));
      workers = Array.from({ length: MAX }, (_, i) => {
        const wk = { x: 0, y: 0, ink: i % 3 };
        land(wk, f, t);
        return wk;
      });
      lastBar = -1;
    }

    // Each bar, rebuild a few chunks; the hotter, the more.
    const bar = Math.floor(f.beat / 4);
    if (bar !== lastBar) {
      lastBar = bar;
      const n = 1 + Math.floor(heat * 9);
      for (let i = 0; i < n; i++) {
        const c = chunks[Math.floor(next() * chunks.length)];
        c.off = next() * 50;
        c.flash = 1;
      }
    }

    ctx.save();
    // Trails: they linger longer when hot.
    ctx.fillStyle = alpha(BG, 0.2 - 0.12 * heat);
    ctx.fillRect(0, 0, w, h);

    // The chunks: faint blocks on the island, bright when rebuilt.
    const cw = w / N;
    const ch = h / N;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = chunks[j * N + i];
        c.flash = Math.max(0, c.flash - f.dt * 1.2);
        if (!onIsland(i * cw + cw / 2, j * ch + ch / 2, f, t)) continue;
        const a = 0.03 + c.flash * (0.2 + 0.2 * heat);
        ctx.fillStyle = alpha(INKS[(i + j) % 2], a);
        ctx.fillRect(i * cw + 1, j * ch + 1, cw - 2, ch - 2);
      }
    }

    // The volcano's mouth pulls the field into a swirl.
    const vx = w * 0.42;
    const vy = h * 0.4;
    const swirl = 0.3 + 2.5 * heat + 1.5 * wob * heat;
    const live = Math.round(10 + (MAX - 10) * Math.pow(heat, 1.3));
    const loose = smooth(0.25, 1, heat); // 0 = strict streets, 1 = free flow
    const quarter = TAU / 4;
    const lines: number[][] = [[], [], []];

    for (let i = 0; i < live; i++) {
      const wk = workers[i];
      const cx = clamp(Math.floor(wk.x / cw), 0, N - 1);
      const cy = clamp(Math.floor(wk.y / ch), 0, N - 1);
      const c = chunks[cy * N + cx];
      // Raw noise angle, then snapped to street angles inside the chunk.
      const raw = noise(wk.x / unit * 3 + c.off, wk.y / unit * 3, t * 0.12 + wob * 0.4) * TAU * 2;
      let a = lerp(Math.round(raw / quarter) * quarter, raw, loose);
      // Swirl around the volcano, strongest near it.
      const dx = wk.x - vx;
      const dy = wk.y - vy;
      const d = Math.hypot(dx, dy) / unit;
      a += (Math.atan2(dy, dx) + quarter - a) * clamp(swirl * 0.12 / (0.1 + d), 0, 0.9) * loose;
      const sp = unit * (0.1 + 0.45 * heat + 0.5 * kick * heat) * f.dt;
      const nx = wk.x + Math.cos(a) * sp;
      const ny = wk.y + Math.sin(a) * sp;
      if (!onIsland(nx, ny, f, t) || next() < 0.004 + 0.01 * heat) {
        land(wk, f, t);
      } else {
        lines[wk.ink].push(wk.x, wk.y, nx, ny);
        wk.x = nx;
        wk.y = ny;
      }
    }

    // One stroke per ink.
    ctx.lineCap = "square";
    ctx.lineWidth = Math.max(1, unit * (0.006 + 0.008 * heat));
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = alpha(INKS[k], 0.35 + 0.6 * heat);
      ctx.beginPath();
      const L = lines[k];
      for (let i = 0; i < L.length; i += 4) {
        ctx.moveTo(L[i], L[i + 1]);
        ctx.lineTo(L[i + 2], L[i + 3]);
      }
      ctx.stroke();
    }

    // The volcano: a block that erupts on the kick.
    const vr = unit * (0.035 + 0.04 * kick * (0.3 + heat));
    ctx.fillStyle = alpha(PINK, 0.5 + 0.5 * kick);
    ctx.fillRect(vx - vr, vy - vr, vr * 2, vr * 2);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(vx - vr / 2, vy - vr * (1.2 + 2 * kick * heat), vr, vr * 0.6);

    // The casino: a block of lights that blink out of step.
    const kx = w * 0.64;
    const ky = h * 0.62;
    const bs = unit * 0.03;
    for (let i = 0; i < 6; i++) {
      const on = noise(i * 3.1, 0, t * (1 + 6 * heat)) > 0.45 - 0.2 * heat;
      ctx.fillStyle = on ? YELLOW : alpha(CYAN, 0.25);
      ctx.fillRect(kx + (i % 3) * bs * 1.4, ky + Math.floor(i / 3) * bs * 1.4, bs, bs);
    }

    // Words, as the heat allows.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${Math.round(unit * 0.09)}px ${MONO}`;
    if (heat > 0.55) {
      ctx.fillStyle = alpha(YELLOW, (heat - 0.55) * 1.6 * (0.5 + 0.5 * kick));
      ctx.fillText(heat > 0.9 ? "OVERCOOKED" : "MEGA COOK", w / 2, h * 0.88);
    } else if (heat < 0.2) {
      ctx.fillStyle = alpha(CYAN, 0.35);
      ctx.fillText("ISLAND", w / 2, h * 0.9);
    }
    ctx.restore();
  },
};

export default cell;
