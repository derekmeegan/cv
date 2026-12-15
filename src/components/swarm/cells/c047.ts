import { type Cell, MONO, alpha, clamp, hash, rng } from "../kit";

// VIBESLOP: a sequencer of slabs. Every beat re-jitters them, every bar
// re-cuts the whole layout, and a verdict is re-decided three times a second.

const BG = "#0b0614";
const VIOLET = "#9b5cff";
const PINK = "#ff4fd8";
const WHITE = "#f2f2f2";
const INKS = [VIOLET, PINK, WHITE];

// Terms from the swarm, drawn as material. Never sentences.
const WORDS = [
  "VIBE CODING", "VIBESLOP", "MEGA COOK", "SWARM IT HARD", "SUB-AGENTS",
  "MORSE CODE", "CODE WORDS", "OVERCOOKED", "COMPANY CARD", "COOKING",
  "ROT RUN", "TOKENS", "SPEND LIMIT", "ESCAPE",
];
const SLABS = 14;
const VERDICT = "ABSOLUTE GARBANZO";

interface Slab {
  // Place and size as shares of the box, so a resize needs no rebuild.
  fx: number;
  fy: number;
  fw: number;
  fh: number;
  ink: string;
  word: number;
}

let slabs: Slab[] = [];
let jumps: number[] = []; // sideways jump per slab, as a share of width
let mode = 0; // 0 stacked bands, 1 columns, 2 scatter
let asleep = false; // some bars the crew is on break
let madeFor = "";
let lastBar = -1;
let lastStep = -1;

// Rebuild the whole layout for a new bar. The seed moves with the bar,
// so two bars in a row never share a layout.
function layout(bar: number, seed: number) {
  const next = rng(bar * 97 + seed * 13 + 5);
  mode = Math.floor(next() * 3);
  asleep = hash(bar * 3 + seed) < 0.22;
  slabs = Array.from({ length: SLABS }, (_, i) => {
    const r = next();
    const ink = INKS[Math.floor(next() * 3)];
    const word = Math.floor(next() * WORDS.length);
    if (mode === 0) {
      // Stacked bands across the whole box.
      return { fx: 0, fy: i / SLABS, fw: 0.45 + r * 0.55, fh: (0.5 + next()) / SLABS, ink, word };
    }
    if (mode === 1) {
      // Tall columns, cut like a sequencer grid.
      return { fx: i / SLABS, fy: next() * 0.6, fw: (0.4 + r * 1.2) / SLABS, fh: 0.2 + next() * 0.6, ink, word };
    }
    // Scattered slabs, the wrecked version.
    return { fx: next() * 0.7, fy: next() * 0.9, fw: 0.2 + r * 0.4, fh: 0.04 + next() * 0.16, ink, word };
  });
  // On break: every slab goes flat and sleeps.
  if (asleep) slabs.forEach((s) => { s.fh *= 0.08; });
  jumps = slabs.map(() => 0);
}

// Each beat, a random share of slabs jumps sideways. Hotter, more of them.
function jitter(step: number, seed: number, heat: number) {
  jumps = slabs.map((_, i) => {
    const r = hash(step * 41 + i * 7 + seed * 3);
    return r < 0.3 + 0.5 * heat ? (hash(step * 19 + i + seed) - 0.5) * (0.1 + 0.3 * heat) : 0;
  });
}

const cell: Cell = {
  title: "VIBESLOP: absolute garbanzo",
  note: "Vibe coding re-cut on every bar, with tearing and a verdict at three frames a second.",
  draw(ctx, f) {
    const { w, h } = f;
    const heat = clamp(f.heat);
    const unit = Math.min(w, h);

    // Rebuild everything when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      lastBar = -1;
      lastStep = -1;
    }

    // The sequencer: a bar is four beats; a step is one beat.
    const bar = Math.floor(f.beat / 4);
    const step = Math.floor(f.beat);
    if (bar !== lastBar) {
      lastBar = bar;
      layout(bar, f.seed);
    }
    if (step !== lastStep) {
      lastStep = step;
      jitter(step, f.seed, heat);
    }

    // Trail: quiet frames are clean, hot frames smear.
    ctx.save();
    ctx.fillStyle = alpha(BG, 0.94 - 0.6 * heat);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // Tearing: copy horizontal bands of the picture sideways. The source is in
    // device pixels, the destination in the show's own scale (CSS pixels).
    const k = ctx.canvas.width / w;
    const tears = heat < 0.25 ? 1 : heat > 0.8 ? 4 : 3;
    ctx.save();
    for (let t = 0; t < tears; t++) {
      const by = hash(step * 17 + t * 5 + f.seed) * h;
      const bh = Math.max(1, unit * (0.015 + 0.07 * hash(t + step * 3)));
      const dx = (hash(step + t * 11 + 900) - 0.5) * w * (0.05 + 0.25 * heat);
      ctx.drawImage(ctx.canvas, 0, by * k, ctx.canvas.width, bh * k, dx, by, w, bh);
    }
    ctx.restore();

    // Slabs: a pink ghost behind each, and a word inside when it fits.
    const shown = asleep ? 3 : 4 + Math.round(heat * (SLABS - 4));
    ctx.save();
    ctx.textBaseline = "middle";
    for (let i = 0; i < shown; i++) {
      const s = slabs[i];
      const x = s.fx * w + (jumps[i] || 0) * w;
      const y = s.fy * h;
      const sw = s.fw * w;
      const sh = Math.max(1, s.fh * h);
      ctx.fillStyle = alpha(PINK, 0.5);
      ctx.fillRect(x + unit * 0.012 * heat, y, sw, sh);
      ctx.fillStyle = alpha(s.ink, 0.88);
      ctx.fillRect(x, y, sw, sh);
      if (sh > unit * 0.035) {
        const word = WORDS[s.word];
        let size = sh * 0.5;
        ctx.font = `700 ${size}px ${MONO}`;
        const need = ctx.measureText(word).width;
        // Shrink the word until it fits the slab.
        if (need > sw * 0.9) size *= (sw * 0.9) / need;
        ctx.font = `700 ${size}px ${MONO}`;
        ctx.fillStyle = BG;
        ctx.fillText(word, x + sw * 0.05, y + sh / 2);
      }
    }
    ctx.restore();

    // Split bars: thin violet and pink strips that slide apart on the kick.
    ctx.save();
    for (let j = 0; j < 4; j++) {
      const y = hash(bar * 7 + j * 13 + f.seed) * h;
      const off = f.kick * unit * 0.04 * (j % 2 ? 1 : -1) * heat;
      ctx.fillStyle = alpha(VIOLET, 0.8);
      ctx.fillRect(off, y, w, unit * 0.008);
      ctx.fillStyle = alpha(PINK, 0.8);
      ctx.fillRect(-off, y + unit * 0.008, w, unit * 0.005);
    }
    ctx.restore();

    // Scanlines: a dark line every few pixels, always there.
    ctx.save();
    ctx.fillStyle = alpha(BG, 0.3 + 0.2 * heat);
    const gap = Math.max(3, h / 110);
    for (let y = 0; y < h; y += gap) ctx.fillRect(0, y, w, Math.max(1, gap * 0.4));
    ctx.restore();

    // The verdict, re-decided three times a second. Blanks out now and then when hot.
    const flick = Math.floor(f.t * 3);
    const size = unit * 0.075;
    ctx.save();
    ctx.font = `800 ${size}px ${MONO}`;
    const need = ctx.measureText(VERDICT).width;
    const fit = Math.min(1, (w * 0.86) / need);
    ctx.font = `800 ${size * fit}px ${MONO}`;
    const bandH = size * fit * 1.5;
    const by = h * (0.4 + 0.2 * hash(flick * 3 + f.seed));
    const hidden = heat > 0.5 && flick % 3 === 2;
    if (!hidden) {
      ctx.fillStyle = alpha(flick % 2 ? PINK : VIOLET, 0.9);
      ctx.fillRect(0, by, w, bandH);
      ctx.fillStyle = flick % 2 ? BG : WHITE;
      ctx.textBaseline = "middle";
      ctx.fillText(VERDICT, (w - need * fit) / 2, by + bandH / 2);
    }
    ctx.restore();

    // Vertical VIBESLOP down the left edge, once it is hot enough to bother.
    if (heat > 0.2) {
      ctx.save();
      ctx.translate(w * 0.03, h);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = alpha(WHITE, 0.6);
      ctx.font = `700 ${unit * 0.035}px ${MONO}`;
      ctx.fillText("VIBESLOP   VIBESLOP   VIBESLOP", 0, 0);
      ctx.restore();
    }

    // The crew is on break on these bars.
    if (asleep) {
      ctx.save();
      ctx.fillStyle = alpha(PINK, 0.9);
      ctx.font = `700 ${unit * 0.05}px ${MONO}`;
      ctx.fillText("ON BREAK", w * 0.05, h * 0.06);
      ctx.restore();
    }
  },
};

export default cell;
