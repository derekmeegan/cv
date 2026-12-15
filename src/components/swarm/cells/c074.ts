import { type Cell, TAU, clamp, alpha, hash, lerp, noise, smooth } from "../kit";

// The generational prompter shouts a prompt nobody can make out: all anyone
// gets is the orange waveform, a row of fat bars along one edge. The crowd of
// square dots turns it into work anyway: one huge cream word, edge to edge,
// and every other word is AURA, the one word the peach meter rates in full.
// A peach contingent grows word by word: it skips the kick, clocks off early
// to ride the shout, and turns up in full only for the last word, its own.

const BG = "#1a1410", ORANGE = "#d97757", CREAM = "#f0e6d6", PEACH = "#ffb38a";
const N = 660; // the whole crowd
const WORDS = [["AURA"], ["MEGA", "COOK"], ["AURA"], ["TOKENS"], ["AURA"], ["FAST", "MODE"], ["AURA"], ["ESCAPE"]];
const SHARE = [0.04, 0.07, 0.11, 0.15, 0.19, 0.23, 0.27, 1]; // how much of the crowd has gone rogue

// 5x7 block capitals: seven rows, five bits each, top to bottom.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], U: [17, 17, 17, 17, 17, 17, 14],
  R: [30, 17, 17, 30, 20, 18, 17], M: [17, 27, 21, 21, 17, 17, 17],
  E: [31, 16, 16, 30, 16, 16, 31], G: [14, 17, 16, 23, 17, 17, 15],
  C: [14, 17, 16, 16, 16, 17, 14], O: [14, 17, 17, 17, 17, 17, 14],
  K: [17, 18, 20, 24, 20, 18, 17], T: [31, 4, 4, 4, 4, 4, 4],
  N: [17, 25, 21, 19, 17, 17, 17], S: [15, 16, 16, 14, 1, 1, 30],
  F: [31, 16, 16, 30, 16, 16, 16], D: [30, 17, 17, 17, 17, 17, 30],
  P: [30, 17, 17, 30, 16, 16, 16],
};

// Each dot's post in the word, and the letter and row that post belongs to.
const tx = new Float32Array(N), ty = new Float32Array(N);
const tl = new Float32Array(N), trow = new Float32Array(N);
// Where each dot is, and where it is drawn once the kick has moved it.
const px = new Float32Array(N), py = new Float32Array(N);
const ox = new Float32Array(N), oy = new Float32Array(N);
// Four fixed dice per dot: rogue or not, how prompt, and two for where it strays.
const dice = [3, 5, 11, 17].map((k) => Float32Array.from({ length: N }, (_, i) => hash(i * 7 + k)));
const tip = new Float32Array(18); // how far each bar of the shout sticks out
let dw = 1, dh = 1, cw = 1, cx = 0, cy = 0; // a dot's pitch, a font cell's width, the word's middle
let madeFor = "", madeCycle = -1, flow = 0, level = 0;

/** Set the word edge to edge in its band and hand every dot a post in it. */
function layout(word: string[], w: number, h: number, unit: number, y0: number, band: number) {
  // A tall box gets a one-line word in two lines, so the letters stay fat.
  let lines = word;
  if (h > w * 1.25 && word.length === 1) {
    const half = word[0].length / 2;
    lines = [word[0].slice(0, half), word[0].slice(half)];
  }
  const cols = Math.max(...lines.map((l) => l.length)) * 6 - 1, rows = lines.length * 8 - 1;
  const cW = (w * 0.94) / cols, cH = band / rows;
  const cells: number[][] = [];
  let letter = 0;
  lines.forEach((line, li) => {
    const x0 = w * 0.03 + ((cols - (line.length * 6 - 1)) * cW) / 2;
    [...line].forEach((ch, k) => {
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++)
          if ((FONT[ch][r] >> (4 - c)) & 1)
            cells.push([x0 + (k * 6 + c) * cW, y0 + (li * 8 + r) * cH, letter, li * 8 + r]);
      letter++;
    });
  });
  // Split every lit font cell into nx by ny dots, packed tight: as many as
  // keep a dot at least 2% of the box across, and no more than the crowd has.
  const pmin = unit * 0.0245;
  let nx = Math.max(1, Math.floor(cW / pmin)), ny = Math.max(1, Math.floor(cH / pmin));
  while (cells.length * nx * ny > N && nx * ny > 1) {
    if (nx > 1 && (ny === 1 || cW / nx <= cH / ny)) nx--;
    else ny--;
  }
  let n = 0;
  for (const [x, y, l, row] of cells)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx && n < N; i++) {
        tx[n] = x + ((i + 0.5) * cW) / nx; ty[n] = y + ((j + 0.5) * cH) / ny;
        tl[n] = l; trow[n++] = row;
      }
  // Dots left over double up behind the others.
  for (let i = n; i < N; i++) { tx[i] = tx[i % n]; ty[i] = ty[i % n]; tl[i] = tl[i % n]; trow[i] = trow[i % n]; }
  dw = cW / nx; dh = cH / ny; cw = cW; cx = w / 2; cy = y0 + band / 2;
}

const cell: Cell = {
  title: "Inaudible Prompt, Immaculate Aura",
  note: "The shouted prompt is an unreadable orange waveform; the crowd spells AURA anyway, and peach dots clock off early.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const heat = clamp(f.heat), kick = clamp(f.kick), wob = clamp(f.wob);
    // One word every two bars: snapped together, held, released.
    const cycle = Math.floor(f.beat / 8), p = f.beat / 8 - cycle;
    const turn = ((cycle % 8) + 8) % 8, beatN = Math.floor(f.beat);
    const flip = turn % 4 >= 2; // every four bars the shout and the meter swap edges
    const theirs = turn === 7; // ESCAPE: the one word the rogues turn up for
    const share = SHARE[turn];
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const fresh = key !== madeFor;
    if (fresh || cycle !== madeCycle) {
      madeFor = key; madeCycle = cycle;
      layout(WORDS[turn], w, h, unit, h * (flip ? 0.3 : 0.12), h * 0.58);
    }
    flow += f.dt * (0.3 + 1.2 * heat);

    // The shout: a row of bars grown from one edge, jagged, jumping out on the kick
    // and, when it is hot, in behind the near edge of the word.
    const nb = clamp(Math.round(w / (unit * 0.11)), 7, 18);
    const zone = h * 0.24, pitch = (w * 0.94) / nb;
    const base = flip ? h * 0.03 : h * 0.97, dir = flip ? 1 : -1;
    for (let j = 0; j < nb; j++) {
      const loud = (0.2 + 0.75 * noise(j * 1.7 + f.seed, flow * 1.4, cycle * 3.3)) * (0.6 + 0.4 * heat);
      const a = loud + kick * (0.15 + 0.6 * heat) + 0.2 * wob * heat * (j & 1 ? 1 : -1);
      tip[j] = zone * clamp(a, 0.14, 1 + 0.4 * heat * heat * kick);
    }

    // Move the crowd.
    const asm = smooth(0, 0.1, p) * (1 - smooth(0.86, 0.98, p));
    const apart = (1 - asm) * (0.25 + 0.75 * heat); // how far the word falls apart
    const mode = ((cycle % 3) + 3) % 3; // how it falls apart: a drop, a burst, a scatter
    const sc = 1 + kick * (0.015 + 0.05 * heat); // the kick's jump in scale
    const hop = kick * unit * (0.008 + 0.035 * heat); // and its hop, letter against letter
    const shear = wob * heat * cw * 0.45; // the bass shears the rows
    for (let i = 0; i < N; i++) {
      const prompt = dice[1][i], r3 = dice[2][i], r4 = dice[3][i];
      const rogue = dice[0][i] < share && !theirs;
      const away = rogue && p > 0.6 + 0.22 * prompt;
      let gx: number, gy: number, rate: number;
      if (away) {
        // Clocked off early: goes and sits on a bar of the shout, and rides it.
        const j = Math.min(nb - 1, Math.floor(r3 * nb));
        gx = w * 0.03 + (j + 0.2 + 0.6 * r4) * pitch;
        gy = base + dir * (tip[j] + dh * 0.7);
        rate = 4 + 4 * heat;
      } else {
        // At work: the post in the word, or somewhere else when the word comes apart.
        const k = apart * smooth(prompt * 0.5, prompt * 0.5 + 0.5, 1 - asm);
        let hx: number, hy: number;
        if (mode === 0) { hx = tx[i] + (r3 - 0.5) * w * 0.3; hy = base + dir * zone * r4 * 1.1; }
        else if (mode === 1) { hx = cx + (tx[i] - cx) * (1.5 + 1.6 * r3); hy = cy + (ty[i] - cy) * (1.5 + 1.6 * r3) + (r4 - 0.5) * h * 0.2; }
        else { hx = w * r3; hy = h * r4; }
        gx = lerp(tx[i], hx, k); gy = lerp(ty[i], hy, k);
        rate = (6 + 10 * heat) * (0.6 + 0.8 * prompt);
      }
      const e = fresh ? 1 : 1 - Math.exp(-rate * f.dt);
      px[i] += (gx - px[i]) * e; py[i] += (gy - py[i]) * e;
      if (rogue) {
        // Rogues feel neither the kick nor the bass: the word jumps and they stay put.
        ox[i] = px[i]; oy[i] = py[i];
      } else {
        const ripple = Math.sin(flow * 1.5 + (tx[i] / w) * TAU) * dh * (0.2 + 0.4 * heat);
        ox[i] = cx + (px[i] - cx) * sc + Math.sin(trow[i] * 0.7 + f.beat * Math.PI) * shear;
        oy[i] = cy + (py[i] - cy) * sc + ((tl[i] + beatN) & 1 ? hop : -hop) + ripple;
      }
    }

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // The shout's bars, solid orange; on the kick they fatten into one slab.
    const fat = clamp(0.72 + 0.3 * kick * (0.3 + 0.7 * heat));
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    for (let j = 0; j < nb; j++)
      ctx.rect(w * 0.03 + (j + (1 - fat) / 2) * pitch, flip ? base : base - tip[j], pitch * fat, tip[j]);
    ctx.fill();

    // The aura meter on the far edge: full for AURA, a third for real work, nothing for ESCAPE.
    const target = asm * (theirs ? 0 : WORDS[turn][0] === "AURA" ? 1 : 0.3);
    level = fresh ? target : level + (target - level) * (1 - Math.exp(-5 * f.dt));
    const nm = clamp(Math.round(w / (unit * 0.09)), 9, 24), mp = (w * 0.94) / nm;
    const lit = Math.round(nm * clamp(level + 0.12 * kick * heat));
    const my = h * (flip ? 0.925 : 0.025), mh = h * 0.05;
    for (const on of [false, true]) {
      ctx.fillStyle = on ? PEACH : alpha(ORANGE, 0.7);
      ctx.beginPath();
      for (let j = on ? 0 : lit; j < (on ? lit : nm); j++)
        ctx.rect(w * 0.03 + (j + 0.1) * mp, on ? my : my + mh * 0.3, mp * 0.8, on ? mh : mh * 0.4);
      ctx.fill();
    }

    // The crowd, on top of everything: cream at work, swelling shut on the kick
    // so the letters go solid; peach for the rogues, who do not swell for anyone.
    const swell = Math.min(1.03, 0.84 + 0.1 * heat + kick * (0.04 + 0.1 * heat));
    const pass = (ink: string, rogues: boolean, s: number) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      for (let i = 0; i < N; i++)
        if (dice[0][i] < share === rogues) ctx.rect(ox[i] - (dw * s) / 2, oy[i] - (dh * s) / 2, dw * s, dh * s);
      ctx.fill();
    };
    pass(CREAM, false, swell);
    pass(PEACH, true, theirs ? swell : 0.84);
    ctx.restore();
  },
};

export default cell;
