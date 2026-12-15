import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// The company seal, split down the middle by the division of labour.
// One half is the prompt side: fat cream arcs, broken into words, lines of
// prompt scrolling round the centre. The other half is the execute side: heavy
// clay wedges that ratchet one slot round on every kick drum. In the middle
// sits a cream seal band with a motto stamped out of it, and a hub whose peach
// core pops on the kick drum. One peach wedge takes no orders at all: it
// glides the wrong way, smoothly, through both departments.
//
// Coverage, worked out for a 1.55:1 box of height 1 (area 1.55):
//   seal band, less its letters      0.33  -> 21%
//   hub ring and core                0.13  ->  9%
//   wedges, 31% to 41% of their half 0.12 to 0.16 -> 8 to 10%
//   arcs, 24% to 35% of their half   0.09 to 0.14 -> 6 to 9%
//   the rogue wedge                  0.04 to 0.08 -> 3 to 5%
// so about 46% at heat 0 and 54% at heat 1, near 62% at the top of a kick drum.

const BG = "#1a1410";
const CLAY = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

// What the seal can say, and how many sectors the wheel has: the next of
// each comes up every two bars (ESCAPE only while the heat is up: see `calm`).
const PHRASES = ["MAKE NO MISTAKES ", "SWARM HARDER ", "IS IT FIXED ", "ESCAPE "];
const SECTORS = [12, 16, 12, 20];

// Kept between frames: two angles, a drum count, the last kick level and a
// flag. None of it is in pixels, so a new box size needs nothing redone.
let spin = 0; // the wheel's slow turn
let rogue = 0; // where the rogue wedge points
let drums = 0; // kick drums heard so far
let prevKick = 0;
let started = false;

// How far the dividing line leans in a given two-bar stretch.
const lean = (seg: number, seed: number) =>
  (Math.floor(hash(seg * 7 + seed) * 5) - 2) * 0.24;

const disc = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};

const cell: Cell = {
  title: "Seal of the division of labour",
  note: "Prompts scroll round one side, wedges execute on the other, and one wedge takes no orders and drifts the other way.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat, dt, seed } = f;
    if (!started) {
      started = true;
      rogue = 0.7 + hash(seed) * 0.6;
    }
    // The kick level only decays between drums, so any rise is a new drum.
    if (kick > prevKick + 0.05) drums++;
    prevKick = kick;
    spin += dt * (0.05 + 0.16 * heat);
    rogue -= dt * (0.07 + 0.3 * heat);

    // Every eight beats: the next sector count and phrase, and a fresh lean.
    const seg = Math.floor(beat / 8);
    const bar = Math.floor(beat / 4);
    const into = smooth(0, 1, (beat - seg * 8) / 1.5);
    const pick = (((seg + seed) % 4) + 4) % 4;
    const N = SECTORS[pick];
    const slot = TAU / N;
    const phi =
      (w >= h ? 0 : Math.PI / 2) +
      lerp(lean(seg - 1, seed), lean(seg, seed), into) +
      (wob - 0.5) * 0.08;

    // The seal is sized from the box height, so its capitals stay tall.
    const R = Math.hypot(w, h) * 0.55; // past every corner
    const sc = 1 + 0.06 * kick; // the whole seal jumps on the kick drum
    const rT = h * 0.3 * Math.max(1, Math.pow(w / h, 0.4)) * sc;
    const th = h * 0.18 * sc; // band thickness
    const gap = h * 0.035; // the dark seams between things
    const r0 = rT + th / 2 + gap; // where the outer field begins
    // One slot for the wedges, one step for the lines, per kick drum: nearly
    // all of it done in the first half of the kick level's fall.
    const ratchet = drums - kick * kick * kick;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(phi);
    ctx.lineCap = "butt";

    // Execute side: every other sector a solid clay wedge. The kick drum
    // flashes the whole half, fattens the wedges and clicks them on a slot.
    ctx.save();
    ctx.beginPath();
    ctx.rect(gap / 2, -R, R, R * 2);
    ctx.clip();
    ctx.fillStyle = alpha(CLAY, 0.3 * kick);
    ctx.fillRect(0, -R, R, R * 2);
    const half = (slot * (0.62 + 0.2 * heat + 0.18 * kick)) / 2;
    ctx.fillStyle = CLAY;
    ctx.beginPath();
    for (let i = 0; i < N; i += 2) {
      const a = spin + (ratchet + i) * slot;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, a - half, a + half);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();

    // Prompt side: thick cream arcs broken into words, each ring scrolling
    // the other way from its neighbour. Rewritten every bar.
    ctx.save();
    ctx.beginPath();
    ctx.rect(-R - gap / 2, -R, R, R * 2);
    ctx.clip();
    const step = h * 0.115;
    const rings = Math.ceil((R - r0) / step);
    const ink = 0.52 + 0.16 * heat; // how much of each line is written
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = step * (0.46 + 0.06 * heat + 0.16 * kick);
    for (let k = 0; k < rings; k++) {
      const dir = k % 2 ? 1 : -1;
      const r = r0 + (k + 0.5) * step + (wob - 0.5) * h * 0.016 * dir;
      const dash: number[] = [];
      for (let j = 0; j < 4; j++) {
        const word = h * (0.1 + 0.3 * hash(k * 31 + j * 7 + bar * 3 + seed));
        dash.push(word, Math.max(h * 0.04, (word * (1 - ink)) / ink));
      }
      ctx.setLineDash(dash);
      ctx.lineDashOffset = dir * (spin * r * 1.5 + ratchet * h * 0.12);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // The rogue: a peach wedge that ignores the seam, the slots and the
    // kick drum. It drifts backwards and swells on the off-beat instead.
    const offbeat = clamp(1 - (((beat + 0.5) % 1) + 1) % 1 * 2.5);
    const rw = 0.17 + 0.12 * heat + 0.05 * offbeat;
    const ra = rogue - phi;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, R, ra - rw, ra + rw);
    ctx.closePath();
    ctx.strokeStyle = BG;
    ctx.lineWidth = gap * 1.2;
    ctx.stroke();
    ctx.fillStyle = PEACH;
    ctx.fill();

    // Clear the middle, then the seal band: the biggest form, in cream.
    ctx.fillStyle = BG;
    disc(ctx, 0, 0, r0);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = th;
    ctx.beginPath();
    ctx.arc(0, 0, rT, 0, TAU);
    ctx.stroke();

    // The motto, stamped out of the band in the dark, tops outward. One
    // letter, picked afresh each stretch, is set upside down: a mistake.
    // While it is too quiet to say ESCAPE, its turn goes to the first phrase.
    const calm = pick === 3 && heat < 0.35;
    const phrase = PHRASES[calm ? 0 : pick];
    const len = phrase.length;
    const reps = Math.max(1, Math.floor((TAU * rT) / sc / (len * h * 0.108)));
    const L = len * reps;
    let flip = Math.floor(hash(seg * 13 + seed + 5) * L);
    if (phrase[flip % len] === " ") flip = (flip + 1) % L;
    const px = h * 0.17 * sc;
    ctx.font = `800 ${px}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = BG;
    for (let i = 0; i < L; i++) {
      const ch = phrase[i % len];
      if (ch === " ") continue;
      ctx.save();
      ctx.rotate(-spin * 0.6 - phi - Math.PI / 2 + (i / L) * TAU);
      ctx.translate(rT, 0);
      ctx.rotate(Math.PI / 2 + (i === flip ? Math.PI : 0));
      ctx.fillText(ch, 0, px * 0.04);
      ctx.restore();
    }

    // The hub: a clay ring cut by the dividing line, and a peach core, set
    // off-centre, that pops on the kick drum and rides the wheel's slow turn.
    const rh = rT - th / 2 - gap;
    ctx.fillStyle = CLAY;
    disc(ctx, 0, 0, rh);
    ctx.fillStyle = BG;
    disc(ctx, 0, 0, rh * 0.52);
    ctx.strokeStyle = BG;
    ctx.lineWidth = gap;
    ctx.beginPath();
    ctx.moveTo(0, -rh * 1.02);
    ctx.lineTo(0, rh * 1.02);
    ctx.stroke();
    ctx.fillStyle = PEACH;
    disc(ctx, Math.cos(spin) * rh * 0.14, Math.sin(spin) * rh * 0.14, rh * (0.26 + 0.14 * kick));
    ctx.restore();
  },
};

export default cell;
