import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, rng, smooth } from "../kit";

// A flock with somewhere to be, and one member who is still playing.
// Everyone else does separation, alignment and cohesion like they were told,
// then stops at a polite distance, turns to face him, and waits. Every kick
// they try to carry on, lurch one step, and are held up again.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const WORDS = ["ON BREAK", "LET HIM COOK", "SWARMS OF AGENTS", "IS IT FIXED", "COOKING", "SWARM HARDER"];

interface Boid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way it is facing, and how stalled it is (0 working, 1 waiting). */
  face: number;
  stall: number;
}

const COUNT = 96;
let boids: Boid[] = [];
let trail: number[] = []; // the player's last positions: x, y, x, y...
let px = 0;
let py = 0;
let spin = 0;
let madeFor = "";

/** The shortest way round from one angle to another. */
const turn = (from: number, to: number) => {
  const d = (((to - from) % TAU) + TAU * 1.5) % TAU;
  return d - Math.PI;
};

const cell: Cell = {
  title: "Waiting on one",
  note: "A flock with work to do stalls in a polite ring around the one member who will not stop playing.",
  draw(ctx, f) {
    const { w, h, dt, kick, heat } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed + 80);
      boids = Array.from({ length: COUNT }, () => ({
        x: next() * w,
        y: next() * h,
        vx: (next() - 0.5) * unit * 0.2,
        vy: (next() - 0.5) * unit * 0.2,
        face: next() * TAU,
        stall: 0,
      }));
      px = w / 2;
      py = h / 2;
      trail = [];
    }

    const bar = Math.floor(f.beat / 4);
    const inBar = f.beat / 4 - bar;

    ctx.save();
    // Trails get longer the hotter it is.
    ctx.fillStyle = alpha(DARK, lerp(0.5, 0.2, heat));
    ctx.fillRect(0, 0, w, h);
    // At the drop the whole picture is shoved outward on the kick.
    if (heat > 0.5 && kick > 0.3) {
      const z = 1 + 0.035 * kick * heat;
      ctx.globalAlpha = 0.55;
      ctx.drawImage(ctx.canvas, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z);
      ctx.globalAlpha = 1;
    }

    // The player: a new game every bar, faster and wider with the heat.
    const a = 1 + Math.floor(hash(bar * 3 + f.seed) * 4);
    const b = 1 + Math.floor(hash(bar * 3 + 1 + f.seed) * 4);
    const reach = 0.1 + 0.2 * heat + 0.05 * f.wob;
    const rate = (0.6 + 2.4 * heat) * f.t;
    const jit = unit * 0.05 * kick * heat;
    const tx = w / 2 + Math.sin(rate * a + bar) * w * reach + (noise(f.t * 3, 1) - 0.5) * jit * 4;
    const ty = h / 2 + Math.cos(rate * b + bar * 1.7) * h * reach + (noise(f.t * 3, 9) - 0.5) * jit * 4;
    const chase = clamp(dt * (4 + 10 * heat));
    px += (tx - px) * chase;
    py += (ty - py) * chase;
    spin += dt * (1.5 + 9 * heat + 6 * kick);
    trail.push(px, py);
    if (trail.length > 56) trail.splice(0, trail.length - 56);

    const job = hash(bar + 7 * f.seed) * TAU + inBar * 0.8;
    const jx = Math.cos(job);
    const jy = Math.sin(job);
    const hold = unit * (0.34 + 0.16 * heat);
    const ring = unit * (0.2 + 0.06 * f.wob + 0.05 * heat);
    const near = unit * 0.13;
    const tight = unit * 0.045;
    const top = unit * (0.25 + 0.5 * heat);

    for (let i = 0; i < COUNT; i++) {
      const o = boids[i];
      let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, n = 0;
      for (let j = 0; j < COUNT; j++) {
        if (j === i) continue;
        const q = boids[j];
        const dx = q.x - o.x;
        const dy = q.y - o.y;
        const d = Math.hypot(dx, dy);
        if (d > near || d === 0) continue;
        if (d < tight) {
          // Separation: not on top of each other.
          sx -= (dx / d) * (1 - d / tight);
          sy -= (dy / d) * (1 - d / tight);
        }
        ax += q.vx; ay += q.vy; // alignment: go the way they go
        cx += dx; cy += dy;     // cohesion: stay with them
        n++;
      }
      let fx = sx * unit * 5 + jx * unit * 0.35;
      let fy = sy * unit * 5 + jy * unit * 0.35;
      if (n > 0) {
        fx += (ax / n - o.vx) * 1.4 + (cx / n) * 1.1;
        fy += (ay / n - o.vy) * 1.4 + (cy / n) * 1.1;
      }
      // What breaks the flock: the player. Close to him you stop and watch.
      const dx = px - o.x;
      const dy = py - o.y;
      const d = Math.hypot(dx, dy) || 1;
      o.stall = lerp(o.stall, smooth(hold * 1.5, hold * 0.7, d), clamp(dt * 5));
      const pull = ((d - ring) / unit) * 6 * o.stall;
      fx += (dx / d) * pull * unit;
      fy += (dy / d) * pull * unit;
      // The kick: everyone lurches forward at once.
      const punch = kick * kick * unit * (1.2 + 5 * heat) * (0.5 + hash(i + bar));
      fx += (jx * 0.6 - (dx / d) * 0.4 * o.stall) * punch;
      fy += (jy * 0.6 - (dy / d) * 0.4 * o.stall) * punch;

      o.vx += fx * dt;
      o.vy += fy * dt;
      // Waiting is mostly drag.
      const drag = Math.exp(-dt * (0.6 + 5.5 * o.stall));
      o.vx *= drag;
      o.vy *= drag;
      const sp = Math.hypot(o.vx, o.vy);
      if (sp > top) { o.vx *= top / sp; o.vy *= top / sp; }
      o.x = (o.x + o.vx * dt + w) % w;
      o.y = (o.y + o.vy * dt + h) % h;
      // Workers face where they go; waiters face him.
      const want = o.stall > 0.5 ? Math.atan2(dy, dx) : Math.atan2(o.vy, o.vx);
      o.face += turn(o.face, want) * clamp(dt * 7);
    }

    // The flock: lime while waiting, cyan while still getting anything done.
    const size = unit * (0.02 + 0.012 * kick);
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? LIME : CYAN;
      ctx.beginPath();
      for (let i = 0; i < COUNT; i++) {
        const o = boids[i];
        if ((o.stall > 0.5 ? 0 : 1) !== pass) continue;
        const c = Math.cos(o.face);
        const s = Math.sin(o.face);
        const len = size * (1.5 + (pass === 0 ? 0 : 1.2));
        ctx.moveTo(o.x + c * len, o.y + s * len);
        ctx.lineTo(o.x - c * size - s * size * 0.7, o.y - s * size + c * size * 0.7);
        ctx.lineTo(o.x - c * size + s * size * 0.7, o.y - s * size - c * size * 0.7);
        ctx.closePath();
      }
      ctx.fill();
    }

    // The shock of each kick, going out from him and getting nowhere.
    ctx.lineWidth = Math.max(1, unit * 0.012 * kick);
    ctx.strokeStyle = alpha(CYAN, kick * 0.8);
    ctx.beginPath();
    ctx.arc(px, py, ring * (0.35 + 0.9 * (1 - kick)), 0, TAU);
    ctx.stroke();

    // His game: a scribble that never finishes.
    ctx.lineWidth = Math.max(1, unit * (0.01 + 0.012 * heat));
    ctx.lineJoin = "round";
    ctx.strokeStyle = alpha(PINK, 0.85);
    ctx.beginPath();
    for (let i = 0; i < trail.length; i += 2) {
      if (i === 0) ctx.moveTo(trail[i], trail[i + 1]);
      else ctx.lineTo(trail[i], trail[i + 1]);
    }
    ctx.stroke();

    // Him: a spinning block, bigger on the kick, twinned when it gets hot.
    const body = unit * (0.05 + 0.035 * kick + 0.02 * heat);
    ctx.translate(px, py);
    ctx.rotate(spin);
    ctx.fillStyle = PINK;
    ctx.fillRect(-body / 2, -body / 2, body, body);
    if (heat > 0.4) {
      ctx.rotate(TAU / 8);
      ctx.strokeStyle = alpha(PINK, heat);
      ctx.strokeRect(-body, -body, body * 2, body * 2);
    }
    ctx.restore();

    // The memo, restated every bar. Nobody reads it.
    if (unit >= 110) {
      ctx.save();
      const word = WORDS[Math.floor(hash(bar + f.seed) * WORDS.length)];
      const fs = Math.min(unit * (0.07 + 0.05 * heat * kick), (w * 1.5) / word.length);
      ctx.font = `700 ${fs}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(LIME, 0.15 + 0.75 * kick * (0.35 + 0.65 * heat));
      ctx.fillText(word, w / 2, h - fs * (0.9 + 0.2 * kick));
      ctx.restore();
    }
  },
};

export default cell;
