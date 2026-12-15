import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, rng } from "../kit";

// A jeep wedged in a wall for fifteen minutes. Sub-agents rain down as
// blocks, pile up against the wall, and get flung by explosions nobody
// ordered. The wall's breach opens and shuts with the bass wobble; the
// obedient blocks always shuffle back into their neat queue afterwards.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";

interface Body {
  x: number; y: number; vx: number; vy: number;
  s: number; // side, as a share of unit
  home: number; // the queue slot it walks back to (0..1 across)
}
interface Boom { x: number; y: number; age: number; r: number }

let bodies: Body[] = [];
let booms: Boom[] = [];
let madeFor = "";
let lastKick = 0;
let next = rng(85);
let clock = 0; // the fifteen-minute timer, sped up

const WORDS = ["IS IT FIXED", "SWARM IT HARD", "LET HIM COOK", "CARS", "OVERCOOKED", "MAKE NO MISTAKES"];

const cell: Cell = {
  title: "Jeep In The Wall, Fifteen Minutes",
  note: "The playtest: one car stuck in masonry, unexplained explosions, sub-agents piling up and getting shoved.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      next = rng(f.seed * 7 + 85);
      bodies = Array.from({ length: 54 }, (_, i) => ({
        x: next() * w, y: -next() * h, vx: 0, vy: 0,
        s: 0.035 + next() * 0.035, home: (i + 0.5) / 54,
      }));
      booms = [];
    }
    const dt = f.dt;
    clock += dt * (1 + f.heat * 6);
    const floor = h * 0.9;
    const wallX = w * (0.5 + 0.08 * Math.sin(f.beat * 0.125 * Math.PI));
    const wallW = unit * 0.07;
    // The breach in the wall: bass wobble pries it open.
    const gapC = floor - unit * 0.12;
    const gapH = unit * (0.03 + 0.22 * f.wob);
    const g = unit * (2.4 + 2 * f.heat);

    // Unexplained explosions: on the kick, more often when hot.
    if (f.kick > 0.9 && lastKick <= 0.9 && next() < 0.25 + 0.75 * f.heat) {
      booms.push({
        x: wallX + (next() - 0.5) * w * 0.8,
        y: floor - next() * h * 0.5, age: 0,
        r: unit * (0.25 + 0.35 * f.heat + 0.2 * next()),
      });
    }
    lastKick = f.kick;

    // Physics: gravity, obedient drift home, explosions, floor, wall, each other.
    for (const b of bodies) {
      const s = b.s * unit;
      b.vy += g * dt;
      const hx = lerp(w * 0.04, w * 0.96, b.home);
      b.vx += (hx - b.x) * dt * (0.6 + 1.5 * (1 - f.heat));
      for (const k of booms) {
        if (k.age > 0.08) continue;
        const dx = b.x - k.x, dy = b.y - k.y;
        const d = Math.hypot(dx, dy) + 1;
        if (d < k.r) {
          const push = (1 - d / k.r) * unit * 30 * dt * 8;
          b.vx += (dx / d) * push; b.vy += (dy / d) * push - unit * 2 * dt;
        }
      }
      b.vx *= 1 - 1.2 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y + s / 2 > floor) { b.y = floor - s / 2; b.vy *= -0.35; b.vx *= 0.9; }
      if (b.x < s / 2) { b.x = s / 2; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > w - s / 2) { b.x = w - s / 2; b.vx = -Math.abs(b.vx) * 0.5; }
      // The wall blocks them unless they line up with the breach.
      const inGap = Math.abs(b.y - gapC) < gapH / 2 - s / 2;
      if (!inGap && Math.abs(b.x - wallX) < (wallW + s) / 2) {
        const side = b.x < wallX ? -1 : 1;
        b.x = wallX + side * (wallW + s) / 2; b.vx = side * Math.abs(b.vx) * 0.4;
      }
    }
    // Piling: shove overlapping blocks apart, the upper one stands on the lower.
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], c = bodies[j];
        const m = (a.s + c.s) * unit * 0.5;
        const dx = c.x - a.x, dy = c.y - a.y;
        if (Math.abs(dx) < m && Math.abs(dy) < m) {
          if (m - Math.abs(dx) < m - Math.abs(dy)) {
            const p = (m - Math.abs(dx)) / 2 * Math.sign(dx || 1);
            a.x -= p; c.x += p;
          } else {
            const p = (m - Math.abs(dy)) / 2 * Math.sign(dy || 1);
            a.y -= p; c.y += p;
            const top = dy > 0 ? a : c;
            if (top.vy > 0) top.vy *= 0.2;
          }
        }
      }
    }
    for (const k of booms) k.age += dt;
    booms = booms.filter((k) => k.age < 0.9);

    ctx.save();
    // Translucent wipe: the mess smears a little.
    ctx.fillStyle = alpha(BG, 0.45 + 0.4 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);

    // The wall: brick rows, bending with the wobble, breach cut out.
    const rows = 14;
    const rh = floor / rows;
    ctx.fillStyle = alpha(BLUE, 0.35);
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      if (Math.abs(y + rh / 2 - gapC) < gapH / 2) continue;
      const bend = Math.sin(r * 0.7 + f.t * 3) * unit * 0.03 * f.wob;
      ctx.rect(wallX - wallW / 2 + bend + (r % 2) * wallW * 0.1, y + rh * 0.08, wallW, rh * 0.84);
    }
    ctx.fill();

    // The jeep, half swallowed by the wall, wheels spinning forever.
    const jx = wallX - wallW * 0.2, jy = gapC + gapH / 2 + unit * 0.01;
    const jw = unit * 0.22, jh = unit * 0.08;
    const shake = (noise(f.t * 9, 1) - 0.5) * unit * 0.02 * (0.3 + f.wob);
    ctx.fillStyle = ICE;
    ctx.fillRect(jx - jw + shake, jy - jh, jw, jh * 0.6);
    ctx.fillRect(jx - jw * 0.6 + shake, jy - jh * 1.5, jw * 0.45, jh * 0.55);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = Math.max(1, unit * 0.008);
    for (const wx of [jx - jw * 0.8, jx - jw * 0.25]) {
      const rot = f.t * (8 + 20 * f.heat);
      ctx.beginPath();
      ctx.arc(wx + shake, jy - jh * 0.35, jh * 0.32, rot, rot + TAU * 0.8);
      ctx.stroke();
    }

    // The sub-agents themselves.
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const s = b.s * unit * (1 + 0.25 * f.kick * hash(i));
      const sp = clamp(Math.hypot(b.vx, b.vy) / (unit * 2));
      ctx.fillStyle = sp > 0.3 ? WHITE : i % 3 ? BLUE : ICE;
      ctx.fillRect(b.x - s / 2, b.y - s / 2, s, s);
    }

    // Explosions: rings and blocky shards, no cause given.
    for (const k of booms) {
      const p = k.age / 0.9;
      ctx.strokeStyle = alpha(WHITE, 1 - p);
      ctx.lineWidth = unit * 0.02 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(k.x, k.y, k.r * Math.sqrt(p), 0, TAU);
      ctx.stroke();
      ctx.fillStyle = alpha(ICE, 0.5 * (1 - p));
      ctx.fillRect(k.x - k.r * 0.3 * p, k.y - k.r * 0.3 * p, k.r * 0.6 * p, k.r * 0.6 * p);
    }

    // Floor line, and the stuck-timer ticking up.
    ctx.fillStyle = alpha(BLUE, 0.8);
    ctx.fillRect(0, floor, w, h - floor);
    const fs = unit * 0.07;
    ctx.font = `bold ${fs}px ${MONO}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = alpha(WHITE, 0.85);
    const mm = Math.floor(clock / 60) % 100, ss = Math.floor(clock) % 60;
    ctx.fillText(`${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`, unit * 0.04, unit * 0.04);
    // A term called out every bar, bigger when hot.
    const word = WORDS[Math.floor(f.beat / 4 + f.seed) % WORDS.length];
    ctx.font = `bold ${fs * (0.8 + 0.6 * f.heat)}px ${MONO}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = alpha(ICE, 0.25 + 0.6 * f.kick);
    ctx.fillText(word, unit * 0.04, floor + (h - floor) * 0.5);
    ctx.restore();
  },
};

export default cell;
