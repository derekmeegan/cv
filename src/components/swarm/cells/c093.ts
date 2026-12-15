import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise } from "../kit";

// A quarterly dashboard run by someone on their first day. Every chart only
// goes up, the dial bends with the bass, and the headline is the agenda item
// of the bar: BOARD MEETING, MASS SWARMING, LET HIM COOK, SWARM HARDER. The
// new hire keeps guessing the agenda item wrong first, and crossing it out.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

const AGENDA = ["BOARD MEETING", "MASS SWARMING", "LET HIM COOK", "SWARM HARDER"];
// Wrong guesses the new hire tries before the right agenda item.
const GUESSES = ["MEGA COOK?", "SWARM IT?", "SUB-AGENTS?", "FAST MODE?", "SCOPE?", "AURA?", "MORSE CODE?"];
const LABELS = ["TOKENS", "CREDITS", "USAGE", "CONTEXT", "SCOPE", "AURA", "CARS", "MAIN"];

const N = 14;
let vals: number[] = [];
let tokens = 0;
let madeFor = "";

const cell: Cell = {
  title: "Quarterly Agenda Dashboard",
  note: "A board meeting as a dashboard where every bar, dial and counter only goes up.",
  draw(ctx, f) {
    const { w, h, wob, kick, heat } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      vals = Array.from({ length: N }, (_, i) => hash(i + f.seed * 31) * 0.8);
    }
    const bar = Math.floor(f.beat / 4); // one musical bar
    const phase = ((bar % 4) + 4) % 4;
    const inBar = f.beat / 4 - bar;
    const pick = Math.floor(hash(bar * 7 + 3) * N); // the one bar left to cook

    ctx.save();
    // Paper, a touch translucent so the bars smear when it is hot.
    ctx.fillStyle = alpha(PAPER, lerp(1, 0.45, heat));
    ctx.fillRect(0, 0, w, h);

    // Grid lines of the chart, wobbling like a bad projector.
    const left = w * 0.06, right = w * 0.94, top = h * 0.2, base = h * 0.86;
    ctx.strokeStyle = alpha(INK, 0.18);
    ctx.lineWidth = Math.max(1, u * 0.003);
    ctx.beginPath();
    for (let g = 0; g <= 5; g++) {
      const y = lerp(base, top, g / 5) + Math.sin(f.t * 3 + g) * wob * u * 0.01 * heat;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();

    // The bars: they only ever go up; at the top they start a new floor.
    const slot = (right - left) / N;
    const lean = (wob - 0.5) * slot * (phase === 1 ? 3.5 : 1.2); // MASS SWARMING: the bars sway as one
    for (let i = 0; i < N; i++) {
      const rate = 0.05 + hash(i * 13 + f.seed) * 0.25;
      const boost = phase === 3 ? 2.5 : phase === 2 && i === pick ? 4 : 1;
      vals[i] += f.dt * rate * boost * (0.3 + heat * 2.2) * (0.6 + wob) + kick * f.dt * heat;
      const floor = Math.floor(vals[i]);
      const part = vals[i] - floor;
      const x0 = left + slot * (i + 0.15);
      const bw = slot * lerp(0.7, 0.35 + 0.5 * wob, 0.8);
      const ht = (base - top) * part;
      // Ink: blue on even floors, red on odd; grey for the rest while one cooks.
      let col = floor % 2 ? RED : BLUE;
      if (phase === 2) col = i === pick ? RED : alpha(INK, 0.15);
      // Last floor, a pale full-height ghost behind.
      if (floor > 0 && phase !== 2) {
        ctx.fillStyle = alpha(floor % 2 ? BLUE : RED, 0.12);
        ctx.fillRect(x0, top, bw, base - top);
      }
      // The bar itself: a quad that bends at the top with the wobble.
      const bend = lean * part * (0.5 + hash(i + bar) * 0.8);
      const jit = noise(i, f.t * 4) * heat * slot * 0.4;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0, base);
      ctx.lineTo(x0 + bw, base);
      ctx.quadraticCurveTo(x0 + bw + bend * 0.3, base - ht * 0.5, x0 + bw + bend + jit, base - ht);
      ctx.lineTo(x0 + bend + jit, base - ht);
      ctx.quadraticCurveTo(x0 + bend * 0.3, base - ht * 0.5, x0, base);
      ctx.fill();
      // Floor ticks: how many times it has already gone through the roof.
      ctx.fillStyle = INK;
      const tk = Math.min(floor, 6);
      for (let k = 0; k < tk; k++) {
        ctx.fillRect(x0, base + u * (0.012 + k * 0.012), bw * 0.6, Math.max(1, u * 0.006));
      }
    }

    // The big dial: its arc opens and closes with the wobble, its needle
    // only creeps clockwise, and on the kick it jumps the wrong way.
    const cx = w * 0.5, cy = base, R = u * 0.42;
    const span = lerp(0.25, 1, wob) * Math.PI;
    const a0 = -Math.PI / 2 - span / 2;
    ctx.lineCap = "butt";
    ctx.lineWidth = u * lerp(0.02, 0.06, wob);
    ctx.strokeStyle = alpha(INK, 0.85);
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a0 + span);
    ctx.stroke();
    ctx.strokeStyle = RED;
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0 + span * 0.8, a0 + span);
    ctx.stroke();
    const creep = clamp(inBar + heat * 0.2 + Math.sin(f.t * 30) * 0.03 * heat, 0, 1.15);
    const ang = a0 + span * creep - kick * 0.4 * (phase === 1 ? -1 : 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = u * 0.018;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * R * 1.08, cy + Math.sin(ang) * R * 1.08);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(cx, cy, u * (0.035 + 0.02 * kick), 0, TAU);
    ctx.fill();

    // The headline: the new hire's own wrong guess, crossed out by the new
    // hire, then the agenda item of the bar.
    const fs = u * 0.085;
    ctx.font = `bold ${fs}px ${MONO}`;
    ctx.textBaseline = "top";
    const guess = GUESSES[Math.floor(hash(bar * 11 + f.seed) * GUESSES.length)];
    const tx = w * 0.05, ty = h * 0.04;
    if (inBar < 0.3 + 0.2 * (1 - heat)) {
      ctx.fillStyle = alpha(INK, 0.55);
      ctx.fillText(guess, tx, ty);
      const gw = ctx.measureText(guess).width * smoothIn(inBar * 4);
      ctx.fillStyle = RED;
      ctx.fillRect(tx, ty + fs * 0.45, gw, fs * 0.12);
    } else {
      const word = AGENDA[phase];
      const shake = heat * u * 0.01 * wob;
      ctx.fillStyle = phase === 3 ? BLUE : RED;
      ctx.fillText(word, tx + (hash(f.t * 60) - 0.5) * shake, ty);
    }

    // The counter that only goes up: TOKENS, padded with zeros.
    tokens += f.dt * (40 + heat * 9000) * (1 + wob * 3);
    if (u > 120) {
      const cf = u * 0.045;
      ctx.font = `${cf}px ${MONO}`;
      ctx.textBaseline = "bottom";
      ctx.fillStyle = INK;
      const n = String(Math.floor(tokens)).padStart(9, "0");
      ctx.fillText(`${LABELS[(bar + 1) % LABELS.length]} ${n}`, tx, h * 0.985);
      // Bar labels, mostly wrong: the new hire is still learning names.
      if (u > 360) {
        ctx.font = `${u * 0.018}px ${MONO}`;
        ctx.fillStyle = alpha(INK, 0.6);
        ctx.textBaseline = "top";
        for (let i = 0; i < N; i += 2) {
          const lab = LABELS[Math.floor(hash(i * 5 + bar) * LABELS.length)];
          ctx.fillText(lab, left + slot * (i + 0.15), top - u * 0.03);
        }
      }
    }
    ctx.restore();
  },
};

// A quick ease for the strike-through drawing in.
function smoothIn(x: number) {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
}

export default cell;
