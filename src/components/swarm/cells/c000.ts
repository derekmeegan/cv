import { type Cell, MONO, TAU, alpha, clamp, hash, rng } from "../kit";

// One orchestrator in the middle. Each four-bar phrase it spawns a wave of
// sub-agents, then a bigger one, then far too many. They flock (separation,
// alignment, cohesion) until the kick: on every kick the orchestrator issues
// a heading, and they obey it so completely that the flock tears itself
// apart against the wall.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const INKS = [LIME, CYAN, PINK];
const N = 180;
const WORDS = ["SWARM IT", "SWARM HARDER", "MASS SWARMING", "OUT THE WAZOO"];

interface Boid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Out of the building and working. */
  on: boolean;
}

let boids: Boid[] = [];
let madeFor = "";
let lastKick = 0;
// The shock ring the orchestrator sends out on each kick: how far it has got.
let ring = 9;

const cell: Cell = {
  title: "Yes boss: mass swarming",
  note: "A wave of sub-agents, then another, then far too many; every kick is an order, obeyed to the wall.",
  draw(ctx, f) {
    const { w, h, dt, kick, heat } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      boids = Array.from({ length: N }, () => ({ x: cx, y: cy, vx: 0, vy: 0, on: false }));
    }

    // Where we are in the phrase decides how many are out: 1st wave, 2nd, too many.
    const bar = Math.floor(f.beat / 4);
    const share = [0.14, 0.38, 1, 1][bar & 3] * (0.75 + 0.25 * hash(bar + f.seed));
    const want = Math.max(6, Math.round(N * (0.18 + 0.82 * heat) * share));

    // The order of the beat: a heading, changed every beat (every half when hot).
    const tick = Math.floor(f.beat * (heat > 0.7 ? 2 : 1));
    const order = hash(tick * 7 + f.seed) * TAU + (f.wob - 0.5) * heat * 1.5;
    const ox = Math.cos(order);
    const oy = Math.sin(order);

    // A kick has just landed: start a new shock ring.
    const hit = kick > lastKick + 0.3;
    lastKick = kick;
    if (hit) ring = 0;
    ring += dt * 1.6;

    ctx.save();
    // Feedback: on the kick the whole picture lurches outward, more when hot.
    const zoom = 1 + 0.035 * kick * (0.3 + heat);
    const cv = ctx.canvas;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(cv, 0, 0, cv.width, cv.height, cx - cx * zoom, cy - cy * zoom, w * zoom, h * zoom);
    ctx.globalAlpha = 1;
    // Trails: longer the hotter it gets.
    ctx.fillStyle = alpha(DARK, 0.42 - 0.24 * heat);
    ctx.fillRect(0, 0, w, h);

    // The word of the bar, flashed huge on the kick once things are cooking.
    if (heat > 0.45) {
      const word = WORDS[Math.floor(hash(bar * 3 + 1) * WORDS.length)];
      const size = (w * 0.94) / (word.length * 0.6);
      ctx.font = `800 ${size}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(PINK, kick * kick * 0.28 * heat);
      ctx.fillText(word, cx, cy + (hash(bar) - 0.5) * h * 0.6);
    }

    // Flocking. Speeds are shares of the box a second.
    const see = unit * 0.1;
    const near = unit * 0.035;
    const cruise = unit * (0.22 + 0.3 * heat);
    const obey = kick * (2.5 + 5 * heat);
    const rnd = rng(tick + f.seed * 131);
    for (let i = 0; i < N; i++) {
      const b = boids[i];
      if (i < want && !b.on) {
        // Spawned: thrown out of the orchestrator in a ring.
        const a = hash(i * 13 + bar) * TAU;
        b.on = true;
        b.x = cx;
        b.y = cy;
        b.vx = Math.cos(a) * cruise * 1.8;
        b.vy = Math.sin(a) * cruise * 1.8;
      }
      if (!b.on) continue;
      let ax = 0;
      let ay = 0;
      if (i >= want) {
        // Recalled: straight back to the middle, and back in the building on arrival.
        const dx = cx - b.x;
        const dy = cy - b.y;
        const d = Math.hypot(dx, dy) + 1e-6;
        if (d < unit * 0.05) b.on = false;
        ax = (dx / d) * cruise * 9;
        ay = (dy / d) * cruise * 9;
      } else {
        let sx = 0, sy = 0, mx = 0, my = 0, px = 0, py = 0, n = 0;
        for (let j = 0; j < N; j++) {
          const o = boids[j];
          if (j === i || !o.on) continue;
          const dx = o.x - b.x;
          const dy = o.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > see * see) continue;
          n++;
          mx += o.vx; my += o.vy; px += dx; py += dy;
          if (d2 < near * near) { sx -= dx; sy -= dy; }
        }
        if (n) {
          ax += (mx / n - b.vx) * 1.6 + (px / n) * 2.2 + sx * 14;
          ay += (my / n - b.vy) * 1.6 + (py / n) * 2.2 + sy * 14;
        }
        // What breaks the flock: the order. Everyone turns to the same heading at once.
        ax += (ox * cruise * 2.4 - b.vx) * obey;
        ay += (oy * cruise * 2.4 - b.vy) * obey;
        // The shock ring shoves whoever it passes.
        const rx = b.x - cx;
        const ry = b.y - cy;
        const rd = Math.hypot(rx, ry) + 1e-6;
        if (hit || Math.abs(rd - ring * unit) < unit * 0.05) {
          const push = cruise * (hit ? 2.5 / dt / 60 : 10) * (0.5 + heat);
          ax += (rx / rd) * push;
          ay += (ry / rd) * push;
        }
        // Unhinged: at full heat, nerves.
        ax += (rnd() - 0.5) * cruise * 14 * heat * heat;
        ay += (rnd() - 0.5) * cruise * 14 * heat * heat;
      }
      b.vx += ax * dt;
      b.vy += ay * dt;
      // Hold near cruising speed, a bit over on the kick.
      const sp = Math.hypot(b.vx, b.vy) + 1e-6;
      const cap = clamp(sp, cruise * 0.6, cruise * (1.5 + 2 * kick));
      b.vx *= cap / sp;
      b.vy *= cap / sp;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // The wall: they do not stop for it, they are turned by it.
      const m = unit * 0.02;
      if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx); }
      if (b.x > w - m) { b.x = w - m; b.vx = -Math.abs(b.vx); }
      if (b.y < m) { b.y = m; b.vy = Math.abs(b.vy); }
      if (b.y > h - m) { b.y = h - m; b.vy = -Math.abs(b.vy); }
    }

    // Draw each wave in its own ink: a dash along the heading, fatter on the kick.
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, unit * (0.011 + 0.012 * kick));
    const cuts = [0, N * 0.14, N * 0.38, N];
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = INKS[k];
      ctx.beginPath();
      for (let i = Math.floor(cuts[k]); i < cuts[k + 1]; i++) {
        const b = boids[i];
        if (!b.on) continue;
        const len = (unit * (0.022 + 0.03 * kick)) / (Math.hypot(b.vx, b.vy) + 1e-6);
        ctx.moveTo(b.x - b.vx * len, b.y - b.vy * len);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
    }

    // The shock ring, fading as it goes.
    if (ring < 1.2) {
      ctx.strokeStyle = alpha(CYAN, (1 - ring / 1.2) * (0.35 + 0.5 * heat));
      ctx.lineWidth = Math.max(1, unit * 0.008);
      ctx.beginPath();
      ctx.arc(cx, cy, ring * unit, 0, TAU);
      ctx.stroke();
    }
    // The order itself: a baton pointing where everyone must go.
    ctx.strokeStyle = LIME;
    ctx.lineWidth = Math.max(1, unit * 0.014);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + ox * unit * (0.1 + 0.16 * kick), cy + oy * unit * (0.1 + 0.16 * kick));
    ctx.stroke();
    // The orchestrator: a square that punches on the kick, turned to face its order.
    const s = unit * (0.07 + 0.07 * kick + 0.02 * f.wob * heat);
    ctx.translate(cx, cy);
    ctx.rotate(order);
    ctx.fillStyle = DARK;
    ctx.fillRect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5);
    ctx.fillStyle = kick > 0.6 ? PINK : LIME;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  },
};

export default cell;
