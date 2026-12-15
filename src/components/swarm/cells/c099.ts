import { type Cell, TAU, alpha, hash, lerp, MONO } from "../kit";

// The generational prompter: two families of rings, each centred somewhere
// else, beat against each other. Where their spacing drifts out of step the
// moire shows up. On every whole beat the sequencer moves the second family's
// centre; on every bar it picks a new spacing, squash, spin and a shouted
// term nobody can make out. Quality is measured in AURA only.

const BLACK = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const RED = "#ff0055";

// Terms the prompter shouts, used as visual material.
const TERMS = [
  "SWARM", "SWARM IT HARD", "MEGA COOK", "MASS SWARMING", "AGENT SWARM",
  "AURA", "LET HIM COOK", "OUT THE WAZOO", "CONDUCTOR", "SUB-AGENTS",
  "OVERCOOKED", "COOKING", "ON BREAK", "COMPANY CARD", "ABSOLUTE GARBANZO",
  "MEGA COOKING", "ROT RUN", "MORSE CODE", "ESCAPE", "VIBESLOP",
];

// Deterministic 0..1 values per slot, varied per cell by its seed.
let salt = 0;
const H = (k: number) => hash(k * 97 + salt * 1009 + 13);

const cell: Cell = {
  title: "The generational prompter",
  note: "Shouted prompts nobody can make out, turned into rings, graded on AURA.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    salt = f.seed;

    // Sequencer position: whole beats, bars of four, and the rogue bars.
    const beatI = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    const inBar = beatI % 4;
    const frac = f.beat - beatI;
    const rogue = bar % 7 === 6;

    // Per-bar settings: spacing, the near-miss ratio that makes the moire,
    // the squash of each ring family, the spin, and the shouted term.
    const sp = unit * lerp(0.03, 0.085, H(bar));
    const beatGap = lerp(1.015, 1.09, H(bar + 1000));
    const squashA = lerp(0.55, 1, H(bar + 2000));
    const squashB = lerp(0.55, 1, H(bar + 2001));
    const spin = lerp(-0.5, 0.5, H(bar + 2002)) + f.kick * 0.06;
    const term = TERMS[Math.floor(H(bar + 3000) * TERMS.length)];

    // Per-beat: where family B is centred. Quiet keeps it near the middle.
    const mix = lerp(0.08, 1, f.heat);
    const bx = cx + (H(beatI * 3 + 5) - 0.5) * w * 0.7 * mix;
    const by = cy + (H(beatI * 3 + 6) - 0.5) * h * 0.7 * mix;

    // Line weight and ring count grow with the heat.
    const lw = Math.max(0.6, unit * 0.0035 * lerp(1, 2.2, f.heat));
    const count = Math.round(lerp(18, 60, f.heat));
    const reach = Math.hypot(w, h);
    // Rings breathe on each beat and kick outward on the drum.
    const breathe = (frac + f.kick * 0.5) * sp * 0.5;

    ctx.save();

    // Fade last frame so the rings leave trails. Hotter fades faster.
    ctx.fillStyle = alpha(BLACK, lerp(0.5, 0.18, f.heat));
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = lw;

    // Family A: white rings around the middle.
    ctx.strokeStyle = alpha(WHITE, lerp(0.35, 0.85, f.heat));
    for (let i = 1; i <= count; i++) {
      const r = i * sp + breathe;
      if (r > reach) break;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * squashA, spin, 0, TAU);
      ctx.stroke();
    }

    // Family B: grey rings, or red when the bar goes rogue. A rogue bar
    // keeps only every third ring: it will not hold formation.
    ctx.strokeStyle = rogue
      ? alpha(RED, 0.9)
      : alpha(GREY, lerp(0.4, 0.9, f.heat));
    const spB = sp * beatGap;
    for (let i = 1; i <= count; i++) {
      if (rogue && i % 3 !== 0) continue;
      const r = i * spB + breathe;
      if (r > reach) break;
      ctx.beginPath();
      ctx.ellipse(bx, by, r, r * squashB, -spin, 0, TAU);
      ctx.stroke();
    }

    // The shouted prompt: the term repeated and smeared, too loud to read.
    ctx.font = `700 ${Math.max(6, Math.round(unit * 0.07))}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const shouts = Math.round(lerp(2, 10, f.heat));
    for (let i = 0; i < shouts; i++) {
      const dx = (H(bar * 31 + i) - 0.5) * w * 0.6 * f.heat;
      const dy = (H(bar * 37 + i) - 0.5) * h * 0.6 * f.heat;
      ctx.fillStyle = alpha(i % 2 ? WHITE : RED, lerp(0.08, 0.22, H(bar * 41 + i)));
      ctx.fillText(term, cx + dx, cy + dy);
    }

    // A downbeat: the red ring flashes on each kick, first beat of the bar.
    if (inBar === 0) {
      ctx.strokeStyle = alpha(RED, f.kick);
      ctx.lineWidth = lw * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.46, 0, TAU);
      ctx.stroke();
    }

    // Sequencer strip: four steps, the lit one is this beat of the bar.
    const step = Math.max(3, unit * 0.04);
    const gap = step * 0.6;
    const stripW = 4 * step + 3 * gap;
    const sx = cx - stripW / 2;
    const sy = h - step * 2.2;
    ctx.fillStyle = alpha(GREY, 0.35);
    for (let s = 0; s < 4; s++) {
      ctx.fillRect(sx + s * (step + gap), sy, step, step);
    }
    ctx.fillStyle = WHITE;
    ctx.fillRect(sx + inBar * (step + gap), sy, step, step);

    // The only measure: AURA, in the top corner. Its number is the heat.
    ctx.font = `700 ${Math.max(6, Math.round(unit * 0.05))}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = alpha(WHITE, 0.6);
    ctx.fillText(`AURA ${Math.round(f.heat * 999)}`, step, step);

    ctx.restore();
  },
};

export default cell;
