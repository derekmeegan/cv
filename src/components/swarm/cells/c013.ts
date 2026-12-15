import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, rng } from "../kit";

// A usage dashboard that only goes up. Bars climb, hit the SPEND LIMIT,
// the limit gets raised (the whole chart zooms out), and climbing resumes.
// The bars bend and breathe with the wobble. The new hire labelling it
// does not know the code words yet, so the labels keep guessing.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

// Labels the confused new hire keeps trying on the y-axis.
const GUESSES = ["CREDITS?", "TOKENS?", "USAGE??", "CONTEXT?", "CODE WORDS?", "MEGA COOK?", "SWARM?"];

let values: number[] = [];
let rates: number[] = [];
let limit = 1;
let shownLimit = 1;
let raises = 0;
let raisedAt = -9;
let spent = 0;
let madeFor = "";

const cell: Cell = {
  title: "Spend Limit Raised Again (?)",
  note: "Every meter on the usage dashboard only climbs; the spend limit keeps moving up to meet it.",
  draw(ctx, f) {
    const { w, h } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed + 13);
      values = Array.from({ length: 18 }, () => 0.1 + next() * 0.4);
      rates = Array.from({ length: 18 }, () => 0.05 + next() * 0.25);
      limit = shownLimit = 1;
      raises = 0;
    }

    // Everything only goes up: faster when hot, a shove on each kick.
    const push = f.dt * (0.25 + 2.2 * f.heat) * (1 + f.kick * 1.5);
    let top = 0;
    for (let i = 0; i < values.length; i++) {
      values[i] += rates[i] * push * (0.5 + noise(i, f.t * 0.7));
      top = Math.max(top, values[i]);
    }
    spent += push * 1234.5;
    // A bar touched the line: AUTO-RELOAD, raise the limit yet again.
    if (top > limit) {
      limit *= 1.6 + hash(raises) * 0.8;
      raises++;
      raisedAt = f.t;
    }
    // The scale eases after the limit, overshooting a little.
    shownLimit = lerp(shownLimit, limit, clamp(f.dt * 4));
    const since = f.t - raisedAt;
    const flash = clamp(1 - since * 1.5);

    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // Plot area.
    const px = w * 0.1, py = h * 0.16, pw = w * 0.84, ph = h * 0.72;
    const base = py + ph;

    // Gridlines that are also raised: they slide down as the scale grows.
    ctx.strokeStyle = alpha(INK, 0.12);
    ctx.lineWidth = Math.max(1, u * 0.003);
    const step = shownLimit / 6;
    ctx.beginPath();
    for (let g = 1; g <= 7; g++) {
      const gy = base - ((g * step) / shownLimit) * ph * 0.92;
      ctx.moveTo(px, gy);
      ctx.lineTo(px + pw, gy);
    }
    ctx.stroke();

    // The bars. Width opens and closes with the wobble; tops bend sideways.
    const n = Math.round(lerp(8, values.length, f.heat));
    const slot = pw / n;
    const bw = slot * (0.25 + 0.65 * f.wob);
    for (let i = 0; i < n; i++) {
      const v = values[i] / shownLimit;
      const bh = clamp(v, 0, 1.1) * ph * 0.92;
      const cx = px + slot * (i + 0.5);
      const lean = Math.sin(f.beat * 0.5 * TAU + i * 0.7) * slot * f.wob * (0.4 + f.heat * 1.4);
      const jit = (noise(i * 3, f.t * 6) - 0.5) * u * 0.05 * f.heat;
      ctx.fillStyle = i % 3 === 0 ? RED : i % 3 === 1 ? BLUE : INK;
      ctx.beginPath();
      ctx.moveTo(cx - bw / 2, base);
      // A curved side, bending with the bass.
      ctx.quadraticCurveTo(cx - bw / 2 - lean * 0.2, base - bh * 0.5, cx - bw / 2 + lean, base - bh + jit);
      ctx.lineTo(cx + bw / 2 + lean, base - bh - jit);
      ctx.quadraticCurveTo(cx + bw / 2 - lean * 0.2, base - bh * 0.5, cx + bw / 2, base);
      ctx.closePath();
      ctx.fill();
      // A small up arrow on every bar: this number has never gone down.
      if (u > 120) {
        const ay = base - bh - u * 0.03;
        ctx.beginPath();
        ctx.moveTo(cx + lean - u * 0.008, ay + u * 0.012);
        ctx.lineTo(cx + lean, ay);
        ctx.lineTo(cx + lean + u * 0.008, ay + u * 0.012);
        ctx.strokeStyle = alpha(INK, 0.7);
        ctx.stroke();
      }
    }

    // The SPEND LIMIT line: dashed red, it jumps up when raised.
    const ly = base - (limit / shownLimit) * ph * 0.92;
    ctx.strokeStyle = RED;
    ctx.lineWidth = u * (0.008 + 0.012 * flash);
    ctx.setLineDash([u * 0.03, u * 0.02]);
    ctx.lineDashOffset = -f.t * u * 0.2;
    ctx.beginPath();
    ctx.moveTo(px - w * 0.04, Math.max(py * 0.6, ly));
    ctx.lineTo(px + pw, Math.max(py * 0.6, ly));
    ctx.stroke();
    ctx.setLineDash([]);

    // The dial in the corner: one needle per raise, all of them spinning up.
    const dr = u * 0.13;
    const dx = w - dr * 1.3, dy = py + dr * 0.2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = u * 0.01;
    ctx.beginPath();
    ctx.arc(dx, dy, dr, Math.PI, TAU);
    ctx.stroke();
    const needles = Math.min(12, raises + 1);
    for (let k = 0; k < needles; k++) {
      const a = Math.PI + ((spent / (900 + k * 400)) % 1) * Math.PI + f.wob * 0.3;
      ctx.strokeStyle = k === needles - 1 ? RED : alpha(BLUE, 0.6);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(a) * dr * (1 - k * 0.05), dy + Math.sin(a) * dr * (1 - k * 0.05));
      ctx.stroke();
    }

    // Words, only when there is room to read them.
    if (u > 90) {
      ctx.fillStyle = INK;
      ctx.textBaseline = "top";
      // The counter: credits spent, padded and climbing.
      const fs = u * 0.075;
      ctx.font = `700 ${fs}px ${MONO}`;
      ctx.fillText(String(Math.floor(spent)).padStart(9, "0"), w * 0.04, h * 0.03);
      ctx.font = `700 ${u * 0.035}px ${MONO}`;
      // The y-axis label, guessed again every bar.
      const guess = GUESSES[Math.floor(f.beat / 4 + hash(f.seed) * 7) % GUESSES.length];
      ctx.fillStyle = alpha(BLUE, 0.9);
      ctx.fillText(guess, w * 0.04, h * 0.03 + fs * 1.1);
      // The label on the limit line.
      ctx.fillStyle = RED;
      ctx.fillText(`SPEND LIMIT x${raises}`, px, Math.max(py * 0.6, ly) + u * 0.015);
      // AUTO-RELOAD flashes after each raise, shaking.
      if (flash > 0) {
        ctx.font = `900 ${u * (0.08 + 0.06 * flash)}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = alpha(RED, flash);
        const sh = (hash(Math.floor(f.t * 30)) - 0.5) * u * 0.03 * (1 + f.heat * 3);
        ctx.fillText("AUTO-RELOAD", w / 2 + sh, h * 0.5 - sh);
      }
    }
    // The floor of the chart.
    ctx.fillStyle = INK;
    ctx.fillRect(px - w * 0.02, base, pw + w * 0.02, Math.max(1, u * 0.012));
    ctx.restore();
  },
};

export default cell;
