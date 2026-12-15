import { type Cell, TAU, alpha, clamp, hash, MONO, smooth } from "../kit";

// The conductor's stand. One baton traces a figure of eight over a terminal
// of players. Each row is one agent with a progress bar and a spinner. The
// nearer a row sits to the baton, the more it keeps time; the rest drift.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";
const SPIN = "|/-\\";

// The swarm's own terms, used as player names and header text. Capitals.
const TERMS = [
  "SWARM", "SWARMS", "SWARM IT", "SWARM IT HARD", "MASS SWARMING",
  "MEGA SWARM", "SWARM HARDER", "AGENT SWARM", "SUB-AGENTS",
  "OUT THE WAZOO", "MEGA COOK", "MEGA COOKING", "COOKING", "OVERCOOKED",
  "LET HIM COOK", "FAST MODE", "CREDITS", "TOKENS", "SPEND LIMIT",
  "AUTO-RELOAD", "USAGE", "CONTEXT", "DEPARTMENTS", "MAIN", "ISLAND",
  "CARS", "GRAPHICS", "ON BREAK", "ON STRIKE", "SCOPE", "BOARD MEETING",
  "VIBING", "SWARMS OF AGENTS", "STILL COOKING", "SLOP PROMPTS",
  "CODE WORDS", "MAKE NO MISTAKES", "IS IT FIXED", "USE GIT", "MULTI-PC",
  "VIBE CODING", "VIBESLOP", "ROT RUN", "MORSE CODE", "ESCAPE",
  "GENERATIONAL PROMPTER", "CONDUCTOR", "AURA", "VIBESLOP",
  "COMPANY CARD",
];

// The terminal's scroll position, eased toward the beat count.
let eased = 0;
let started = false;

// Where the baton's tip is: a figure of eight whose shape changes every bar.
const batonAt = (beat: number, w: number, h: number) => {
  const bar = Math.floor(beat / 4);
  const p = (beat * Math.PI) / 8;
  const k = 1 + (bar % 3); // a new shape each bar, like a sequencer step
  return {
    x: w / 2 + Math.sin(p * k) * w * 0.36,
    y: h / 2 + Math.sin(p * 2 * k) * h * 0.34,
    ang: p * 1.7,
  };
};

const cell: Cell = {
  title: "The Conductor's Terminal",
  note: "One baton over a terminal of agents, each with a bar and a spinner. Nobody quite together.",
  draw(ctx, f) {
    const { w, h, beat, kick, heat } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(beat / 4);
    const step = Math.floor(beat);

    // First frame: start in step with the beat, not from zero.
    if (!started) {
      started = true;
      eased = step;
    }
    // The terminal rolls up one row per beat, easing between them.
    eased += (step - eased) * (1 - Math.exp(-f.dt * 14));
    const top = Math.floor(eased);
    const frac = eased - top;

    // Two columns when the box is wide, one when it is tall.
    const cols = w / h > 1.25 ? 2 : 1;
    // Row height from the box, and never more than about two dozen rows.
    const rowH = Math.max(4, clamp(unit * 0.05, 0, 40), h / 24);
    const rows = Math.ceil(h / rowH) + 1;
    const colW = w / cols;
    const tip = batonAt(beat, w, h);
    // How far the baton's influence reaches, in pixels.
    const reach = unit * (0.18 + 0.12 * (1 - heat));

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    ctx.font = `${Math.max(6, rowH * 0.55)}px ${MONO}`;

    // Each slot is one player. Its name and bar change with each bar of music.
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = (r + top) * cols + c;
        const y = (r - frac) * rowH + rowH / 2;
        const x0 = c * colW;
        const pad = colW * 0.03;

        // How near the baton this player stands: 1 right under it, 0 far off.
        const d = Math.hypot(x0 + colW / 2 - tip.x, y - tip.y);
        const near = 1 - smooth(0, reach, d);

        // Players on a break sit out the bar; more of them at high heat.
        const resting = hash(id * 31 + bar * 977) < 0.1 * heat * (1 - near);
        const term = TERMS[Math.floor(hash(id * 13 + bar * 101) * TERMS.length)];

        // Names and spinners only when the rows are tall enough to read.
        if (rowH >= 9) {
          ctx.textAlign = "left";
          ctx.fillStyle = near > 0.5 ? alpha(ICE, 0.95) : alpha(BLUE, 0.7);
          ctx.fillText(resting ? "ON BREAK" : term, x0 + pad, y, colW * 0.36);
        }
        if (resting) continue;

        // Progress: near the baton every bar shares one beat; far away each
        // runs on its own offset, so nobody is quite together.
        const speed = heat > 0.5 && hash(id + 3) > 0.7 ? 2 : 1;
        const offset = (1 - near) * hash(id * 7 + 11) * (0.2 + 0.8 * heat);
        const p = (beat * speed) / 4 + offset;
        const prog = p - Math.floor(p);
        // Stepped in eighths, like a sequencer.
        const q = Math.floor(prog * 8) / 8;
        // A kick flashes the bar nearest the baton.
        const flash = kick * near * near;

        const barX = x0 + colW * 0.4;
        const barW = colW * 0.44;
        const bh = rowH * 0.5;
        // The track, then the progress on top of it.
        ctx.fillStyle = alpha(BLUE, 0.14);
        ctx.fillRect(barX, y - bh / 2, barW, bh);
        ctx.fillStyle =
          flash > 0.2 ? WHITE : alpha(near > 0.5 ? ICE : BLUE, 0.9);
        ctx.fillRect(barX, y - bh / 2, barW * Math.max(q, flash), bh);

        // Spinners turn; a player in step with the baton ticks instead.
        if (rowH >= 9) {
          const synced = near > 0.7 && q >= 0.5;
          const glyph = synced
            ? "✓"
            : SPIN[Math.floor(f.t * (8 + heat * 24) + id) & 3];
          ctx.textAlign = "center";
          ctx.fillStyle = synced ? WHITE : alpha(BLUE, 0.85);
          ctx.fillText(glyph, x0 + colW * 0.93, y);
        }
      }
    }

    // Header: the stand's name, the current term, and how far through the bar.
    const hh = Math.max(rowH * 1.1, 6);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, hh);
    ctx.fillStyle = alpha(BLUE, 0.9);
    ctx.fillRect(0, hh - 1, w * ((beat % 4) / 4), Math.max(1, hh * 0.08));
    if (rowH >= 9) {
      ctx.textAlign = "left";
      ctx.fillStyle = WHITE;
      const label = `CONDUCTOR  ${TERMS[bar % TERMS.length]}`;
      ctx.fillText(label, rowH * 0.4, hh / 2, w * 0.9);
    }

    // The baton: a ring showing its reach, a white stick, and a tip that jumps on the kick.
    ctx.strokeStyle = alpha(BLUE, 0.35);
    ctx.lineWidth = Math.max(1, unit * 0.006);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, reach, 0, TAU);
    ctx.stroke();

    const len = unit * (0.18 + 0.08 * kick);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = Math.max(1.5, unit * 0.012);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tip.x - Math.cos(tip.ang) * len * 0.2, tip.y - Math.sin(tip.ang) * len * 0.2);
    ctx.lineTo(tip.x + Math.cos(tip.ang) * len, tip.y + Math.sin(tip.ang) * len);
    ctx.stroke();

    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, unit * (0.012 + 0.02 * kick), 0, TAU);
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
