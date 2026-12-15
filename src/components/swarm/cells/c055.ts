import { type Cell, type Frame, MONO, alpha, clamp, hash } from "../kit";

// The stall: a fake terminal of one swarm's rows. Every line scrolls up each
// beat; pinned under them, one prompt will not stop cooking. It creeps to 100,
// shouts RUN, and starts over while the rest of the swarm stands by.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";

// The swarm's own terms, in capitals. Terms, not transcripts.
const TERMS = [
  "SWARM", "SWARM IT", "SWARM IT HARD", "MASS SWARMING", "MEGA SWARM", "SWARM HARDER",
  "AGENT SWARM", "SUB-AGENTS", "MEGA COOK", "MEGA COOKING", "COOKING", "OVERCOOKED",
  "LET HIM COOK", "FAST MODE", "CREDITS", "TOKENS", "SPEND LIMIT", "AUTO-RELOAD",
  "USAGE", "CONTEXT", "DEPARTMENTS", "MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS",
  "ON STRIKE", "SCOPE", "BOARD MEETING", "SWARMS", "SWARMS OF AGENTS", "STILL COOKING",
  "SLOP PROMPTS", "CODE WORDS", "MAKE NO MISTAKES", "IS IT FIXED", "USE GIT", "MULTI-PC",
  "VIBE CODING", "VIBESLOP", "ROT RUN", "MORSE CODE", "ESCAPE", "CONDUCTOR", "AURA",
  "COMPANY CARD", "GENERATIONAL PROMPTER",
];

// A spinner, one character at a time.
const SPIN = ["|", "/", "-", "\\"];

/** One row of the log: a member's job, with its progress. */
interface Line {
  /** Its number in the log, counting up. */
  tag: number;
  term: string;
  /** Progress, 0..100. */
  pct: number;
  done: boolean;
}

// Kept between frames. Made again when the box changes size.
let log: Line[] = [];
let made = 0;
let stuck = { pct: 0, runs: 0, term: "MEGA COOK" };
let lastBeat = 0;
let madeFor = "";

// A term picked from the list: the same one for the same numbers.
const pickTerm = (n: number, seed: number) =>
  TERMS[Math.floor(hash(seed * 131 + n * 17) * TERMS.length)];

// One whole beat: every open line moves on, a new line arrives at the
// bottom, and the stuck prompt creeps. Quiet shows crawl; loud ones run hot.
function beatStep(b: number, seed: number, heat: number) {
  for (const l of log) {
    if (l.done) continue;
    l.pct += 8 + hash(seed * 7 + b * 3 + l.tag) * 22;
    if (l.pct >= 100) {
      l.pct = 100;
      l.done = true;
    }
  }
  // The newest line, at the bottom of the log.
  made++;
  log.push({ tag: made, term: pickTerm(made, seed), pct: 0, done: false });
  if (log.length > 48) log.shift();
  // The stuck prompt: it never reaches DONE, it reaches 100 and runs again.
  stuck.pct += (14 + hash(seed * 11 + b) * 26) * (0.5 + heat * 0.5);
  if (stuck.pct >= 100) {
    stuck.pct = 0;
    stuck.runs++;
    stuck.term = pickTerm(stuck.runs * 5 + 999, seed);
  }
}

// Catch up on whole beats since the last frame, at most four at a time.
function advance(f: Frame) {
  const b = Math.floor(f.beat);
  if (b < lastBeat) lastBeat = b;
  for (let k = lastBeat + 1; k <= b && k - lastBeat <= 4; k++) {
    beatStep(k, f.seed, f.heat);
  }
  if (b > lastBeat) lastBeat = b;
}

const cell: Cell = {
  title: "The one that will not stop",
  note: "A fake terminal: one prompt keeps cooking while every other line scrolls past on the beat.",
  draw(ctx, f) {
    const { w, h, seed } = f;

    // Made the first time, and again when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      log = [];
      made = 0;
      stuck = { pct: 0, runs: 0, term: "MEGA COOK" };
      lastBeat = Math.floor(f.beat);
      // Start with a screen already full of work.
      for (let i = 0; i < 12; i++) beatStep(lastBeat - 12 + i, seed, f.heat);
    }
    advance(f);

    // The bar: each bar of four beats picks a different layout, in turn.
    const mode = Math.floor(f.beat / 4) % 4;
    // Which eighth note of the bar is lit (for the step grid).
    const step = Math.floor(f.beat * 2) % 8;
    const spin = SPIN[Math.floor(f.t * (4 + f.heat * 12)) % 4];
    // Text and rows take their size from the box.
    const fs = clamp(Math.min(w / 22, h / 15), 5, 34);

    const cw = fs * 0.62;
    const rowH = fs * 1.4;
    const pad = fs * 0.6;
    const innerW = w - pad * 2;
    const top = pad + rowH * 1.6;
    const stuckY = h - pad - rowH * 1.2;
    const logBottom = stuckY - rowH * 0.6;
    // How many rows fit in the log, never more than thirty.
    const fit = Math.min(30, Math.max(1, Math.floor((logBottom - top) / rowH) + 1));
    // How far between beats we are: the log moves smoothly in between.
    const frac = f.beat - Math.floor(f.beat);
    const rightX = w - pad * 2 - cw * 11;

    ctx.save();
    // Paint over the whole box; a kick flashes the screen.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = alpha(BLUE, 0.14 * f.kick);
    ctx.fillRect(0, 0, w, h);
    ctx.font = `${fs}px ${MONO}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";

    // The window frame and its title bar.
    ctx.strokeStyle = alpha(ICE, 0.5);
    ctx.lineWidth = Math.max(1, fs * 0.1);
    ctx.strokeRect(pad / 2, pad / 2, w - pad, h - pad);
    ctx.fillStyle = alpha(BLUE, 0.2);
    ctx.fillRect(pad / 2, pad / 2, w - pad, rowH * 1.2);
    ctx.fillStyle = ICE;
    ctx.fillText(`AGENT SWARM 055 ${spin}`, pad, pad);

    // The scrolling log, newest at the bottom.
    const n = log.length;
    const rows = mode === 1 ? Math.min(fit, 16) : fit;
    for (let k = 0; k < rows && k < n; k++) {
      const line = log[n - 1 - k];
      const y = logBottom - (k + frac) * rowH;
      if (y < top) continue;
      // Older rows fade; the whole log dims when it is quiet.
      const fade = (1 - (k / (fit + 1)) * 0.7) * (0.4 + 0.6 * f.heat);

      // Layout one: a sequencer grid, one lit step per eighth note.
      if (mode === 1) {
        const cellW = innerW / 8;
        for (let c = 0; c < 8; c++) {
          const x = pad + c * cellW + cellW * 0.12;
          const lit = hash(line.tag * 8 + c + Math.floor(f.beat / 4)) > 0.6;
          ctx.fillStyle = c === step ? ICE : alpha(BLUE, lit ? 0.35 : 0.07);
          ctx.fillRect(x, y, cellW * 0.76, rowH * 0.8);
        }
        continue;
      }

      // Shake the rows on the kick when the show is hot.
      const jitter = f.heat * f.kick * (hash(line.tag + Math.floor(f.t * 12)) - 0.5) * cw * 4;
      ctx.globalAlpha = fade;
      ctx.fillStyle = line.tag % 2 ? ICE : BLUE;
      ctx.fillText(`${String(line.tag).padStart(3, "0")} ${line.term}`, pad * 1.5 + jitter, y);
      // The status on the right: DONE, ON BREAK, or a progress bar.
      if (line.done) {
        ctx.fillStyle = WHITE;
        ctx.fillText("DONE", rightX, y);
      } else if (hash(line.tag * 3) < 0.25) {
        ctx.fillStyle = BLUE;
        ctx.fillText("ON BREAK", rightX, y);
      } else {
        // A progress bar, then the number.
        const bw = cw * 6;
        ctx.fillStyle = alpha(BLUE, 0.2);
        ctx.fillRect(rightX, y + fs * 0.15, bw, fs * 0.6);
        ctx.fillStyle = BLUE;
        ctx.fillRect(rightX, y + fs * 0.15, (bw * line.pct) / 100, fs * 0.6);
        ctx.fillStyle = ICE;
        ctx.fillText(`${Math.floor(line.pct)}%`, rightX + bw + cw, y);
      }
      ctx.globalAlpha = 1;
    }

    // Layout two: a huge word laid over the log, breathing on the kick.
    if (mode === 2) {
      const word = "MEGA COOKING";
      const big = Math.max(fs, Math.min(h * 0.22, (innerW / word.length) * 1.5));
      ctx.font = `${big}px ${MONO}`;
      const tw = ctx.measureText(word).width;
      ctx.fillStyle = alpha(WHITE, 0.14 + 0.12 * f.kick);
      ctx.fillText(word, (w - tw) / 2, h * 0.42);
      ctx.font = `${fs}px ${MONO}`;
    }

    // The one prompt that will not stop: a bar that fills, then starts again.
    const sy = stuckY;
    ctx.fillStyle = alpha(BLUE, 0.16);
    ctx.fillRect(pad, sy - fs * 0.25, innerW, rowH * 1.1);
    ctx.fillStyle = alpha(WHITE, 0.35);
    ctx.fillRect(pad, sy - fs * 0.25, (innerW * stuck.pct) / 100, rowH * 1.1);
    const label = `> ${stuck.term} ${spin} ${Math.floor(stuck.pct)}%  RUN ${stuck.runs}`;
    ctx.fillStyle = WHITE;
    ctx.fillText(label, pad * 1.5, sy);
    // Its cursor blinks faster the hotter the show gets.
    const cursorX = pad * 1.5 + ctx.measureText(label).width + cw * 0.4;
    if (Math.floor(f.t * (2 + f.heat * 10)) % 2 === 0) {
      ctx.fillStyle = ICE;
      ctx.fillRect(cursorX, sy, cw, fs);
    }

    ctx.restore();
  },
};

export default cell;
