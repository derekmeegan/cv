import { type Cell, SANS, TAU, alpha, clamp, hash, rng } from "../kit";

// One shared stack of studded bricks on a diamond grid: every worker piles
// onto the same file at once, nobody saves a version, and every two bars a
// conflict knocks a swathe of it flat. Red cables chain the tallest towers
// together (MULTI-PC) instead of anyone using git.

const BG = "#0d0d0d";
const INKS = ["#ffd400", "#ff3b30", "#ffffff"];
const MAX_BRICKS = 56;
const MAX_DEBRIS = 30;

interface Brick { ink: number; drop: number } // drop: fall-in offset, in brick heights
interface Bit { x: number; y: number; vx: number; vy: number; ink: number; life: number }

let cols: Brick[][] = [];
let debris: Bit[] = [];
let n = 0;
let madeFor = "";
let rand = rng(41);
let spawnDebt = 0;
let lastClash = -1;
let flash = 0;
let flashWord = "USE GIT";

// A palette ink darkened toward the background, for the shaded sides.
const shade = (hex: string, k: number) => {
  const v = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(13 + (((v >> s) & 255) - 13) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};

const cell: Cell = {
  title: "USE GIT (MULTI-PC instead)",
  note: "Everyone stacks bricks on one file, no versions saved; a conflict flattens it and the PCs get chained.",
  draw(ctx, f) {
    const { w, h } = f;
    const want = 4 + Math.round(f.heat * 2); // more grid the hotter it gets
    const key = `${Math.round(w)}x${Math.round(h)}:${want}`;
    if (key !== madeFor) {
      madeFor = key;
      n = want;
      rand = rng(f.seed * 7 + n);
      cols = Array.from({ length: n * n }, () => []);
      debris = [];
    }

    // Isometric frame: the wobble opens and closes the diamond and stretches bricks.
    const sq = 0.38 + 0.3 * f.wob;
    const a = Math.min(w / (2 * n + 1.2), h / (n * 2 * sq + 5));
    const bh = a * (0.55 + 0.5 * f.wob);
    const cx = w / 2;
    const cy = h * 0.42 + a * sq * 0.6 - (n - 1) * a * sq * 0.5 + bh * 2.4;
    const bend = f.wob * a * 0.6; // rows sway sideways with the bass
    const at = (i: number, j: number) => ({
      x: cx + (i - j) * a + Math.sin((i + j) * 0.9 + f.beat * 0.5) * bend,
      y: cy + (i + j) * a * sq,
    });

    // Overeager spawning: always more bricks than anyone asked for.
    let total = 0;
    for (const c of cols) total += c.length;
    spawnDebt += f.dt * (1.5 + 14 * f.heat) * (1 + f.kick);
    const cap = 3 + Math.round(f.heat * 5);
    while (spawnDebt > 1) {
      spawnDebt -= 1;
      // Everyone aims at the same file: bias toward the middle column.
      const mid = (n >> 1) * n + (n >> 1);
      const k = rand() < 0.35 ? mid : Math.floor(rand() * cols.length);
      if (total < MAX_BRICKS && cols[k].length < cap + (k === mid ? 3 : 0)) {
        cols[k].push({ ink: Math.floor(rand() * 3), drop: 4 + rand() * 4 });
        total++;
      }
    }

    // Every two bars: a conflict, swept in a different shape each time.
    const clash = Math.floor(f.beat / 8);
    if (clash !== lastClash) {
      lastClash = clash;
      const mode = Math.floor(hash(clash * 31 + f.seed) * 4);
      const pivot = hash(clash * 17) * n;
      flash = 1;
      flashWord = ["USE GIT", "MULTI-PC", "IS IT FIXED", "OVERCOOKED"][mode];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const hit = mode === 0 ? i < pivot : mode === 1 ? j >= pivot
            : mode === 2 ? Math.abs(i - j) < 1.5 : (i + j) % 2 === 0;
          if (!hit) continue;
          const col = cols[i * n + j];
          const p = at(i, j);
          col.forEach((b, lv) => {
            if (debris.length >= MAX_DEBRIS) return;
            const dir = (i - j) * 0.6 + (rand() - 0.5) * 3;
            debris.push({ x: p.x, y: p.y - (lv + 1) * bh, vx: dir * a * 2,
              vy: -a * (2 + rand() * 4), ink: b.ink, life: 1 });
          });
          col.length = 0;
        }
    }
    flash = Math.max(0, flash - f.dt * 1.6);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // The floor: the diamond grid itself, faint.
    ctx.strokeStyle = alpha(INKS[2], 0.08 + 0.12 * f.wob);
    ctx.lineWidth = Math.max(1, a * 0.03);
    ctx.beginPath();
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const p = at(i, j);
        const d = a * sq;
        ctx.moveTo(p.x, p.y - d); ctx.lineTo(p.x + a, p.y);
        ctx.lineTo(p.x, p.y + d); ctx.lineTo(p.x - a, p.y); ctx.closePath();
      }
    ctx.stroke();

    // Bricks, back to front, bottom to top.
    const r = a * 0.92;
    const d = a * sq * 0.92;
    const tops: { x: number; y: number; hgt: number }[] = [];
    for (let s = 0; s <= 2 * (n - 1); s++)
      for (let i = 0; i < n; i++) {
        const j = s - i;
        if (j < 0 || j >= n) continue;
        const col = cols[i * n + j];
        const p = at(i, j);
        col.forEach((b, lv) => {
          b.drop = Math.max(0, b.drop - f.dt * 14);
          const yb = p.y - lv * bh - b.drop * bh; // bottom-centre of this brick
          const yt = yb - bh;
          const ink = INKS[b.ink];
          ctx.fillStyle = shade(ink, 0.55);
          ctx.beginPath();
          ctx.moveTo(p.x - r, yt); ctx.lineTo(p.x, yt + d);
          ctx.lineTo(p.x, yb + d); ctx.lineTo(p.x - r, yb); ctx.fill();
          ctx.fillStyle = shade(ink, 0.32);
          ctx.beginPath();
          ctx.moveTo(p.x + r, yt); ctx.lineTo(p.x, yt + d);
          ctx.lineTo(p.x, yb + d); ctx.lineTo(p.x + r, yb); ctx.fill();
          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.moveTo(p.x, yt - d); ctx.lineTo(p.x + r, yt);
          ctx.lineTo(p.x, yt + d); ctx.lineTo(p.x - r, yt); ctx.fill();
          // The stud: a short cylinder that pops on the kick.
          const sh = bh * (0.18 + 0.25 * f.kick);
          ctx.fillStyle = shade(ink, 0.6);
          ctx.beginPath();
          ctx.ellipse(p.x, yt, r * 0.36, d * 0.36, 0, 0, TAU);
          ctx.rect(p.x - r * 0.36, yt - sh, r * 0.72, sh);
          ctx.fill();
          ctx.fillStyle = shade(ink, 1.1 - 0.2 * f.wob);
          ctx.beginPath();
          ctx.ellipse(p.x, yt - sh, r * 0.36, d * 0.36, 0, 0, TAU);
          ctx.fill();
        });
        if (col.length > 1) tops.push({ x: p.x, y: p.y - col.length * bh - d, hgt: col.length });
      }

    // MULTI-PC: sagging red cables daisy-chaining the tallest towers.
    tops.sort((u, v) => v.hgt - u.hgt);
    const links = Math.min(tops.length, 2 + Math.round(f.heat * 5));
    ctx.strokeStyle = alpha(INKS[1], 0.55 + 0.45 * f.kick);
    ctx.lineWidth = Math.max(1, a * (0.05 + 0.05 * f.wob));
    ctx.beginPath();
    for (let k = 1; k < links; k++) {
      const u = tops[k - 1], v = tops[k];
      ctx.moveTo(u.x, u.y);
      ctx.quadraticCurveTo((u.x + v.x) / 2, Math.max(u.y, v.y) + a * (0.5 + 2.5 * f.wob), v.x, v.y);
    }
    ctx.stroke();

    // Knocked-off bricks tumbling away under gravity.
    for (let k = debris.length - 1; k >= 0; k--) {
      const q = debris[k];
      q.vy += a * 22 * f.dt;
      q.x += q.vx * f.dt; q.y += q.vy * f.dt;
      q.life -= f.dt * 0.9;
      if (q.life <= 0 || q.y > h + a) { debris.splice(k, 1); continue; }
      ctx.fillStyle = alpha(INKS[q.ink], q.life);
      const s = r * 0.7;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - s * sq); ctx.lineTo(q.x + s, q.y);
      ctx.lineTo(q.x, q.y + s * sq); ctx.lineTo(q.x - s, q.y); ctx.fill();
    }

    // The flash word from the last conflict, slammed across the box.
    if (flash > 0) {
      const size = Math.min(w / (flashWord.length * 0.62), h * 0.22) * (1 + 0.15 * f.wob);
      ctx.font = `900 ${size}px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(clash % 2 ? INKS[0] : INKS[1], clamp(flash * (0.4 + f.heat)));
      ctx.fillText(flashWord, w / 2 + (hash(clash) - 0.5) * a * f.heat, h * 0.5);
    }
    ctx.restore();
  },
};

export default cell;
