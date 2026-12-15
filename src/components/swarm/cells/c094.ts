import { type Cell, TAU, clamp, hash, lerp, noise } from "../kit";

// Division of labour, as two big masses: the prompt side a loose peach heap
// of round dots, the execute side a tidy orange block of square ones. Every
// eight beats the heap pours into a huge cream word, the block finishes the
// line underneath, and both fall apart. The kick drum lands on one side at a
// time, and on both as the words burst. Quietly, squares drift over into the
// heap, and every fourth exchange goes off script.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

// A chunky face five dots tall, each letter as wide as it needs.
const FONT: Record<string, string> = {
  A: "### #.# ### #.# #.#",
  B: "##. #.# ##. #.# ##.",
  C: "### #.. #.. #.. ###",
  D: "##. #.# #.# #.# ##.",
  E: "### #.. ##. #.. ###",
  F: "### #.. ##. #.. #..",
  G: "### #.. #.# #.# ###",
  I: "# # # # #",
  K: "#.# #.# ##. #.# #.#",
  M: "#...# ##.## #.#.# #...# #...#",
  N: "#..# ##.# #.## #..# #..#",
  O: "### #.# #.# #.# ###",
  R: "##. #.# ##. #.# #.#",
  S: "### #.. ### ..# ###",
  T: "### .#. .#. .#. .#.",
  X: "#.# #.# .#. #.# #.#",
};

// The heap starts each prompt, the block finishes it.
const PAIRS = [
  ["MEGA", "COOK"],
  ["MAKE NO", "MISTAKES"],
  ["IS IT", "FIXED"],
];
// Every fourth exchange goes off script: a heap line, the block's own ending.
const ROGUE = [
  ["IS IT", "ON STRIKE"],
  ["MAKE NO", "TESTS"],
  ["IS IT", "ON BREAK"],
];

const M = 120; // dots on each side
const GRIDS = [8, 10, 12, 15]; // column counts that hold 120 exactly
const CYCLE = 8; // beats from masses to words and back

// A line of type as lit dots: columns it spans, and (column, row) pairs.
type Line = { cols: number; cells: number[] };
const lines = new Map<string, Line>();

function lineOf(text: string): Line {
  let line = lines.get(text);
  if (line) return line;
  const cells: number[] = [];
  let col = 0;
  for (const chr of text) {
    const rows = (FONT[chr] ?? ".").split(" "); // anything else is a space
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === "#") cells.push(col + c, r);
    });
    col += rows[0].length + 1;
  }
  lines.set(text, (line = { cols: col - 1, cells }));
  return line;
}

const heapXY = new Float32Array(M * 2); // where each heap dot sits this frame
const geo = new Float32Array(M * 2 * 4); // every dot: x, y, width, height
const ink = new Uint8Array(M * 2); // 0 its side's ink, 1 cream, 2 background

const cell: Cell = {
  title: "The heap and the block",
  note: "A loose heap starts each prompt and a tidy block finishes it, both in huge cream type. Every fourth goes off script.",
  draw(ctx, f) {
    const { w, h, t, heat, wob } = f;
    const unit = Math.min(w, h);
    const beat = Math.max(0, f.beat);
    const cyc = Math.floor(beat / CYCLE);
    const u = beat - cyc * CYCLE; // 0..8 through this exchange
    const bi = Math.floor(u);
    const shape = Math.floor((beat + 1) / CYCLE); // masses re-form while empty
    const texts = cyc % 4 === 3 ? ROGUE[(cyc >> 2) % 3] : PAIRS[cyc % 3]; // every fourth goes off script
    const e = 0.3 + 0.7 * heat; // how hard everything hits
    const throb = 1 + 0.12 * wob * heat;
    const pad = unit * 0.03;
    // Each mass has half the box: side by side when wide, stacked when tall.
    const wide = w >= h;
    const [RW, RH] = wide ? [w / 2, h] : [w, h / 2];
    // The heap: a lumpy sunflower of dots, slowly turning, new lumps each time.
    const [rx, ry] = [RW * 0.42, RH * 0.42];
    const d0 = Math.sqrt((Math.PI * rx * ry) / M) * 1.08;
    const amp = (0.12 + 0.5 * wob * e) * d0;
    for (let j = 0; j < M; j++) {
      const th = j * 2.39996 + t * 0.08 + shape * 0.9;
      const rr = Math.sqrt((j + 0.5) / M) * (1 + 0.13 * Math.sin(3 * th + shape * 1.7));
      heapXY[j * 2] = RW / 2 + Math.cos(th) * rr * rx + (noise(j * 1.7, t * 0.7) - 0.5) * 2 * amp;
      heapXY[j * 2 + 1] = RH / 2 + Math.sin(th) * rr * ry + (noise(j * 1.7, t * 0.7, 9) - 0.5) * 2 * amp;
    }
    // The block: a full grid, re-ranked each time into wider or taller bricks.
    const [BW, BH] = [RW * 0.84, RH * 0.84];
    const ideal = Math.sqrt((M * BW) / BH);
    let best = 0;
    for (let g = 1; g < 4; g++)
      if (Math.abs(Math.log(GRIDS[g] / ideal)) < Math.abs(Math.log(GRIDS[best] / ideal))) best = g;
    const cols = GRIDS[clamp(best + [0, 1, 0, -1][shape & 3], 0, 3)];
    const [px, py] = [BW / cols, (BH * cols) / M];
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    // At full heat every kick knocks the whole picture sideways.
    const shake = unit * 0.05 * f.kick * heat * heat;
    ctx.translate((hash(bi + cyc * 8) - 0.5) * shake, (hash(bi + cyc * 8 + 99) - 0.5) * shake);
    for (let s = 0; s < 2; s++) {
      const [mx, my] = wide ? [RW * (s + 0.5), RH / 2] : [RW / 2, RH * (s + 0.5)]; // its mass's centre
      const ly = h * (s + 0.5) * 0.5; // centre of this side's line of type
      const land = 3 + s; // the beat its word lands on: its own kick
      const word = u >= land && u < 7;
      // Call and response: the kick lands on the heap on odd beats, on the
      // block on even ones, and on both on beat 7.
      const hit = bi === 7 || (bi + 1) % 2 === s ? f.kick : 0;
      const flash = hit > lerp(0.9, 0.45, heat); // the whole mass goes cream
      const inv = bi !== 7 && hit > lerp(1.4, 0.5, heat); // or its half inverts
      if (inv) {
        ctx.fillStyle = CREAM;
        const g = pad * 0.6;
        if (word) ctx.fillRect(g, (s * h) / 2 + g, w - g * 2, h / 2 - g * 2);
        else ctx.fillRect(mx - RW / 2 + g, my - RH / 2 + g, RW - g * 2, RH - g * 2);
      }
      const grow = (inv ? 1 : 1 + 0.32 * hit * e) * throb;
      const jump = 1 + 0.07 * hit * e + 0.03 * f.kick * e;
      const shove = (s ? -1 : 1) * hit * e * unit * 0.04; // toward the seam

      // The type: set to the full width, five dots tall, as big as will fit.
      const line = lineOf(texts[s]);
      const n = line.cells.length / 2;
      let ch = (h / 2 - pad * 2.5) / 5;
      const cw = Math.min((w - pad * 2) / line.cols, ch * 1.5);
      ch = Math.min(ch, cw * 3.6);
      const [tx0, ty0] = [w / 2 - (line.cols * cw) / 2, ly - ch * 2.5];

      for (let j = 0; j < M; j++) {
        const odd = hash(j * 3 + 1);
        // Work: a lit dot of the word. Spare dots double up.
        const spot = (((j * 37 + cyc * 11) % M) % n) * 2;
        let tx = tx0 + (line.cells[spot] + 0.5) * cw;
        let ty = ty0 + (line.cells[spot + 1] + 0.5) * ch;
        let hx: number, hy: number, hw: number, hh: number, full: number;
        if (s === 0) {
          // Prompt side: nothing lines up, nothing is the same size.
          [hx, hy] = [heapXY[j * 2], heapXY[j * 2 + 1]];
          hw = hh = d0 * lerp(0.78, 1, heat) * (0.8 + 0.4 * odd);
          full = (1 + 0.1 * heat) * (0.88 + 0.24 * odd);
          tx += (hash(j * 7 + cyc) - 0.5) * cw * 0.2 * (0.4 + wob);
          ty += (hash(j * 11 + cyc) - 0.5) * ch * 0.2 * (0.4 + wob);
        } else {
          // Execute side: ranks sway with the bass, one column has slipped.
          const [col, row] = [j % cols, (j / cols) | 0];
          hx = mx - BW / 2 + (col + 0.5) * px;
          hx += Math.sin(row * 0.9 + beat * Math.PI * 0.5) * wob * e * 0.35 * px;
          hy = my - BH / 2 + (row + 0.5) * py - (col === (shape * 7 + 3) % cols ? py * 0.5 : 0);
          // A few more squares sit in the heap each exchange, none every fourth.
          const d = ((j * 7 + 3) % M) * 2;
          if (hash(j * 17 + 5) < (shape & 3) * 0.035) [hx, hy] = [heapXY[d], heapXY[d + 1]];
          [hw, hh] = [px * lerp(0.74, 0.94, heat), py * lerp(0.74, 0.94, heat)];
          full = 0.9 + 0.06 * heat;
          if (j === 5) ty += ch; // one square of every word it sets lands a row low
        }

        // Fly in just before the landing beat, burst out again on beat 7.
        const late = hash(j * 13 + s * 500 + cyc * 7);
        const a = clamp((u - (land - 0.75) - late * 0.3) / 0.42);
        const b = clamp((u - 7 - late * 0.25) / 0.5);
        const m = (1 - (1 - a) ** 3) * (1 - b * b * (3 - 2 * b));
        const fly = Math.sin(Math.PI * m) * unit * (0.04 + 0.18 * heat);
        const ang = hash(j * 29 + cyc * 3 + s) * TAU;
        const [ox, oy] = [lerp(mx, w / 2, m), lerp(my, ly, m)]; // a kick scales about this
        const o = (s * M + j) * 4;
        geo[o] = ox + (lerp(hx, tx, m) - ox) * jump + Math.cos(ang) * fly + (wide ? shove * (1 - m) : 0);
        geo[o + 1] = oy + (lerp(hy, ty, m) - oy) * jump + Math.sin(ang) * fly + (wide ? shove * m : shove);
        geo[o + 2] = lerp(hw, cw * full, m) * grow;
        geo[o + 3] = lerp(hh, ch * full, m) * grow;
        ink[s * M + j] = inv ? 2 : m > 0.5 || flash ? 1 : 0;
      }
    }

    // Four fills: peach rounds, orange squares, all the cream, all the dark.
    const inks = [PEACH, ORANGE, CREAM, BG];
    for (let pass = 0; pass < 4; pass++) {
      ctx.fillStyle = inks[pass];
      ctx.beginPath();
      for (let i = 0; i < M * 2; i++) {
        const side = i < M ? 0 : 1;
        if (pass < 2 ? ink[i] !== 0 || side !== pass : ink[i] !== pass - 1) continue;
        const o = i * 4;
        const [dw, dh] = [geo[o + 2], geo[o + 3]];
        if (side) ctx.rect(geo[o] - dw / 2, geo[o + 1] - dh / 2, dw, dh);
        else {
          ctx.moveTo(geo[o] + dw / 2, geo[o + 1]);
          ctx.ellipse(geo[o], geo[o + 1], dw / 2, dh / 2, 0, 0, TAU);
        }
      }
      ctx.fill();
    }
    ctx.restore();
  },
};

export default cell;
