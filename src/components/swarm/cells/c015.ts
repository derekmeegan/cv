import { type Cell, MONO, TAU, alpha, clamp, hash } from "../kit";

// A fake terminal that runs a SWARM until the PC gives up. Spinners turn,
// progress bars creep on each beat, lines scroll off the top when it heats,
// fans along the bottom spin up, then on the 8th bar it freezes, goes black,
// and reboots. Palette: night-blue ground, three inks.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";

// The swarm's own terms, printed as the labels of each line.
const TERMS = [
  "SWARM IT", "SWARM IT HARD", "MASS SWARMING", "MEGA COOK", "MEGA COOKING",
  "SUB-AGENTS", "AGENT SWARM", "OVERCOOKED", "LET HIM COOK", "OUT THE WAZOO",
  "FAST MODE", "TOKENS", "AUTO-RELOAD", "CONTEXT", "COOKING", "ON BREAK",
  "SWARM HARDER", "COMPANY CARD", "VIBESLOP",
];

// The spinner, one character per quarter beat.
const SPIN = ["|", "/", "-", "\\"];
const ROWS = 14; // terminal lines on screen
const FANS = 6; // fans along the bottom strip

/** One terminal line: an agent working through a term. */
interface Line {
  /** Index into TERMS. */
  term: number;
  /** How far its progress bar has got, 0..1. */
  prog: number;
  /** The SUB-AGENT number printed on the line. */
  id: number;
}

let lines: Line[] = [];
let fanAngle: number[] = [];
let madeFor = "";
let lastBeat = -1;

/** A fresh line, the same for the same seed and n. */
const newLine = (seed: number, n: number): Line => ({
  term: Math.floor(hash(seed * 131 + n * 17) * TERMS.length),
  prog: hash(seed * 7 + n * 3) * 0.6,
  id: 100 + Math.floor(hash(seed + n * 911) * 899),
});

/** Makes the screen full of lines and fans, the same for the same seed. */
function build(seed: number) {
  lines = Array.from({ length: ROWS }, (_, i) => newLine(seed, i));
  fanAngle = Array.from({ length: FANS }, (_, i) => hash(seed + i * 5) * TAU);
  lastBeat = -1;
}

const cell: Cell = {
  title: "MEGA COOK: the terminal that ate the PC",
  note: "A terminal of SWARM agents spinning, overheating, freezing on the bar, then black.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    // Made the first time, and again when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      build(f.seed);
    }

    // Where we are in the music: the beat, the bar, and the 8-bar cycle.
    const beatN = Math.floor(f.beat);
    const barN = Math.floor(f.beat / 4);
    const inBar = beatN % 4;
    const cycle = barN % 8;
    const hot = f.heat > 0.55;
    // The stream freezes in the 8th bar, goes black, then reboots.
    const freeze = hot && cycle === 7 && inBar >= 2;
    const black = hot && cycle === 7 && inBar === 3 && f.beat % 1 > 0.5;
    // The arrangement changes every bar, so no two bars match.
    const layout = barN % 4;

    // On each whole beat the sequencer steps the screen once.
    if (beatN !== lastBeat) {
      lastBeat = beatN;
      if (!freeze && !black) {
        // Progress bars creep, more of them the hotter it is.
        lines.forEach((ln, i) => {
          if (hash(beatN * 31 + i * 7 + f.seed) < 0.3 + 0.6 * f.heat) {
            ln.prog += 0.1 + 0.3 * f.heat * hash(beatN + i);
          }
          // A bar that fills moves on to the next term.
          if (ln.prog >= 1) {
            ln.prog = 0;
            ln.term = (ln.term + 1 + Math.floor(hash(beatN + i * 13) * 4)) % TERMS.length;
          }
        });
        // Hot enough: the top line scrolls off and a new one scrolls in.
        if (f.heat > 0.3) {
          lines.shift();
          lines.push(newLine(f.seed, beatN));
        }
      }
      // Reboot: the bars drop back to the start of the cycle.
      if (inBar === 0 && cycle === 0) lines.forEach((l) => (l.prog *= 0.2));
    }

    // Fans spin up with the heat, and stop dead while frozen.
    const spin = freeze || black ? 0 : f.dt * (1.5 + 10 * f.heat);
    for (let i = 0; i < FANS; i++) {
      fanAngle[i] += spin * (i % 2 ? -1 : 1) * (1 + i * 0.15);
    }

    ctx.save();
    // Opaque ground every frame: no trails on this screen.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    if (black) {
      ctx.restore();
      return;
    }

    const area = h * 0.76; // the terminal part; the fans sit under it
    const rowH = area / ROWS;
    const fs = Math.max(4, rowH * 0.56);
    const active = 4 + Math.round(10 * f.heat); // quiet: 4 lines, hot: all

    // The lines themselves: spinner, agent, term, and a progress bar.
    ctx.font = `${fs}px ${MONO}`;
    ctx.textBaseline = "middle";
    let curX = 0;
    let curY = 0;
    for (let i = 0; i < ROWS; i++) {
      const ln = lines[i];
      const y = i * rowH;
      const on = i < active;
      // The kick shakes the line a little, more when hot.
      const jitter = f.kick * unit * 0.012 * (hash(i + beatN) - 0.5) * f.heat;
      const x0 = w * 0.04 + jitter;
      const label = `${freeze ? "|" : SPIN[(beatN + i) % 4]} SUB-AGENT ${ln.id} ${TERMS[ln.term]}`;
      ctx.fillStyle = alpha(BLUE, on ? 1 : 0.25);
      ctx.fillText(on ? label : "...", x0, y + rowH / 2);
      if (i === active - 1) {
        curX = x0 + ctx.measureText(label).width + fs * 0.4;
        curY = y + rowH / 2;
      }

      // Progress bar on the right; the one for this beat's line is white.
      const bx = w * 0.68;
      const bw = w * 0.26;
      const bh = rowH * 0.4;
      const by = y + (rowH - bh) / 2;
      ctx.fillStyle = alpha(ICE, on ? 0.14 : 0.05);
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = i === beatN % ROWS ? WHITE : alpha(ICE, on ? 1 : 0.3);
      ctx.fillRect(bx, by, bw * clamp(ln.prog), bh);
    }

    // A blinking block cursor on the last live line.
    if (!freeze && f.beat % 1 < 0.5) {
      ctx.fillStyle = WHITE;
      ctx.fillRect(curX, curY - fs * 0.5, fs * 0.5, fs);
    }

    // Hot and kicking: white strips tear across the screen.
    if (f.heat > 0.8 && f.kick > 0.6) {
      ctx.fillStyle = alpha(ICE, 0.5);
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(0, hash(barN * 3 + k + f.seed) * area, w, Math.max(1, rowH * 0.12));
      }
    }

    // The fans strip: how many turn depends on the heat; layout shifts them.
    const fanCount = Math.round(FANS * (0.35 + 0.65 * f.heat));
    const strip = h - area;
    const fr = Math.min(strip * 0.4, w / (FANS * 2.6));
    const fy = area + strip / 2;
    for (let i = 0; i < fanCount; i++) {
      const cx = (w / (fanCount + 1)) * (i + 1);
      const cy = fy + (layout === 1 && i % 2 ? -fr * 0.4 : 0);
      // The ring of the fan.
      ctx.strokeStyle = alpha(ICE, 0.9);
      ctx.lineWidth = Math.max(1, fr * 0.12);
      ctx.beginPath();
      ctx.arc(cx, cy, fr, 0, TAU);
      ctx.stroke();
      // Three blades, turning.
      ctx.beginPath();
      for (let b = 0; b < 3; b++) {
        const a = fanAngle[i] + (b * TAU) / 3;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * fr, cy + Math.sin(a) * fr);
      }
      ctx.stroke();
      // The hub.
      ctx.fillStyle = BLUE;
      ctx.beginPath();
      ctx.arc(cx, cy, fr * 0.18, 0, TAU);
      ctx.fill();
    }

    // Frozen: a white band with SPEND LIMIT across it.
    if (freeze) {
      const bandH = rowH * 1.6;
      const by = area * 0.5 - bandH / 2;
      ctx.fillStyle = WHITE;
      ctx.fillRect(0, by, w, bandH);
      ctx.fillStyle = BG;
      ctx.font = `${Math.max(4, Math.round(bandH * 0.5))}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SPEND LIMIT", w / 2, by + bandH / 2);
    }
    ctx.restore();
  },
};

export default cell;
