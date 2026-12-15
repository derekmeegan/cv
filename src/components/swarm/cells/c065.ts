import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, rng } from "../kit";

// Agents drop into a PC case and pile up. The case walls breathe with the
// bass wobble and squeeze the pile; the fan screams with the heat. When the
// case is full it freezes, smears, and goes black. Then one more agent
// falls anyway, because nobody told it to stop.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";
const MAX = 150;

interface Body {
  x: number; y: number; vx: number; vy: number;
  /** Pressure from neighbours this frame: makes it glow. */
  press: number;
  /** Square or round agent. */
  sq: boolean;
}

let bodies: Body[] = [];
let madeFor = "";
let phase = 0; // 0 cooking, 1 frozen, 2 black
let clock = 0; // seconds in this phase
let owed = 0; // agents waiting to spawn
let fanA = 0; // fan angle
let round = 0; // which crash this is
let next = rng(65);

const reset = () => {
  bodies = [];
  phase = 0;
  clock = 0;
  owed = 0;
  round++;
};

const cell: Cell = {
  title: "Swarm It Until It Dies",
  note: "So many sub-agents the case fills, the fans scream, the frame freezes and the stream goes black.",
  draw(ctx, f) {
    const { w, h, dt } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      next = rng(f.seed * 977 + round);
      reset();
    }
    const r = u * 0.036; // agent radius
    clock += dt;
    fanA += dt * (2 + 30 * f.heat + 10 * f.wob);

    // The case: its walls close in on the bass wobble.
    const half = w * lerp(0.46, lerp(0.36, 0.22, f.heat), f.wob);
    const left = w / 2 - half;
    const right = w / 2 + half;
    const floor = h * 0.96;

    ctx.save();
    if (phase === 1) {
      // Frozen: smear the last frame sideways in slices instead of redrawing.
      const k = Math.min(4, 1 + Math.floor(clock * 4));
      for (let i = 0; i < k; i++) {
        const y0 = hash(i * 31 + Math.floor(clock * 9)) * h;
        const sh = h * (0.05 + 0.2 * hash(i + round));
        const dx = (hash(i * 7 + Math.floor(clock * 13)) - 0.5) * u * 0.2;
        const sy = ctx.canvas.height / h; // canvas pixels per CSS pixel
        ctx.drawImage(ctx.canvas, 0, y0 * sy, ctx.canvas.width, sh * sy, dx, y0, w, sh);
      }
      ctx.fillStyle = alpha(BG, 0.08 + clock * 0.1);
      ctx.fillRect(0, 0, w, h);
      if (clock > 1.4) { phase = 2; clock = 0; bodies = []; }
      ctx.restore();
      return;
    }

    // Trails grow longer the hotter the box runs.
    ctx.fillStyle = phase === 2 ? BG : alpha(BG, lerp(0.85, 0.35, f.heat));
    ctx.fillRect(0, 0, w, h);

    if (phase === 2) {
      // Black. One obedient agent still drops in and bounces.
      if (bodies.length === 0) bodies.push({ x: w / 2, y: -r, vx: 0, vy: 0, press: 0, sq: true });
      const b = bodies[0];
      b.vy += u * 3 * dt;
      b.y += b.vy * dt;
      if (b.y > floor - r) { b.y = floor - r; b.vy *= -0.55; }
      ctx.fillStyle = alpha(BLUE, 0.3 + 0.7 * f.kick);
      ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
      ctx.fillStyle = alpha(ICE, clamp(clock - 0.6));
      ctx.font = `bold ${u * 0.07}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillText("LET HIM COOK", w / 2, h * 0.3);
      if (clock > 2.4) reset();
      ctx.restore();
      return;
    }

    // Spawn: a trickle when quiet, a flood at the drop.
    owed += dt * lerp(3, 45, f.heat) * (1 + f.kick);
    while (owed >= 1 && bodies.length < MAX) {
      owed -= 1;
      bodies.push({
        x: lerp(left + r, right - r, next()), y: -r * (1 + next() * 4),
        vx: (next() - 0.5) * u, vy: 0, press: 0, sq: next() < 0.6,
      });
    }

    // Physics: gravity, a fan gust that bends with the wobble, walls, floor.
    const g = u * lerp(2.2, 4.5, f.heat);
    const gust = Math.sin(f.beat * Math.PI * 0.5) * f.wob * u * 2;
    for (const b of bodies) {
      b.vy += g * dt;
      b.vx += gust * dt * (b.y < h * 0.5 ? 1 : 0.3);
      b.vx *= 1 - 2 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.press *= 0.8;
      if (b.y > floor - r) { b.y = floor - r; b.vy *= -0.3; if (f.kick > 0.9) b.vy -= u * f.heat; }
      if (b.x < left + r) { b.press += b.x < left ? 1 : 0.3; b.x = left + r; b.vx = Math.abs(b.vx) + u * f.wob * 0.5; }
      if (b.x > right - r) { b.press += b.x > right ? 1 : 0.3; b.x = right - r; b.vx = -Math.abs(b.vx) - u * f.wob * 0.5; }
    }
    // Agents shove each other apart.
    const d2 = (r * 2) * (r * 2);
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
        if (dd >= d2 || dd === 0) continue;
        const d = Math.sqrt(dd), push = (r * 2 - d) * 0.5, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rel = (b.vy - a.vy) * ny + (b.vx - a.vx) * nx;
        if (rel < 0) { a.vx += nx * rel * 0.5; a.vy += ny * rel * 0.5; b.vx -= nx * rel * 0.5; b.vy -= ny * rel * 0.5; }
        a.press += 0.15; b.press += 0.15;
      }
    }

    // The case outline, ticking like a stressed chassis.
    ctx.strokeStyle = alpha(BLUE, 0.4 + 0.4 * f.kick);
    ctx.lineWidth = Math.max(1, u * 0.008);
    ctx.strokeRect(left, h * 0.04, right - left, floor - h * 0.04);

    // The fan at the top: blades blur as the heat climbs.
    const fx = w / 2, fy = h * 0.16, fr = u * 0.11;
    ctx.strokeStyle = alpha(ICE, 0.25 + 0.5 * f.heat);
    ctx.lineWidth = Math.max(1, u * 0.012);
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = fanA + (k * TAU) / 5;
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + Math.cos(a + 0.6) * fr, fy + Math.sin(a + 0.6) * fr,
        fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
    }
    ctx.stroke();

    // The pile: blue when idle, ice when pressed, white-hot when crushed.
    let top = floor;
    for (const b of bodies) {
      const p = clamp(b.press * 0.4 + f.heat * 0.2);
      ctx.fillStyle = p > 0.7 ? WHITE : p > 0.35 ? ICE : BLUE;
      const s = r * (0.75 + 0.25 * f.wob) * (1 + 0.15 * f.kick);
      if (b.sq) ctx.fillRect(b.x - s, b.y - s, s * 2, s * 2);
      else { ctx.beginPath(); ctx.arc(b.x, b.y, s, 0, TAU); ctx.fill(); }
      if (b.vy * b.vy < u * u * 0.04 && b.y < top) top = b.y;
    }

    // Heat haze: thermal bands rising off the pile.
    const fill = clamp((floor - top) / (floor - h * 0.1));
    for (let k = 0; k < 6; k++) {
      const y = top - ((clock * u * 0.3 + k * h * 0.12) % (h * 0.7));
      ctx.fillStyle = alpha(ICE, 0.05 * fill * (1 + f.wob));
      ctx.fillRect(left, y, right - left, h * 0.01);
    }

    // The label repeats what the boss keeps asking for.
    const word = ["SWARM IT", "MEGA SWARM", "SWARM HARDER", "OVERCOOKED"][Math.min(3, Math.floor(fill * 4))];
    ctx.font = `bold ${u * lerp(0.06, 0.1, fill)}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillStyle = alpha(WHITE, 0.3 + 0.6 * fill * f.kick);
    ctx.fillText(word, w / 2 + (hash(Math.floor(f.beat * 4)) - 0.5) * u * 0.05 * fill, h * 0.32);

    // Full case or full roster: the machine gives up.
    if ((fill > 0.82 || bodies.length >= MAX) && clock > 3) { phase = 1; clock = 0; }
    ctx.restore();
  },
};

export default cell;
