import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, rng } from "../kit";

// A block of a car has driven into a wall and will not come out. The flock
// was told to follow the car, so it does: it queues up behind it and pushes.
// On every kick something blows up for no reason and scatters them. They
// come straight back. Nobody told them to stop.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const INKS = [LIME, CYAN, PINK];
const N = 96;

interface Boid { x: number; y: number; vx: number; vy: number; ink: number }
interface Blast { x: number; y: number; age: number; pow: number; ink: number }

let boids: Boid[] = [];
let blasts: Blast[] = [];
let madeFor = "";
let lastKick = 0, kicks = 0;
// Where the wall and the car are now (they drift to a new place each bar).
let wallX = 0, carY = 0;

const cell: Cell = {
  title: "Fifteen Minutes In The Wall",
  note: "A flock told to follow the car follows it into the wall; unexplained blasts scatter it on every kick.",
  draw(ctx, f) {
    const { w, h, dt, kick, heat, wob } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(f.beat / 4);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed + 60);
      boids = Array.from({ length: N }, (_, i) => ({
        x: next() * w, y: next() * h,
        vx: (next() - 0.3) * unit * 0.3, vy: (next() - 0.5) * unit * 0.3,
        ink: i % 7 === 0 ? 2 : i % 2,
      }));
      blasts = [];
      wallX = w * 0.66;
      carY = h * 0.5;
    }

    // The wall and the car move to a new spot every bar.
    const ease = clamp(dt * 3);
    wallX = lerp(wallX, w * (0.56 + 0.26 * hash(bar * 3 + 1)), ease);
    carY = lerp(carY, h * (0.28 + 0.44 * hash(bar * 5 + 2)), ease);
    const wallT = unit * (0.09 + 0.03 * kick);
    const face = wallX - wallT / 2;
    const carL = unit * 0.26;
    // The car rams forward on the kick and gets nowhere.
    const carX = face - carL * (0.55 - 0.12 * kick) + (hash(kicks) - 0.5) * unit * 0.02 * heat;

    // A new kick: a blast somewhere, and more of them the hotter it is.
    if (kick > lastKick + 0.25) {
      kicks++;
      const many = 1 + Math.floor(heat * 2.6 * hash(kicks * 11));
      for (let i = 0; i < many; i++) {
        const k = kicks * 17 + i * 31;
        blasts.push({
          x: w * hash(k), y: h * hash(k + 5), age: 0,
          pow: 0.5 + heat * (0.6 + hash(k + 9)), ink: (kicks + i) % 3,
        });
      }
      if (blasts.length > 8) blasts.splice(0, blasts.length - 8);
    }
    lastKick = kick;
    for (const b of blasts) b.age += dt / 0.7;
    blasts = blasts.filter((b) => b.age < 1);

    // The flock: separation, alignment, cohesion, obedience, and the blasts.
    const live = Math.round(N * (0.4 + 0.6 * heat));
    const R = unit * 0.13;
    const top = unit * (0.22 + 0.5 * heat + 0.25 * kick);
    for (let i = 0; i < live; i++) {
      const a = boids[i];
      let cx = 0, cy = 0, avx = 0, avy = 0, sx = 0, sy = 0, n = 0;
      for (let j = 0; j < live; j++) {
        if (j === i) continue;
        const o = boids[j];
        const dx = o.x - a.x, dy = o.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > R * R || d2 === 0) continue;
        n++;
        cx += dx; cy += dy; avx += o.vx; avy += o.vy;
        const push = (R * R) / (d2 + R * R * 0.02);
        sx -= (dx / R) * push; sy -= (dy / R) * push;
      }
      let ax = 0, ay = 0;
      if (n) {
        ax += (cx / n) * 1.2 + (avx / n - a.vx) * 1.5 + sx * unit * 0.045;
        ay += (cy / n) * 1.2 + (avy / n - a.vy) * 1.5 + sy * unit * 0.045;
      }
      // Obedience: left of the wall, go to the back of the car. Right of it,
      // keep walking until the world wraps you round to try again.
      if (a.x < wallX) {
        const dx = carX - carL * 0.5 - a.x, dy = carY - a.y;
        const d = Math.hypot(dx, dy) + unit * 0.02;
        ax += (dx / d) * unit * 1.5; ay += (dy / d) * unit * 1.5;
      } else ax += unit * 1.2;
      // What breaks the flock.
      for (const b of blasts) {
        const dx = a.x - b.x, dy = a.y - b.y;
        const d = Math.hypot(dx, dy) + 1;
        const reach = unit * 0.45 * b.pow;
        if (d < reach) {
          const k = (1 - d / reach) * (1 - b.age) * unit * 26 * b.pow;
          ax += (dx / d) * k; ay += (dy / d) * k;
        }
      }
      a.vx += ax * dt; a.vy += ay * dt;
      const sp = Math.hypot(a.vx, a.vy) + 1e-6;
      const cap = top * (blasts.length ? 2.2 : 1);
      if (sp > cap) { a.vx *= cap / sp; a.vy *= cap / sp; }
      const wasLeft = a.x < wallX;
      a.x += a.vx * dt; a.y += a.vy * dt;
      // The wall is solid from the left; the flock presses on it anyway.
      if (wasLeft && a.x > face) { a.x = face; a.vx = -Math.abs(a.vx) * 0.5; }
      if (a.x > w) a.x -= w; else if (a.x < 0) a.x = 0;
      a.y = ((a.y % h) + h) % h;
    }

    ctx.save();
    // Trails get longer as it heats up.
    ctx.fillStyle = alpha(DARK, 0.42 - 0.26 * heat);
    ctx.fillRect(0, 0, w, h);

    // A term in the dark behind it all, when there is room.
    if (unit > 140 && heat > 0.25) {
      ctx.fillStyle = alpha(INKS[bar % 3], 0.05 + 0.16 * kick * heat);
      ctx.font = `700 ${unit * 0.13}px ${MONO}`;
      ctx.textBaseline = "middle";
      ctx.fillText(bar % 2 ? "IS IT FIXED" : "CARS", unit * 0.04, h * (0.15 + 0.7 * hash(bar + 40)));
    }

    // The blasts: a ring, and square shards thrown out of it.
    ctx.lineWidth = Math.max(1, unit * 0.012);
    for (const b of blasts) {
      const r = unit * 0.45 * b.pow * (1 - (1 - b.age) ** 3);
      ctx.strokeStyle = alpha(INKS[b.ink], 0.9 * (1 - b.age));
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, TAU);
      const s = unit * 0.03 * (1 - b.age);
      for (let i = 0; i < 9; i++) {
        const ang = hash(i + b.ink * 13 + Math.round(b.x)) * TAU;
        const far = r * (0.5 + 0.9 * hash(i * 7 + Math.round(b.y)));
        ctx.rect(b.x + Math.cos(ang) * far - s / 2, b.y + Math.sin(ang) * far - s / 2, s, s);
      }
      ctx.stroke();
    }

    // The car: my own block of a thing, nose first, wheels still turning.
    ctx.save();
    ctx.translate(carX, carY);
    ctx.rotate((wob - 0.5) * 0.16 + (hash(kicks + 3) - 0.5) * 0.3 * heat * kick);
    ctx.fillStyle = PINK;
    ctx.fillRect(-carL / 2, -carL * 0.14, carL, carL * 0.26);
    ctx.fillRect(-carL * 0.3, -carL * 0.34, carL * 0.42, carL * 0.22);
    ctx.fillStyle = DARK;
    ctx.fillRect(-carL * 0.24, -carL * 0.29, carL * 0.3, carL * 0.12);
    for (const side of [-0.3, 0.3]) {
      ctx.save();
      ctx.translate(carL * side, carL * 0.14);
      ctx.rotate(f.t * (4 + 14 * heat) + side);
      const s = carL * (0.2 + 0.05 * kick);
      ctx.fillStyle = CYAN;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
    ctx.restore();

    // The wall: a stack of blocks that swallows the nose and flashes on the kick.
    const rows = 9;
    const bh = h / rows;
    ctx.fillStyle = alpha(DARK, 0.92);
    ctx.fillRect(face, 0, wallT, h);
    ctx.fillStyle = alpha(LIME, 0.12 + 0.5 * kick);
    ctx.fillRect(face, 0, wallT, h);
    ctx.strokeStyle = LIME;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const shake = (hash(r + kicks * 13) - 0.5) * unit * 0.05 * heat * kick;
      ctx.rect(face + shake, r * bh, wallT, bh);
    }
    ctx.stroke();

    // The flock, one path for each ink; they swell on the kick.
    const size = Math.max(1.3, unit * 0.02 * (1 + 0.9 * kick));
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = INKS[c];
      ctx.beginPath();
      for (let i = 0; i < live; i++) {
        const a = boids[i];
        if (a.ink !== c) continue;
        const sp = Math.hypot(a.vx, a.vy) + 1e-6;
        const ux = a.vx / sp, uy = a.vy / sp;
        ctx.moveTo(a.x + ux * size * 1.6, a.y + uy * size * 1.6);
        ctx.lineTo(a.x - ux * size - uy * size, a.y - uy * size + ux * size);
        ctx.lineTo(a.x - ux * size + uy * size, a.y - uy * size - ux * size);
        ctx.closePath();
      }
      ctx.fill();
    }

    // Fifteen ticks along the bottom: the minutes it has been stuck.
    const done = Math.floor(((f.beat / 16) % 1) * 16);
    const tw = w / 15;
    ctx.fillStyle = alpha(CYAN, 0.85);
    ctx.beginPath();
    for (let i = 0; i < Math.min(done, 15); i++) ctx.rect(i * tw + tw * 0.2, h - unit * 0.03, tw * 0.6, unit * 0.018);
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
