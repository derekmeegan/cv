import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Two departments, each a spirograph machine: a toothed ring, a gear rolling
// inside it, a pen arm, and a tiny epicycle on the pen. They are ON STRIKE.
// The pens keep pulling their lines back in, and nothing gets finished until
// somebody hands over SCOPE. Day four: the gears stall, sigh, grind on.

const BG = "#0b0614";
const VIO = "#9b5cff";
const PINK = "#ff4fd8";
const INK = "#f2f2f2";

// Ring:gear tooth ratios the departments cycle through, one pair per 8 bars.
const RATIOS = [
  [7, 3], [11, 5], [9, 4], [13, 5], [8, 3], [12, 7], [10, 3], [15, 4],
];

const DEPTS = [
  { name: "GRAPHICS", col: VIO, alt: PINK, dir: 1 },
  { name: "FUNCTIONALITY", col: PINK, alt: VIO, dir: -1 },
];

// Each department's crank angle, kept between frames and moved by dt.
const crank = [0, 0];

// A toothed circle: n teeth, depth as a share of the radius.
function gear(
  ctx: CanvasRenderingContext2D, x: number, y: number, r: number,
  n: number, depth: number, rot: number,
) {
  ctx.beginPath();
  for (let i = 0; i <= n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const rr = r * (i % 2 ? 1 - depth : 1);
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Departments On Strike (No Scope)",
  note: "Two spirograph departments withhold their curves, pulling every line back in until someone gives them SCOPE.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const wide = w >= h;
    ctx.save();

    // Translucent wipe: the half-drawn curves linger like unfinished tickets.
    ctx.fillStyle = alpha(BG, 0.28 + 0.2 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);

    // Where the two machines stand, and how big they may be.
    const R = (wide ? Math.min(w / 4, h / 2) : Math.min(w / 2, h / 4)) * 0.86;
    const bar = Math.floor(f.beat / 32);
    const lw = Math.max(1, unit * 0.004);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let d = 0; d < 2; d++) {
      const dep = DEPTS[d];
      const cx = wide ? w * (d ? 0.75 : 0.25) : w / 2;
      const cy = wide ? h / 2 : h * (d ? 0.75 : 0.25);
      const [nR, nr] = RATIOS[Math.floor(hash(bar * 7 + d * 31 + f.seed) * RATIOS.length)];
      const k = nr / nR;

      // Worn-out drive: noise decides when the crank stalls and sighs.
      const tired = noise(f.t * 0.35, d * 9.1, bar);
      const stall = smooth(0.3, 0.62, tired) * (1 - 0.7 * f.heat);
      const speed = (0.25 + 1.6 * f.heat + 0.9 * f.wob) * (1 - 0.92 * stall);
      crank[d] += dep.dir * speed * f.dt + dep.dir * f.kick * f.dt * 2 * f.heat;
      const th = crank[d];

      // The wobble opens the pen arm out and squeezes it shut.
      const rIn = R * k;
      const arm = rIn * lerp(0.25, 1.35, f.wob) * (1 + 0.15 * Math.sin(f.t * 0.7 + d));
      const span = (R - rIn) / rIn;

      // Outer ring: the department's walls.
      ctx.strokeStyle = alpha(dep.col, 0.25 + 0.35 * f.heat);
      ctx.lineWidth = lw;
      gear(ctx, cx, cy, R * 1.03, nR * 6, 0.04, -th * 0.05);

      // The trace: how much of the curve they agree to draw. Withholding
      // means it breathes back to a stub; heat forces more and more out.
      const strikeBreath = 0.5 + 0.5 * Math.sin(f.beat * TAU / 16 + d * Math.PI);
      const turns = nr * lerp(0.15, 1, clamp(f.heat * 0.9 + (1 - strikeBreath) * 0.45));
      const steps = Math.min(900, Math.floor(60 + turns * 110));
      const jitter = f.heat * f.heat * R * 0.03;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = th - (i / steps) * turns * TAU;
        const bend = 1 + 0.08 * f.wob * Math.sin(t * 3 + f.t);
        const j = jitter * (hash(i + d * 999 + Math.floor(f.beat * 4)) - 0.5);
        const x = cx + ((R - rIn) * Math.cos(t) + arm * Math.cos(span * t)) * bend + j;
        const y = cy + ((R - rIn) * Math.sin(t) - arm * Math.sin(span * t)) * bend - j;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = alpha(dep.col, 0.55 + 0.4 * f.wob);
      ctx.lineWidth = lw * (1.2 + 2.2 * f.wob);
      ctx.stroke();

      // Ghost of the line in the other ink, offset by the kick.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(f.kick * 0.06 * dep.dir);
      ctx.translate(-cx, -cy);
      ctx.strokeStyle = alpha(dep.alt, 0.18 + 0.3 * f.heat);
      ctx.lineWidth = lw * 0.7;
      ctx.stroke();
      ctx.restore();

      // The rolling gear and its pen arm, where the pen is right now.
      const gx = cx + (R - rIn) * Math.cos(th);
      const gy = cy + (R - rIn) * Math.sin(th);
      const px = gx + arm * Math.cos(span * th);
      const py = gy - arm * Math.sin(span * th);
      ctx.strokeStyle = alpha(INK, 0.35 + 0.3 * f.wob);
      ctx.lineWidth = lw;
      gear(ctx, gx, gy, rIn, nr * 4, 0.12, -span * th);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(px, py);
      ctx.stroke();

      // The epicycle on the pen: a sub-agent going round the thing going round.
      const er = R * (0.05 + 0.06 * f.wob);
      const ea = f.t * (3 + 9 * f.heat) * dep.dir;
      ctx.beginPath();
      ctx.arc(px, py, er, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = dep.alt;
      ctx.beginPath();
      ctx.arc(px + Math.cos(ea) * er, py + Math.sin(ea) * er, lw * (1.5 + 2 * f.kick), 0, TAU);
      ctx.fill();

      // Picket letters marching round the ring, backwards, slowly.
      if (unit > 110) {
        const sign = stall > 0.5 ? "ON BREAK " : "ON STRIKE ";
        const label = (sign + dep.name + " · ").repeat(2);
        const fs = R * 0.085;
        ctx.font = `700 ${fs}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = alpha(INK, 0.35 + 0.45 * stall + 0.2 * f.kick);
        const n = label.length;
        const lr = R * 1.14;
        const base = -f.t * 0.04 * dep.dir + d;
        for (let i = 0; i < n; i++) {
          const a = base + (i / n) * TAU;
          ctx.save();
          ctx.translate(cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
          ctx.rotate(a + Math.PI / 2);
          ctx.fillText(label[i], 0, 0);
          ctx.restore();
        }
      }

      // The empty middle where SCOPE should go: a hollow hub.
      ctx.strokeStyle = alpha(INK, 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.05 + 0.04 * f.kick), 0, TAU);
      ctx.stroke();
    }

    // SCOPE: the thing they want, orbiting between them, never arriving.
    const so = f.beat * TAU / 32;
    const sx = w / 2 + Math.cos(so) * (wide ? w * 0.06 : w * 0.3);
    const sy = h / 2 + Math.sin(so * 2) * (wide ? h * 0.35 : h * 0.06);
    const fs2 = unit * (0.07 + 0.04 * f.kick + 0.05 * f.heat);
    ctx.font = `800 ${fs2}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = alpha(INK, 0.55 + 0.45 * f.kick);
    ctx.fillText("SCOPE?", sx, sy);
    ctx.fillStyle = alpha(PINK, 0.4 * f.heat);
    ctx.fillText("SCOPE?", sx + fs2 * 0.06 * f.wob, sy - fs2 * 0.06);

    ctx.restore();
  },
};

export default cell;
