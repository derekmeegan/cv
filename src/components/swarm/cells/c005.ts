import { type Cell, MONO, TAU, alpha, clamp, hash, rng } from "../kit";

// A heap of obedient sub-agents waits on a bending floor. One of them will
// not stop playing: it bounces on every kick, shoves the pile apart, and the
// progress bar above sits frozen just short of done.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";
const ORDERS = ["LET HIM COOK", "SWARMS OF AGENTS", "IS IT FIXED", "SWARM HARDER", "ON BREAK", "COOKING"];

interface Body {
  x: number; y: number; vx: number; vy: number;
  r: number; spin: number; a: number;
}

let crowd: Body[] = [];
let toy: Body = { x: 0, y: 0, vx: 0, vy: 0, r: 0, spin: 0, a: 0 };
let madeFor = "";
let lastKick = 0;
let next = rng(5);

// The floor: a hump that rises with the wobble and splits the heap open.
const floorAt = (x: number, f: { w: number; h: number; wob: number; t: number }) =>
  f.h * 0.94 - f.h * 0.3 * f.wob * Math.pow(Math.sin((Math.PI * x) / f.w), 2) -
  f.h * 0.02 * Math.sin(x / f.w * 9 + f.t * 3) * f.wob;

const drop = (b: Body, w: number, h: number) => {
  b.x = w * (0.1 + 0.8 * next());
  b.y = -h * (0.1 + next() * 0.6);
  b.vx = 0; b.vy = 0;
};

const cell: Cell = {
  title: "Ninety-nine percent",
  note: "The whole agent swarm stalls at 99% because one sub-agent will not stop playing.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      next = rng(f.seed * 31 + 7);
      crowd = Array.from({ length: 70 }, () => {
        const b: Body = { x: 0, y: 0, vx: 0, vy: 0, r: unit * (0.028 + next() * 0.022), spin: 0, a: next() * TAU };
        drop(b, w, h);
        b.y = h * (0.4 + next() * 0.5);
        return b;
      });
      toy = { x: w / 2, y: h * 0.3, vx: 0, vy: 0, r: unit * 0.06, spin: 3, a: 0 };
    }
    const dt = f.dt;
    const g = h * (2.2 + f.heat * 2);
    const live = Math.round(24 + 46 * f.heat);

    // The player jumps on every kick, harder when the show is hot.
    if (f.kick > lastKick + 0.4) {
      toy.vy = -h * (0.9 + 1.4 * f.heat) * (0.7 + 0.3 * hash(Math.floor(f.beat)));
      toy.vx += w * (hash(Math.floor(f.beat) * 3) - 0.5) * (0.8 + 2 * f.heat);
      toy.spin = (hash(Math.floor(f.beat) * 7) - 0.5) * 30;
    }
    lastKick = f.kick;

    // Gravity, walls and the bending floor, for workers and player alike.
    const step = (b: Body, bounce: number) => {
      b.vy += g * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.a += b.spin * dt;
      const fy = floorAt(b.x, f);
      if (b.y + b.r > fy) {
        b.y = fy - b.r;
        b.vy = -Math.abs(b.vy) * bounce;
        // Slide down the hump's slope.
        const slope = (floorAt(b.x + 1, f) - fy);
        b.vx += slope * g * dt * 1.5;
        b.vx *= 0.92;
        b.spin *= 0.85;
      }
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.6; }
    };
    for (let i = 0; i < live; i++) {
      const b = crowd[i];
      // Obedient: each keeps creeping back toward its assigned column.
      const post = w * (0.08 + 0.84 * hash(i * 13 + f.seed));
      b.vx += (post - b.x) * dt * 0.8;
      step(b, 0.15);
      if (b.y > h * 1.5) drop(b, w, h);
    }
    step(toy, 0.75 + 0.15 * f.heat);

    // Bodies push each other apart; the player shoves without being shoved.
    for (let i = 0; i < live; i++) {
      const p = crowd[i];
      for (let j = i + 1; j <= live; j++) {
        const q = j === live ? toy : crowd[j];
        const dx = q.x - p.x, dy = q.y - p.y;
        const min = p.r + q.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), push = (min - d) / d;
        if (q === toy) {
          p.x -= dx * push; p.y -= dy * push;
          p.vx -= dx * push * 14 + toy.vx * 0.3; p.vy -= Math.abs(dy * push) * 10;
          p.spin += (hash(i) - 0.5) * 20;
        } else {
          p.x -= dx * push * 0.5; p.y -= dy * push * 0.5;
          q.x += dx * push * 0.5; q.y += dy * push * 0.5;
        }
      }
    }

    ctx.save();
    // Translucent so the player leaves a scribble of where it played.
    ctx.fillStyle = alpha(BG, 0.35 + 0.4 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);

    // The floor line, bending with the wobble.
    ctx.strokeStyle = alpha(BLUE, 0.5);
    ctx.lineWidth = Math.max(1, unit * 0.006);
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const x = (w * s) / 40;
      if (s === 0) ctx.moveTo(x, floorAt(x, f)); else ctx.lineTo(x, floorAt(x, f));
    }
    ctx.stroke();

    // The waiting workers: blue blocks, each with a tiny pale "idle" eye-slot.
    for (let i = 0; i < live; i++) {
      const b = crowd[i];
      const s = b.r * 1.6;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a + Math.sin(f.t * 2 + i) * 0.05 * f.wob);
      ctx.fillStyle = alpha(BLUE, 0.55 + 0.45 * hash(i * 5));
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = alpha(ICE, 0.25 + 0.5 * f.wob);
      ctx.fillRect(-s * 0.3, -s * 0.12, s * 0.6, s * 0.12);
      ctx.restore();
    }

    // The one who will not stop: white, spinning, ringed by its own fun.
    ctx.save();
    ctx.translate(toy.x, toy.y);
    ctx.rotate(toy.a);
    const ts = toy.r * 1.7 * (1 + 0.25 * f.kick);
    ctx.fillStyle = WHITE;
    ctx.fillRect(-ts / 2, -ts / 2, ts, ts);
    ctx.strokeStyle = alpha(ICE, 0.4 + 0.6 * f.kick);
    ctx.lineWidth = Math.max(1, unit * 0.008);
    ctx.beginPath();
    ctx.arc(0, 0, ts * (0.9 + 0.8 * f.wob), 0, TAU * (0.3 + 0.7 * f.wob));
    ctx.stroke();
    ctx.restore();

    // The stalled progress bar: stuck at 99, jittering, its order changing each bar.
    if (unit > 70) {
      const bx = w * 0.08, by = h * 0.07, bw = w * 0.84, bh = Math.max(2, h * 0.035);
      ctx.strokeStyle = alpha(ICE, 0.6);
      ctx.lineWidth = Math.max(1, unit * 0.004);
      ctx.strokeRect(bx, by, bw, bh);
      const fill = 0.97 + 0.02 * Math.sin(f.t * 40) * f.heat - 0.06 * f.wob;
      ctx.fillStyle = alpha(BLUE, 0.85);
      ctx.fillRect(bx, by, bw * clamp(fill), bh);
      ctx.font = `bold ${Math.round(unit * 0.055)}px ${MONO}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(WHITE, 0.6 + 0.4 * f.kick);
      const order = ORDERS[Math.floor(f.beat / 4 + f.seed) % ORDERS.length];
      ctx.fillText(order, bx, by + bh * 1.6);
      ctx.textAlign = "right";
      ctx.fillStyle = alpha(ICE, 0.8);
      ctx.fillText(`${Math.floor(clamp(fill) * 100)}%`, bx + bw, by + bh * 1.6);
    }
    ctx.restore();
  },
};

export default cell;
