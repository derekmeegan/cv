import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, rng } from "../kit";

// MASS SWARMING, by the book. A white orchestrator slab paces the top rail and gives
// one order a bar. Each pours a wave of square-faced sub-agents into a bin that fills
// the frame: they fall, bounce, pile to the brim and jostle. The side walls close in
// with the bass wobble, the floor tosses the pile on every kick drum, and at each new
// order the oldest blocks shrink out of the bin to make room.

const BG = "#020812", BLUE = "#49b6ff", ICE = "#b4f1ff", WHITE = "#ffffff";
const INKS = [BLUE, ICE, WHITE];
// Three sizes of sub-agent: radius as a share of S = sqrt(w * h), and ink.
const KINDS = [{ r: 0.125, ink: 2 }, { r: 0.085, ink: 1 }, { r: 0.062, ink: 0 }];
// The four orders: which kind pours in, how much of the box it adds (as discs), the word.
const WAVES = [
  { kind: 0, q: 0.15, word: "SWARM" },
  { kind: 1, q: 0.14, word: "SWARM IT" },
  { kind: 2, q: 0.13, word: "SWARM HARDER" },
  { kind: 2, q: 0.3, word: "MASS SWARMING" },
];
const MAX = 90;

type Num = Record<"x" | "y" | "px" | "py" | "vx" | "vy" | "jx" | "jy" | "r" | "R" | "a" | "tilt" | "ink" | "id", number>;
type Body = Num & { shrinking: boolean };

let bodies: Body[] = []; // oldest first; r is the size now, R the size when grown
let madeFor = "", rand = rng(25);
let waveKey = 0, lastKick = 0, kicks = 0, made = 0, spawnAcc = 0;

const make = (kind: number, x: number, y: number, S: number): Body => {
  const R = S * KINDS[kind].r * (0.92 + 0.16 * rand());
  const ink = kind === 2 && made % 3 === 2 ? 1 : KINDS[kind].ink; // a third of the small ones are ice
  return { x, y, px: x, py: y, vx: 0, vy: 0, jx: 0, jy: 0, r: R, R, a: 0, tilt: (rand() - 0.5) * 0.3, ink, shrinking: false, id: made++ };
};

// One small step: move, push overlapping discs apart, keep them in the bin, then
// read each speed back from how far the body really got.
const step = (dt: number, S: number, xL: number, xR: number, yF: number, gx: number, gy: number) => {
  const vmax = S * 3, drag = 1 - 0.6 * dt;
  for (const b of bodies) {
    // Fresh blocks pop in; the ones on their way out of the bin shrink away.
    if (b.shrinking) b.r = Math.max(0, b.r - (b.R * dt) / 0.25);
    else if (b.r < b.R) b.r = Math.min(b.R, b.r + (b.R * dt) / 0.2);
    b.vx = clamp((b.vx + gx * dt) * drag, -vmax, vmax); b.vy = clamp((b.vy + gy * dt) * drag, -vmax, vmax);
    b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.jx = b.jy = 0;
  }
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      const p = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const q = bodies[j];
        const m = p.r + q.r, dx = q.x - p.x, dy = q.y - p.y;
        if (dx > m || dx < -m || dy > m || dy < -m) continue;
        const d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 0.001;
        if (d >= m) continue;
        // The bigger one gives way less.
        const nx = dx / d, ny = d2 ? dy / d : 1, over = m - d;
        const wp = (q.r * q.r) / (p.r * p.r + q.r * q.r + 1e-9), wq = 1 - wp;
        p.x -= nx * over * wp; p.y -= ny * over * wp; q.x += nx * over * wq; q.y += ny * over * wq;
        // A fast meeting bounces: noted now, added once the step is solved.
        const vn = ((q.vx - p.vx) * nx + (q.vy - p.vy) * ny) * 0.35;
        if (pass || vn > -S * 0.17) continue;
        p.jx += nx * vn * wp; p.jy += ny * vn * wp; q.jx -= nx * vn * wq; q.jy -= ny * vn * wq;
      }
    }
    for (const b of bodies) {
      if (b.x < xL + b.r) b.x = xL + b.r;
      if (b.x > xR - b.r) b.x = xR - b.r;
      if (b.y > yF - b.r) { b.y = yF - b.r; if (pass === 0 && b.vy > S * 0.5) b.jy -= b.vy * 0.4; }
      if (b.y < -b.R) b.y = -b.R; // pushed out of the top: not far
    }
  }
  for (const b of bodies) { b.vx = (b.x - b.px) / dt + b.jx; b.vy = (b.y - b.py) / dt + b.jy; }
};

// Add a turned rectangle to the path: centre (ox, oy) in the body's own frame.
const quad = (ctx: CanvasRenderingContext2D, b: Body, ox: number, oy: number, hw: number, hh: number) => {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const cx = b.x + ox * c - oy * s, cy = b.y + ox * s + oy * c;
  const ax = hw * c, ay = hw * s, bx = -hh * s, by = hh * c;
  ctx.moveTo(cx - ax - bx, cy - ay - by); ctx.lineTo(cx + ax - bx, cy + ay - by);
  ctx.lineTo(cx + ax + bx, cy + ay + by); ctx.lineTo(cx - ax + bx, cy - ay + by);
  ctx.closePath();
};

const cell: Cell = {
  title: "Yes boss, far too many sub-agents",
  note: "One orchestrator slab orders wave after wave of sub-agents into a bin until it is jammed to the brim.",
  draw(ctx, f) {
    const { w, h } = f, unit = Math.min(w, h), S = Math.sqrt(w * h);
    const heat = clamp(f.heat), wob = clamp(f.wob), kick = clamp(f.kick);
    // One order a bar. T: the share of the box the pile holds, as discs (0.36 to 0.64).
    const wk = Math.floor(f.beat / 4), wave = wk & 3, W = WAVES[wave];
    const T = lerp(0.36, 0.44, heat) + 0.06 * wave + (wave === 3 ? 0.02 : 0);
    const disc = Math.PI / (w * h);
    // The bin: its side walls close in with the wobble; gravity leans with it too.
    const th = unit * 0.028, yF = h - S * 0.03;
    const sq = w * (0.02 + wob * (0.03 + 0.04 * heat));
    const gy = S * (4.5 + 3.5 * heat), gx = gy * (wob - 0.5) * (0.5 + 0.4 * heat);
    // The orchestrator: a wide slab pacing the rail, dipping on the kick drum.
    const bw = Math.min(unit * 0.7, w * 0.62), bh = unit * 0.24;
    const bx = w / 2 + (w / 2 - bw / 2 - w * 0.09) * Math.sin((f.beat * TAU) / 8);
    const by = th + bh / 2 + kick * unit * 0.03;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      // A new box: drop a mixed pile in place, each body where it would come to rest.
      madeFor = key; bodies = []; rand = rng(f.seed + 25);
      made = 0; waveKey = wk; spawnAcc = 0; lastKick = kick;
      for (let i = 0, area = 0; area < T && i < MAX; i++) {
        const b = make(i % 8 === 0 ? 0 : i % 8 === 3 || i % 8 === 6 ? 1 : 2, 0, 0, S);
        let best = -1e9;
        for (let go = 0; go < 10; go++) {
          const x = lerp(w * 0.05 + b.R, w * 0.95 - b.R, rand());
          let y = yF - b.R;
          for (const q of bodies) {
            const dx = x - q.x, m = b.R + q.R;
            if (dx < m && dx > -m) y = Math.min(y, q.y - Math.sqrt(m * m - dx * dx));
          }
          if (y > best) { best = y; b.x = x; b.y = y; }
        }
        b.a = b.tilt; area += b.R * b.R * disc; bodies.push(b);
      }
    }
    let area = 0;
    for (const b of bodies) if (!b.shrinking) area += b.R * b.R * disc;
    // A new order: the oldest blocks shrink out of the bin to make room (the big white ones only on SWARM).
    if (wk !== waveKey) {
      waveKey = wk;
      const keep = Math.max(0.24, T - W.q);
      for (const b of bodies) {
        if (area <= keep) break;
        if (!b.shrinking && (wave === 0 || b.ink !== 2)) { b.shrinking = true; area -= b.R * b.R * disc; }
      }
    }
    // The wave pours out of the orchestrator's mouth until the pile is at T.
    const kindA = Math.PI * KINDS[W.kind].r * KINDS[W.kind].r, every = (0.7 * kindA) / W.q;
    const pouring = area + kindA * 0.5 < T;
    spawnAcc = Math.min(spawnAcc + f.dt, pouring ? 1 : every);
    while (spawnAcc >= every && area + kindA * 0.5 < T && bodies.length < MAX) {
      spawnAcc -= every;
      const b = make(W.kind, bx + (rand() - 0.5) * bw * 0.6, by + bh * 0.5, S);
      b.r = b.R * 0.5; b.vx = (rand() - 0.5) * S * 1.2; b.vy = S * 0.7; b.a = (rand() - 0.5) * 3;
      area += b.R * b.R * disc; bodies.push(b);
    }
    // The kick drum: the floor tosses the whole pile up and slides it, left then right.
    if (kick > lastKick + 0.3) {
      kicks++;
      for (const b of bodies) {
        b.vy -= S * (0.45 + 0.55 * heat) * (0.5 + hash(b.id + kicks * 977));
        b.vx += (kicks % 2 ? 1 : -1) * S * (0.15 + 0.5 * heat);
      }
    }
    lastKick = kick;
    const steps = clamp(Math.ceil(f.dt * 120), 1, 8);
    for (let i = 0; i < steps; i++) step(f.dt / steps, S, sq, w - sq, yF, gx, gy);
    bodies = bodies.filter((b) => b.r > b.R * 0.12);
    // They stand to attention, lean the way they slide, and all sway with the wobble.
    const sway = (wob - 0.5) * (0.3 + 0.4 * heat);
    for (const b of bodies) b.a += (b.tilt + sway + clamp((b.vx / S) * 0.4, -0.5, 0.5) - b.a) * clamp(f.dt * 7);

    ctx.save();
    ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
    // The standing order on the back wall, big: the pile buries it as it obeys.
    const one = (w * 0.8) / (W.word.length * 0.6) >= h * 0.16;
    const lines = one ? [W.word] : W.word.split(" ");
    const longest = Math.max(...lines.map((s) => s.length));
    const pop = clamp(1 - (f.beat - wk * 4) / 0.75);
    const fs = Math.min(h * 0.2, (w * 0.8) / (longest * 0.6)) * (1 + 0.05 * kick + 0.12 * pop);
    ctx.font = `bold ${fs}px ${MONO}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = kick > 0.5 || pop > 0.5 ? ICE : BLUE;
    lines.forEach((s, i) => ctx.fillText(s, w / 2, th + bh + unit * 0.05 + fs * (i + 0.5)));
    // Side walls: solid blue slabs with an ice plate on the face. Then the floor.
    ctx.fillStyle = alpha(BLUE, 0.8);
    ctx.fillRect(0, 0, sq, yF); ctx.fillRect(w - sq, 0, sq, yF);
    ctx.fillStyle = ICE;
    ctx.fillRect(Math.max(0, sq - th), 0, Math.min(th, sq), yF); ctx.fillRect(w - sq, 0, Math.min(th, sq), yF);
    ctx.fillStyle = kick > 0.5 ? WHITE : ICE; ctx.fillRect(0, yF, w, h - yF);
    // Sub-agents: squares, blue at the back, big and white on top; mouths open with the wobble.
    ctx.strokeStyle = BG; ctx.lineWidth = unit * 0.013;
    const grow = 0.84 * (1 + 0.1 * kick);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (const b of bodies) if (b.ink === k) quad(ctx, b, 0, 0, b.r * grow, b.r * grow);
      ctx.fillStyle = INKS[k]; ctx.fill();
      if (k < 2 && kick > 0.05) { ctx.fillStyle = alpha(WHITE, 0.55 * kick); ctx.fill(); } // kick flash
      ctx.stroke();
      ctx.beginPath();
      for (const b of bodies) {
        if (b.ink !== k) continue;
        const e = b.r * grow;
        quad(ctx, b, -e * 0.42, -e * 0.25, e * 0.22, e * 0.22);
        quad(ctx, b, e * 0.42, -e * 0.25, e * 0.22, e * 0.22);
        quad(ctx, b, 0, e * 0.44, e * 0.42, e * (0.12 + 0.2 * wob));
      }
      ctx.fillStyle = BG; ctx.fill();
    }
    // The rail and the orchestrator hung from it: a white slab, its mouth a chute.
    ctx.fillStyle = ICE; ctx.fillRect(0, 0, w, th);
    ctx.fillRect(bx - bw * 0.3 - th / 2, 0, th, by); ctx.fillRect(bx + bw * 0.3 - th / 2, 0, th, by);
    ctx.translate(bx, by); ctx.rotate((wob - 0.5) * 0.12); ctx.scale(1 + 0.1 * kick, 1 + 0.1 * kick);
    ctx.fillStyle = WHITE; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.lineWidth = unit * 0.016; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = BG;
    const mouth = bh * (pouring ? 0.44 : 0.12 + 0.16 * wob);
    ctx.fillRect(-bw * 0.36, -bh * 0.32, bw * 0.2, bh * 0.22); ctx.fillRect(bw * 0.16, -bh * 0.32, bw * 0.2, bh * 0.22);
    ctx.fillRect(-bw * 0.25, bh / 2 - mouth, bw * 0.5, mouth);
    ctx.restore();
  },
};

export default cell;
