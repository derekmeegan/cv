import { type Cell, MONO, TAU, alpha, clamp, hash } from "../kit";

// A dashboard that tracks how many sub-agents there are. Each panel holds a
// smaller panel, which holds a smaller one, with no floor. We zoom into it
// forever. Every number only goes up. The new hire still labels things wrong.

const BG = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

// Header labels. The new hire is not sure which one is right, so each gets a "?" sometimes.
const TERMS = [
  "SUB-AGENTS", "AGENT SWARM", "OUT THE WAZOO", "MEGA SWARM", "TOKENS",
  "USAGE", "CREDITS", "DEPARTMENTS", "SWARM HARDER", "MASS SWARMING",
  "CODE WORDS", "MEGA COOK", "SPEND LIMIT", "CONTEXT", "IS IT FIXED",
];

// Where the child panel sits inside its parent, as a share of the parent.
const AX = 0.55;
const AY = 0.6;
const CF = 0.38;
// The point that stays put as we zoom in.
const FX = AX / (1 - CF);
const FY = AY / (1 - CF);

let zoom = 0; // generations travelled: whole part = generation, rest = zoom phase

// Big numbers as the counter shows them: plain, then in E notation.
const fmt = (n: number) =>
  n < 1e6 ? String(Math.floor(n)) : `${(n / 10 ** Math.floor(Math.log10(n))).toFixed(1)}E${Math.floor(Math.log10(n))}`;

// One panel, drawn in its own box 0..W by 0..H. L is its generation, age how long it has lived.
function panel(ctx: CanvasRenderingContext2D, W: number, H: number, L: number, age: number, f: { wob: number; heat: number; kick: number; t: number }) {
  const u = Math.min(W, H);
  const lw = Math.max(0.5, u * 0.008);
  ctx.lineWidth = lw;
  // Paper and frame.
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = INK;
  ctx.strokeRect(0, 0, W, H);

  // Header strip: flashes red on the kick once things get hot.
  const hh = H * 0.12;
  const flash = f.kick * f.heat > 0.45 && L % 2 === 0;
  ctx.fillStyle = flash ? RED : INK;
  ctx.fillRect(0, 0, W, hh);
  const big = u > 46;
  if (big) {
    ctx.font = `700 ${hh * 0.6}px ${MONO}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = BG;
    const unsure = hash(L * 13 + Math.floor(f.t * 0.7)) < 0.4 ? "?" : "";
    ctx.fillText(TERMS[L % TERMS.length] + unsure, W * 0.03, hh * 0.55, W * 0.6);
    // The counter: agents spawned so far, doubling every generation.
    const count = 2 ** (L + 3) * (1 + age * 0.7) * (1 + 0.15 * f.wob);
    ctx.textAlign = "right";
    ctx.fillStyle = flash ? BG : RED;
    ctx.fillText(fmt(count), W * 0.97, hh * 0.55, W * 0.34);
    ctx.textAlign = "left";
  }

  // Bar chart: seven bars that only grow; past the top they go red and leave the chart.
  const bx = W * 0.05, bw = W * 0.45, by = H * 0.9, bh = H * 0.68;
  const slot = bw / 7;
  for (let j = 0; j < 7; j++) {
    const v = 0.15 + hash(L * 7 + j) * 0.4 + age * (0.12 + 0.1 * hash(j + L)) + f.wob * 0.35 * (0.5 + f.heat) * hash(j * 3 + 1);
    const hgt = Math.min(1.25, v) * bh;
    ctx.fillStyle = v > 1 ? RED : BLUE;
    ctx.fillRect(bx + j * slot + slot * 0.15, by - hgt, slot * 0.7, hgt);
  }
  // Axis line along the bottom.
  ctx.fillStyle = INK;
  ctx.fillRect(bx, by, bw, lw);

  // Dial: half a circle, red at the end, needle pinned past it and shaking.
  const dx = W * 0.75, dy = H * 0.45, dr = u * 0.2;
  ctx.beginPath();
  ctx.arc(dx, dy, dr, Math.PI, TAU * 0.875);
  ctx.stroke();
  ctx.strokeStyle = RED;
  ctx.lineWidth = lw * 3;
  ctx.beginPath();
  ctx.arc(dx, dy, dr, TAU * 0.875, TAU);
  ctx.stroke();
  const shake = Math.sin(f.t * 40 + L) * 0.08 * (f.heat + f.kick * 0.5);
  const reading = Math.min(1.2, 0.35 + age * 0.2 + f.wob * 0.45) + shake;
  const ang = Math.PI + Math.PI * reading;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw * 1.6;
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + Math.cos(ang) * dr * 1.1, dy + Math.sin(ang) * dr * 1.1);
  ctx.stroke();
  ctx.lineWidth = lw;
}

const cell: Cell = {
  title: "Org Chart (Recursive, Ask HR)",
  note: "Sub-agents out the wazoo: a dashboard of a dashboard of a dashboard, every meter only going up.",
  draw(ctx, f) {
    const { w, h } = f;
    // Dive deeper: slow when quiet, fast at the drop, a shove on every kick.
    zoom += f.dt * (0.12 + 0.55 * f.heat + 0.25 * f.wob + 0.3 * f.kick * f.heat);
    const g = Math.floor(zoom);
    const p = zoom - g;
    const k = (1 / CF) ** p; // the zoom inside one generation

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // From the outermost panel inward, until they are too small to see.
    for (let i = 0; i < 12; i++) {
      const s = k * CF ** i; // panel size as a share of the box
      if (s * Math.min(w, h) < 3) break;
      const L = g + i;
      const age = zoom - L + 6; // older panels have counted further
      // Unit rect of this level, zoomed about the fixed point, then to pixels.
      const x = (FX + (0 - FX) * s) * w;
      const y = (FY + (0 - FY) * s) * h;
      const W = s * w;
      const H = s * h;
      // The wobble bends each panel a little off its parent, more when hot.
      const bend = (f.wob - 0.5) * (0.04 + 0.22 * f.heat) * Math.sin(L * 1.7 + f.beat * 0.25);
      ctx.save();
      ctx.translate(x + W / 2, y + H / 2);
      ctx.rotate(bend);
      ctx.scale(1 + f.wob * 0.06 * f.heat, 1 - f.wob * 0.05 * f.heat);
      ctx.translate(-W / 2, -H / 2);
      panel(ctx, W, H, L, age, f);
      ctx.restore();
    }

    // A faint blue wash on the wobble, as if the screen itself were spawning.
    ctx.fillStyle = alpha(BLUE, clamp(f.wob * f.heat * 0.12));
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  },
};

export default cell;
