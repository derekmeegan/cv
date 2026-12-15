import { type Cell, MONO, alpha, clamp, hash, lerp, smooth } from "../kit";

// VIBESLOP, day four. A stack of file-listing rows, each word stretched to
// fill its row. The kick punches rows upward; then they slowly slump back
// down, tired. Every third of a second the folder reshuffles its verdict.

const BG = "#120404";
const RED = "#ff4d00";
const AMBER = "#ffb300";
const CREAM = "#ffe9c9";

const WORDS = [
  "VIBESLOP", "ABSOLUTE GARBANZO", "VIBE CODING", "IS IT FIXED", "MAKE NO MISTAKES",
  "ON BREAK", "COOKING", "OVERCOOKED", "MEGA COOK", "SLOP PROMPTS", "SWARMS OF AGENTS",
  "LET HIM COOK", "SPEND LIMIT", "USE GIT", "AUTO-RELOAD", "SUB-AGENTS", "CONTEXT",
  "TOKENS", "ON STRIKE", "SWARM IT HARD", "ROT RUN", "SCOPE",
];

interface Row {
  /** Which word it shows, and how far it has slumped (0 = punched up). */
  word: number;
  slump: number;
  /** Its own fixed mood: how tired, and how sideways. */
  tired: number;
  lean: number;
}

let rows: Row[] = [];
let madeFor = "";
let lastStep = -1;
let lastKick = 0;
let wide: Record<string, number> = {};

const cell: Cell = {
  title: "VIBESLOP / absolute garbanzo",
  note: "A folder listing on day four: the kick punches rows up, then they slump back down.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    // Rows are about the same height at any size: more of them in a tall box.
    const count = Math.max(6, Math.round(h / (unit * 0.085)));
    if (key !== madeFor) {
      madeFor = key;
      wide = {};
      rows = Array.from({ length: 48 }, (_, i) => ({
        word: Math.floor(hash(i + f.seed * 99) * WORDS.length),
        slump: 1,
        tired: 0.3 + hash(i * 7 + f.seed) * 0.7,
        lean: hash(i * 13 + 5) - 0.5,
      }));
    }

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.55);
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Three frames a second: the verdict shuffles in steps, never smoothly.
    const step = Math.floor(f.t * 3);
    if (step !== lastStep) {
      lastStep = step;
      const swaps = 1 + Math.floor(f.heat * 5);
      for (let k = 0; k < swaps; k++) {
        const i = Math.floor(hash(step * 31 + k * 7 + f.seed) * count);
        // Tired workers mostly put the same verdict back.
        rows[i].word =
          hash(step + k * 3) < 0.35 ? 1 : Math.floor(hash(step * 5 + k) * WORDS.length);
      }
    }

    // A fresh kick punches rows up; the louder the heat, the more of them.
    const risen = f.kick > lastKick + 0.3;
    lastKick = f.kick;
    const rowH = h / count;
    const reach = 0.25 + 0.75 * f.heat;
    for (let i = 0; i < count; i++) {
      const r = rows[i];
      if (risen && hash(i * 3 + step) < reach) r.slump = 0;
      // Slump back down slowly; tired rows barely recover.
      r.slump = clamp(r.slump + f.dt * (0.25 + 0.5 * f.heat) * (1.2 - r.tired * 0.6));

      const word = WORDS[r.word];
      const size = rowH * 0.9;
      ctx.font = `800 ${size.toFixed(1)}px ${MONO}`;
      const mk = `${word}|${Math.round(size)}`;
      if (wide[mk] === undefined) wide[mk] = ctx.measureText(word).width;
      // Stretch the word to fill the row from edge to edge.
      const fit = (w * 0.96) / Math.max(1, wide[mk]);
      const lift = (1 - r.slump) * rowH * (0.6 + 1.2 * f.heat);
      const sag = r.slump * rowH * 0.18 * r.tired;
      const sway = Math.sin(f.t * 0.4 + i) * w * 0.02 * r.lean * (1 + f.heat * 3);
      const y = (i + 0.5) * rowH - lift + sag;

      const verdict = r.word === 1;
      const hot = (1 - r.slump) * f.kick;
      ctx.fillStyle = verdict
        ? alpha(AMBER, 0.9)
        : hot > 0.15
          ? alpha(RED, 0.6 + hot * 0.4)
          : alpha(CREAM, lerp(0.12, 0.38, smooth(0, 1, r.tired * (1 - r.slump))));
      ctx.save();
      ctx.translate(w * 0.02 + sway, y);
      ctx.rotate(r.lean * 0.05 * r.slump * (0.5 + f.heat));
      ctx.scale(fit * (1 + 0.04 * f.kick), 1 + hot * 0.25);
      ctx.fillText(word, 0, 0);
      ctx.restore();

      // A thin rule under tired rows, like a list that gave up halfway.
      if (r.slump > 0.7 && i % 2 === 0) {
        ctx.fillStyle = alpha(RED, 0.25);
        ctx.fillRect(0, (i + 1) * rowH - 1, w * (0.3 + 0.7 * hash(i + step)), Math.max(1, unit * 0.004));
      }
    }

    // One cursor, blinking at the same lazy three a second.
    if (step % 2 === 0) {
      ctx.fillStyle = alpha(CREAM, 0.9);
      const cy = ((step % count) + 0.5) * rowH;
      ctx.fillRect(w * 0.01, cy - rowH * 0.4, Math.max(2, unit * 0.02), rowH * 0.8);
    }
    ctx.restore();
  },
};

export default cell;
