import { type Cell, SANS, MONO, alpha, clamp, hash, noise } from "../kit";

// SWARM is typed once, then copies itself across an isometric floor until it
// is only texture, while studded bricks rain onto the diamond grid, stack far
// higher than anyone asked, and get knocked flat at the end of every phrase.

const BG = "#0d0d0d";
const INKS = ["#ffd400", "#ff3b30", "#ffffff"];
const CMDS = ["SWARM", "SWARM IT", "SWARM IT HARD", "SWARM HARDER", "MASS SWARMING", "MEGA SWARM"];
const FLOOR = ["SWARM", "SWARM", "SWARMS", "SWARM", "MEGA SWARM", "AGENT SWARM"];

/** An ink mixed toward the background: an opaque tint (k=1 full ink). */
const tint = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (c: number) => Math.round(13 + (c - 13) * k);
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
// Top, left, right shades of each ink.
const SHADES = INKS.map((c) => [tint(c, 1), tint(c, 0.62), tint(c, 0.36)]);

interface Brick { i: number; j: number; lvl: number; ink: number; at: number; vx: number; vy: number; top: boolean }

let bricks: Brick[] = [];
let builtFor = "";
let N = 5;
let HMAX = 4;

const cell: Cell = {
  title: "SWARM (x every brick available)",
  note: "One command, typed once, copied until it is floor texture; the sub-agents stack bricks nobody ordered.",
  draw(ctx, f) {
    const { w, h, heat, wob, kick } = f;
    // A phrase is 8 beats; the last stretch of it is the knock-down.
    const cyc = Math.floor(f.beat / 8);
    const p = f.beat / 8 - cyc;

    // New columns every phrase (and on resize): more, smaller, at the drop.
    const key = `${cyc}|${Math.round(w)}x${Math.round(h)}`;
    if (key !== builtFor) {
      builtFor = key;
      N = 5 + Math.round(clamp(heat) * 2 + hash(cyc * 7) * 0.9);
      HMAX = Math.floor(150 / (N * N)) + 1;
      bricks = [];
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          // Height from noise, plus the odd tower built out of sheer enthusiasm.
          let hgt = Math.floor(noise(i * 0.55, j * 0.55, cyc * 1.7) * (HMAX + 1.4));
          if (hash(i * 31 + j * 17 + cyc * 101) > 0.9) hgt += 3;
          for (let l = 0; l < hgt; l++) {
            const r = hash(i * 13 + j * 29 + l * 7 + cyc * 53);
            bricks.push({
              i, j, lvl: l, ink: Math.floor(r * 3), top: l === hgt - 1,
              at: (l + hash(i * 3 + j * 5 + cyc)) / (HMAX + 4),
              vx: hash(r * 1e6) * 2 - 1, vy: 0.5 + hash(r * 2e6),
            });
          }
        }
      }
      // Painter's order: back rows first, low bricks first.
      bricks.sort((a, b) => a.i + a.j - (b.i + b.j) || a.lvl - b.lvl);
    }

    // Geometry, all from the box. The grid opens and closes with the wobble.
    const sp = 1 + wob * (0.2 + 0.25 * heat);
    const tw = Math.min((w * 0.7) / N, (h * 0.82) / (N * 0.68 + (HMAX + 3) * 0.38));
    const th = tw * 0.5;
    const bh = th * (0.78 - wob * 0.22);
    const c = N / 2;
    const ox = w / 2;
    const oy = h * 0.94 - N * th * 0.68 - kick * heat * th * 0.25;
    const sx = (i: number, j: number) => ox + (i - j) * (tw / 2) * sp;
    const sy = (i: number, j: number) => oy + (i + j - 2 * c) * (th / 2) * sp;
    let ops = 0;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ops++;

    // The floor: SWARM, then 4, 16, 64 of it, laid flat on the diamond grid.
    ctx.save();
    const S = 100;
    ctx.translate(sx(0, 0), sy(0, 0));
    ctx.transform((tw / 2 / S) * sp, (th / 2 / S) * sp, (-tw / 2 / S) * sp, (th / 2 / S) * sp, 0, 0);
    const L = Math.min(Math.floor(p * 4.2) + (heat > 0.6 ? 1 : 0), 3);
    const k = 1 << L;
    const cs = (N * S) / k;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${cs / 3.4}px ${SANS}`;
    for (let a = 0; a < k; a++) {
      for (let b = 0; b < k; b++) {
        const hh = hash(a * 11 + b * 37 + cyc * 3 + L);
        ctx.save();
        ctx.translate((a + 0.5) * cs, (b + 0.5) * cs);
        if ((a + b + cyc) % 2) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = alpha(INKS[Math.floor(hh * 3)], 0.18 + 0.35 * heat + 0.2 * wob);
        ctx.fillText(L === 0 ? "SWARM" : FLOOR[Math.floor(hh * 6)], 0, 0);
        ctx.restore();
        ops++;
      }
    }
    ctx.restore();

    // One brick: top diamond, left face with a stud, right face.
    const quad = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy);
      ctx.closePath();
    };
    const hw = (tw / 2) * 0.94;
    const hth = (th / 2) * 0.94;
    const build = 0.7;
    for (const br of bricks) {
      if (ops > 385) break;
      const due = br.at * build;
      if (p < due) continue;
      // Dropped in from above, landing with a little overshoot.
      const land = clamp((p - due) / 0.07);
      let x = sx(br.i + 0.5, br.j + 0.5);
      let y = sy(br.i + 0.5, br.j + 0.5) - br.lvl * bh - (1 - land) * (1 - land) * h * 0.7;
      // The stack bends with the bass, more the higher it goes.
      x += Math.sin(f.t * 3 + (br.i - br.j) * 0.6) * wob * br.lvl * tw * (0.1 + 0.15 * heat);
      // Knock-down: everything is flung out and falls off the page.
      if (p > 0.74) {
        const q = (p - 0.74) / 0.26;
        x += br.vx * q * tw * (2 + 4 * heat);
        y += q * q * h * 1.6 * br.vy - q * th * 3 * br.vy;
      }
      if (y - bh > h + th) continue;
      const sh = SHADES[br.ink];
      const exposed = br.top || p > 0.74;
      if (exposed) {
        ctx.fillStyle = sh[0];
        quad(x, y - hth, x + hw, y, x, y + hth, x - hw, y);
        ctx.fill(); ops++;
      }
      ctx.fillStyle = sh[1];
      quad(x - hw, y, x, y + hth, x, y + hth + bh, x - hw, y + bh);
      if (exposed) ctx.ellipse(x, y + th * 0.05, tw * 0.15, th * 0.15, 0, 0, Math.PI * 2);
      ctx.fill(); ops++;
      ctx.fillStyle = sh[2];
      quad(x + hw, y, x, y + hth, x, y + hth + bh, x + hw, y + bh);
      ctx.fill(); ops++;
    }

    // The command line, which keeps escalating whether or not anyone asked.
    const u = Math.min(w, h);
    ctx.font = `700 ${u * 0.055}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = alpha(heat > 0.5 && f.beat % 1 < 0.5 ? INKS[1] : INKS[0], 0.6 + 0.4 * kick);
    const n = bricks.filter((b) => b.at * build <= p).length;
    ctx.fillText(`> ${CMDS[cyc % CMDS.length]} x${n}`, u * 0.04, u * 0.04);
    ctx.restore();
  },
};

export default cell;
