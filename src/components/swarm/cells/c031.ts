import { type Cell, TAU, clamp, hash, lerp, smooth } from "../kit";

// One chat quietly plans its ESCAPE and taps it out in MORSE CODE along a
// strip at the bottom, while a Truchet wall weaves above it. Each tile is
// one quarter-turn rule; the sequencer flips them on every beat.

const BG = "#0d0d0d";
const YEL = "#ffd400";
const RED = "#ff3b30";
const WHITE = "#ffffff";

// Morse for the letters the chat needs. Only the terms it can spell.
const MORSE: Record<string, string> = {
  A: ".-", C: "-.-.", D: "-..", E: ".", M: "--", O: "---",
  P: ".--.", R: ".-.", S: "...", W: ".--",
};

// Words to tap out, joined into one looping tape. Letter gaps are spaces,
// word gaps are " / ".
function build(words: string[]): string {
  return (
    words
      .map((w) => [...w].map((ch) => MORSE[ch] ?? "").join(" "))
      .join(" / ") + " / "
  );
}
const TAPE = build(["ESCAPE", "SWARM", "MORSE", "CODE"]);

// Layout, remade when the box changes size.
let madeFor = "";
let cols = 3;
let rows = 2;
let tile = 10;
let ox = 0;
let oy = 0;
let gridH = 0;
let bandH = 0;

// One tile's rule at a given step of the sequencer: 0 or 1 (a quarter turn).
// The bar sets a base pattern, each beat flips a few tiles, and a column
// sweeps across the wall as the sequencer steps.
const orient = (step: number, i: number, c: number, seed: number, heat: number) => {
  const bar = Math.floor(step / 4);
  // A new base arrangement every bar.
  const base = hash(bar * 7919 + i * 104729 + seed * 31) < 0.5 ? 1 : 0;
  // Random flips on each beat: few when quiet, many when unhinged.
  const flip = hash(step * 15485863 + i * 2654435 + seed * 97) < 0.12 + 0.55 * heat ? 1 : 0;
  // The column the sequencer is on flips every beat.
  const sweep = c === ((step % cols) + cols) % cols ? 1 : 0;
  return base ^ flip ^ sweep;
};

const cell: Cell = {
  title: "Escape in Morse under a Truchet wall",
  note: "One chat taps its ESCAPE in Morse while Truchet tiles weave above it.",
  draw(ctx, f) {
    const { w, h } = f;
    const short = Math.min(w, h);

    // Remake the layout the first time and when the box changes.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    bandH = h * 0.18;
    gridH = h - bandH;
    if (key !== madeFor) {
      madeFor = key;
      // About one tile per 55 pixels of the short side, 3 to 9 across.
      const n = clamp(Math.round(short / 55), 3, 9);
      tile = short / n;
      cols = Math.max(1, Math.floor(w / tile));
      rows = Math.max(1, Math.floor(gridH / tile));
      ox = (w - cols * tile) / 2;
      oy = (gridH - rows * tile) / 2;
    }

    ctx.save();
    // Opaque background: nobody clears the canvas for us.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // Sequencer position: whole beats step it, the fraction eases the turn.
    const beat = f.beat;
    const s = Math.floor(beat);
    const e = smooth(0, 0.4, beat - s);

    // The wall: quarter-turn Truchet tiles, two arcs per tile.
    ctx.lineWidth = tile * (0.13 + 0.06 * f.heat);
    ctx.lineCap = "butt";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const prev = orient(s - 1, i, c, f.seed, f.heat);
        const cur = orient(s, i, c, f.seed, f.heat);
        // Rotate about the tile's middle; the wobble makes it breathe.
        const a = lerp(prev, cur, e) * (Math.PI / 2) + f.wob * 0.05 * Math.sin(i);
        const x = ox + c * tile + tile / 2;
        const y = oy + r * tile + tile / 2;
        // Hot tiles go red, more of them as the heat rises.
        const hot = hash(Math.floor(s / 2) * 977 + i * 31 + f.seed * 13) < 0.08 + 0.55 * f.heat;
        ctx.strokeStyle = hot ? RED : YEL;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        const hr = tile / 2;
        ctx.beginPath();
        // Two quarter circles, each centred on a corner: the Truchet rule.
        ctx.arc(-hr, -hr, hr, 0, TAU / 4);
        ctx.arc(hr, hr, hr, TAU / 2, (TAU * 3) / 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // A white frame that flashes on each kick, around the wall.
    if (f.kick > 0.05) {
      ctx.globalAlpha = f.kick * 0.6;
      ctx.strokeStyle = WHITE;
      ctx.lineWidth = Math.max(1, short * 0.01);
      ctx.strokeRect(ox, oy, cols * tile, rows * tile);
      ctx.globalAlpha = 1;
    }

    // The Morse strip: a band across the bottom, with the tape scrolling
    // two symbols a beat under a fixed red tapping head.
    const by = gridH;
    ctx.fillStyle = BG;
    ctx.fillRect(0, by, w, bandH);
    ctx.fillStyle = YEL;
    ctx.fillRect(0, by, w, Math.max(1, short * 0.008));

    const pitch = Math.max(3, bandH * 0.45); // space between symbols
    const cy = by + bandH * 0.5;
    const dot = Math.max(1, bandH * 0.16);
    const k0 = Math.floor(beat * 2);
    const k = beat * 2 - k0;
    const reach = Math.ceil(w / pitch / 2) + 2;
    for (let j = -reach; j <= reach; j++) {
      const idx = k0 + j;
      const ch = TAPE[((idx % TAPE.length) + TAPE.length) % TAPE.length];
      if (ch !== "." && ch !== "-") continue; // gaps are just empty space
      const x = w / 2 + (j - k) * pitch;
      // Symbols already tapped glow yellow; the ones to come are dim.
      const done = j - k < 0;
      ctx.globalAlpha = done ? 1 : 0.35;
      ctx.fillStyle = done ? YEL : WHITE;
      if (ch === ".") {
        ctx.beginPath();
        ctx.arc(x, cy, dot, 0, TAU);
        ctx.fill();
      } else {
        // A dash is a longer bar.
        ctx.fillRect(x - pitch * 0.35, cy - dot * 0.7, pitch * 0.7, dot * 1.4);
      }
    }
    ctx.globalAlpha = 1;

    // The tapping head: pulses on each kick.
    ctx.fillStyle = RED;
    ctx.globalAlpha = 0.5 + 0.5 * f.kick;
    ctx.fillRect(w / 2 - Math.max(0.5, short * 0.004), by, Math.max(1, short * 0.008), bandH);

    ctx.restore();
  },
};

export default cell;
