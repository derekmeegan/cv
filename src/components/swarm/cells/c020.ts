import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, rng, smooth } from "../kit";

// One baton, a hundred players. Every player copies the baton exactly, but
// only as it looked a little while ago (further rows see it later), so the
// whole orchestra does as it is told and is never together. They flock among
// themselves, the kick blows them off their seats, and each bar a few of
// them go ON STRIKE and break the flock around them.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const ROWS = [16, 22, 28, 34]; // players per arc, front to back: 100
const TERMS = ["CONDUCTOR", "LET HIM COOK", "MAKE NO MISTAKES", "SWARM HARDER", "SWARMS OF AGENTS", "IS IT FIXED"];

interface Player {
  x: number; y: number; vx: number; vy: number;
  sx: number; sy: number; // its seat
  row: number;
  late: number; // how many beats behind the baton it hears
}

let players: Player[] = [];
let madeFor = "";
let lastKick = 0;

// The four corners of a conducting pattern: down, left, right, up.
const CORNERS = [[0, 1], [-1, 0.15], [1, 0.15], [0, -1]];

// Where the baton is told to be on a whole beat: each bar turns, mirrors and
// resizes the pattern, so no two bars are beaten alike.
const corner = (k: number, seed: number) => {
  const bar = Math.floor(k / 4);
  const turn = Math.floor(hash(bar * 13 + seed) * 4);
  const c = CORNERS[(((k + turn) % 4) + 4) % 4];
  const flip = hash(bar * 29 + seed + 5) < 0.5 ? -1 : 1;
  const size = 0.6 + 0.6 * hash(bar * 53 + seed + 9);
  return [c[0] * flip * size, c[1] * size];
};

// Where the tip of the baton is at any beat (so the past is free to look up).
const tipAt = (b: number, f: { w: number; h: number; seed: number }) => {
  const k = Math.floor(b), fr = b - k;
  const e = Math.pow(fr, 2.6); // hangs, then lands on the beat
  const a = corner(k, f.seed), z = corner(k + 1, f.seed);
  return [
    f.w * (0.5 + 0.27 * lerp(a[0], z[0], e)),
    f.h * (0.5 + 0.2 * lerp(a[1], z[1], e) - 0.07 * Math.sin(Math.PI * fr)),
  ];
};

const cell: Cell = {
  title: "Nobody Quite Together",
  note: "A conductor's baton and a hundred obedient agents, each following it exactly, each a little late.",
  draw(ctx, f) {
    const { w, h, heat, kick } = f;
    const unit = Math.min(w, h);
    const px = w / 2, py = h * 0.95; // the podium
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      // Seat everyone in four arcs fanned round the podium.
      madeFor = key;
      const next = rng(f.seed + 20);
      players = [];
      ROWS.forEach((n, row) => {
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (0.06 + 0.88 * ((i + 0.5) / n));
          const r = 0.42 + 0.19 * row;
          const sx = px + Math.cos(a) * r * w * 0.47;
          const sy = py - Math.sin(a) * r * h * 0.88;
          players.push({ x: sx, y: sy, vx: 0, vy: 0, sx, sy, row, late: 0.3 * row + 0.5 * next() });
        }
      });
    }
    const n = players.length;
    const tip = tipAt(f.beat, f);
    const bar = Math.floor(f.beat / 4);
    const hit = kick > lastKick + 0.25; // the kick has just landed
    lastKick = kick;

    // Who is ON STRIKE this bar: more of them the hotter it gets.
    const strikers: number[] = [];
    const out = new Uint8Array(n); // 1 for a striker: quick to ask
    for (let j = 0; j < 1 + Math.floor(heat * 5.5); j++) { strikers.push(Math.floor(hash(bar * 7 + j * 31 + f.seed) * n)); out[strikers[j]] = 1; }

    // How the orchestra is run at this heat.
    const seatPull = lerp(7, 1.2, heat);
    const obey = lerp(0.2, 0.85, heat);
    const crowd = smooth(0.55, 1, heat) * (1 + 2 * f.wob); // obedient to a fault: they mob the baton
    const near = unit * 0.1;
    const scare = unit * (0.14 + 0.1 * heat);
    const far2 = scare * scare; // nothing further off than this matters
    const top = unit * (0.5 + 1.6 * heat);
    const secPerBeat = 60 / 140;

    for (let i = 0; i < n; i++) {
      const p = players[i];
      let ax = 0, ay = 0;
      if (out[i]) {
        // A striker wanders where it likes and takes no direction.
        const a = noise(f.t * 0.6, i * 3.1) * TAU * 3;
        ax = (Math.cos(a) * top * 0.6 - p.vx) * 4;
        ay = (Math.sin(a) * top * 0.6 - p.vy) * 4;
      } else {
        // Obedience: move exactly as the baton moved, `late` beats ago.
        const lag = p.late * (1 + heat);
        const b1 = tipAt(f.beat - lag, f);
        const b0 = tipAt(f.beat - lag - 0.06, f);
        ax += (((b1[0] - b0[0]) / (0.06 * secPerBeat)) * obey - p.vx) * 3.5;
        ay += (((b1[1] - b0[1]) / (0.06 * secPerBeat)) * obey - p.vy) * 3.5;
        ax += (p.sx - p.x) * seatPull + (tip[0] - p.x) * crowd;
        ay += (p.sy - p.y) * seatPull + (tip[1] - p.y) * crowd;
        // The flock: keep apart, go the way the neighbours go, stay with them.
        let cx = 0, cy = 0, mvx = 0, mvy = 0, m = 0;
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          const q = players[j];
          const dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
          if (d2 > far2) continue;
          const d = Math.sqrt(d2) + 0.001;
          if (out[j]) {
            // What breaks it: everyone shies away from a striker.
            if (d < scare) { ax += (dx / d) * (1 - d / scare) * unit * 14; ay += (dy / d) * (1 - d / scare) * unit * 14; }
          } else if (d < near) {
            ax += (dx / d) * (1 - d / near) * unit * 5;
            ay += (dy / d) * (1 - d / near) * unit * 5;
            cx += q.x; cy += q.y; mvx += q.vx; mvy += q.vy; m++;
          }
        }
        if (m > 0) {
          ax += (mvx / m - p.vx) * 1.2 + (cx / m - p.x) * 2 * heat;
          ay += (mvy / m - p.vy) * 1.2 + (cy / m - p.y) * 2 * heat;
        }
      }
      p.vx += ax * f.dt; p.vy += ay * f.dt;
      if (hit) {
        // The downbeat: a pulse outward from the tip of the baton.
        const dx = p.x - tip[0], dy = p.y - tip[1], d = Math.hypot(dx, dy) + 0.001;
        const pulse = (unit * (0.35 + 1.5 * heat)) / (1 + d / (unit * 0.35));
        p.vx += (dx / d) * pulse; p.vy += (dy / d) * pulse;
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > top) { p.vx *= top / sp; p.vy *= top / sp; }
      p.x += p.vx * f.dt; p.y += p.vy * f.dt;
      // Nobody leaves the hall.
      if (p.x < 0 || p.x > w) { p.x = clamp(p.x, 0, w); p.vx *= -0.8; }
      if (p.y < 0 || p.y > h) { p.y = clamp(p.y, 0, h); p.vy *= -0.8; }
    }

    ctx.save();
    // On the kick the whole room lurches toward you, then the dark settles.
    const z = kick * heat * 0.035;
    if (z > 0.002) ctx.drawImage(ctx.canvas, -w * z, -h * z, w * (1 + 2 * z), h * (1 + 2 * z));
    ctx.fillStyle = alpha(DARK, lerp(0.5, 0.16, heat));
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";

    // Tethers: each player's line back to the seat it was given.
    ctx.strokeStyle = alpha(CYAN, 0.1 + 0.15 * heat);
    ctx.lineWidth = Math.max(0.5, unit * 0.002);
    ctx.beginPath();
    for (const p of players) { ctx.moveTo(p.sx, p.sy); ctx.lineTo(p.x, p.y); }
    ctx.stroke();

    // The players: a dash each, as long as it is fast, fatter on the kick.
    const body = unit * (0.014 + 0.012 * kick);
    const inks = [LIME, CYAN, PINK];
    for (let c = 0; c < 3; c++) {
      ctx.strokeStyle = alpha(inks[c], c === 2 ? 1 : 0.55 + 0.45 * Math.max(heat, kick));
      ctx.lineWidth = Math.max(1, body * (c === 2 ? 1.8 : 1));
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const p = players[i];
        if ((out[i] ? 2 : p.row % 2) !== c) continue;
        const len = 0.05 + 0.03 * kick;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * len - body * 0.5, p.y - p.vy * len);
      }
      ctx.stroke();
    }

    // The baton as each row still sees it (late), then the baton itself.
    for (let g = 4; g >= 0; g--) {
      const at = g === 0 ? tip : tipAt(f.beat - g * 0.3 * (1 + heat), f);
      ctx.strokeStyle = alpha(PINK, g === 0 ? 1 : 0.28 - g * 0.05);
      ctx.lineWidth = Math.max(1, unit * (g === 0 ? 0.016 + 0.016 * kick : 0.006));
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(at[0], at[1]); ctx.stroke();
    }
    // The downbeat ring, thrown off the tip and widening as the kick dies.
    ctx.strokeStyle = alpha(PINK, kick);
    ctx.lineWidth = Math.max(1, unit * 0.01 * kick);
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], unit * (0.03 + (1 - kick) * (0.12 + 0.3 * heat)), 0, TAU);
    ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.arc(px, py, unit * (0.035 + 0.02 * kick), 0, TAU);
    ctx.fill();

    // Words, only when there is room: the order of the bar, and the dissent.
    if (unit >= 220) {
      ctx.font = `700 ${unit * 0.03}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = alpha(LIME, 0.5 + 0.5 * kick);
      ctx.fillText(TERMS[Math.floor(hash(bar + f.seed) * TERMS.length)], tip[0], tip[1] - unit * 0.05);
      const s = players[strikers[0]];
      ctx.fillStyle = PINK;
      ctx.fillText("ON STRIKE", clamp(s.x, unit * 0.1, w - unit * 0.1), clamp(s.y - unit * 0.03, unit * 0.04, h));
    }
    ctx.restore();
  },
};

export default cell;
