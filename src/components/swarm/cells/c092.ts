import { type Cell, SANS, TAU, alpha, clamp, hash, noise, smooth } from "../kit";

// Onboarding, day four. Every row is a code word nobody has explained,
// scrolling past in huge capitals. The rows are tired: they nod off, sag,
// slow down and dim, and a kick drum jolts them half awake. A second layer
// of the same words stands on end across them, so the words collide.

const BG = "#120404";
const RED = "#ff4d00";
const GOLD = "#ffb300";
const CREAM = "#ffe9c9";

const WORDS = [
  "CODE WORDS", "MEGA COOK", "SWARM IT", "ON BREAK", "COOKING", "SCOPE",
  "AURA", "TOKENS", "LET HIM COOK", "MORSE CODE", "CONTEXT", "ISLAND",
  "FAST MODE", "MEGA COOKING", "USE GIT", "OVERCOOKED", "ON STRIKE",
  "CREDITS", "MAIN", "SUB-AGENTS", "IS IT FIXED", "SLOP PROMPTS",
];
const SEP = "   /   ";

// Width of each row string at a font size of 100, measured once.
const widths = new Map<string, number>();
// How far each row has scrolled, and how awake each one is (0 asleep, 1 up).
let scroll: number[] = [];
let awake: number[] = [];
let madeFor = "";

const cell: Cell = {
  title: "Day four: the code words",
  note: "Onboarding nobody understands: rows of terms scrolling, nodding off, jolted awake by every kick drum.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      scroll = Array.from({ length: 16 }, (_, i) => hash(i + f.seed * 31) * 2000);
      awake = Array.from({ length: 16 }, () => 0.5);
    }

    ctx.save();
    // Paint over everything, a little see-through so the nodding smears.
    ctx.fillStyle = alpha(BG, 0.55 + 0.3 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Fewer, bigger rows when quiet; more and thinner when it is unhinged.
    const rows = Math.round(4 + f.heat * 6 + (w > h ? 0 : 1));
    const rowH = h / rows;
    // A new set of words every two bars (eight beats): never the same twice.
    const phase = Math.floor(f.beat / 8);
    const nap = f.t * 0.35;

    for (let r = 0; r < rows; r++) {
      const word = WORDS[Math.floor(hash(phase * 17 + r * 5 + f.seed) * WORDS.length)];
      const line = word + SEP;
      const size = rowH * (0.78 + 0.12 * f.kick);
      let unit100 = widths.get(line);
      if (unit100 === undefined) {
        ctx.font = `900 100px ${SANS}`;
        unit100 = ctx.measureText(line).width;
        widths.set(line, unit100);
      }
      const period = (unit100 * size) / 100;

      // Sleepiness drifts on slow noise; a kick pulls the row awake.
      const tired = smooth(0.35, 0.75, noise(r * 3.1, nap, f.seed));
      const target = clamp(1 - tired * (1 - f.heat * 0.6) + f.kick * 0.6);
      awake[r] += (target - awake[r]) * clamp(f.dt * (target > awake[r] ? 14 : 1.4));
      const a = awake[r];

      // Alternate directions; a sleeping row nearly stops, then lurches on kick.
      const dir = r % 2 ? -1 : 1;
      scroll[r] += dir * f.dt * unit * (0.05 + 0.5 * a * (0.4 + f.heat) + 1.2 * f.kick * f.heat);
      const x0 = -(((scroll[r] % period) + period) % period);

      // Sag: the tired row slides down and tilts, like a head on a desk.
      const sag = (1 - a) * rowH * 0.28;
      const tilt = (1 - a) * 0.05 * (r % 2 ? -1 : 1) + Math.sin(f.t * 5 + r) * 0.01 * f.heat;
      const y = rowH * (r + 0.5) + sag + (f.kick > 0.5 ? (hash(r + phase) - 0.5) * rowH * 0.1 * f.heat : 0);

      const ink = r % 3 === 0 ? RED : r % 3 === 1 ? GOLD : CREAM;
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.rotate(tilt);
      ctx.translate(-w / 2, 0);
      ctx.font = `900 ${size}px ${SANS}`;
      // One lit row per beat is bright cream; the rest are tinted.
      const lit = Math.floor(f.beat) % rows === r;
      ctx.fillStyle = alpha(lit ? CREAM : ink, 0.25 + 0.7 * a);
      for (let x = x0; x < w; x += period) ctx.fillText(line, x, 0);
      // A ghost copy a hair off, in another ink, as a misprint.
      if (f.heat > 0.15) {
        ctx.fillStyle = alpha(ink === RED ? GOLD : RED, 0.12 + 0.25 * f.heat * f.kick);
        for (let x = x0 + size * 0.06; x < w; x += period) ctx.fillText(line, x, size * 0.05);
      }
      ctx.restore();
    }

    // Upright layer: columns of words standing across the rows, colliding.
    const cols = Math.round(2 + f.heat * 4);
    for (let c = 0; c < cols; c++) {
      const word = WORDS[Math.floor(hash(phase * 7 + c * 13 + f.seed + 99) * WORDS.length)];
      const size = (w / cols) * (0.3 + 0.1 * f.kick);
      const cx = ((c + 0.5) / cols) * w;
      // Each column crawls down slowly and wraps.
      const span = h + size * 8;
      const cy = ((f.t * unit * 0.03 * (1 + c % 3) + hash(c + f.seed) * span) % span) - size * 4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.font = `900 ${size}px ${SANS}`;
      ctx.textAlign = "center";
      ctx.fillStyle = alpha(CREAM, 0.08 + 0.2 * f.heat + 0.25 * f.kick * f.heat);
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    // Under-eye bags: a dim band sinking from the top, heavier when quiet.
    ctx.fillStyle = alpha(BG, (1 - f.heat) * 0.35 * (0.6 + 0.4 * Math.sin(f.t * 0.7)));
    ctx.fillRect(0, 0, w, h * 0.18);
    // A frame that flashes on the kick, once heat is up.
    if (f.kick > 0.6 && f.heat > 0.3) {
      ctx.strokeStyle = alpha(RED, f.kick * f.heat);
      ctx.lineWidth = Math.max(1, unit * 0.02);
      ctx.strokeRect(0, 0, w, h);
    }
    ctx.restore();
    void TAU;
  },
};

export default cell;
