import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// IS THIS THE BOARD MEETING? A new hire is sent down the corridor and knows
// neither the door nor the code words. The corridor is always there: a dozen
// bright frames, each the box shrunk toward a vanishing point, drawn fresh
// every frame from outside the edge down to the lit door. Feedback is the
// light in it: the last picture is copied back a little bigger (edges smear
// toward you, furthest on the kick) and, on the kick, once more as a ghost.
// A bar for each stop on the way: BOARD MEETING straight on, ON BREAK (every
// other frame sits down), CODE WORDS (held, twisted, strobing) and MEGA COOK
// (the wrong door: it all runs in reverse, and the copy comes back smaller).

const BG = "#020b05";
const HOT = "#00ff66";
const DIM = "#0a7a3a";
const PALE = "#d5ffe3";

const Q = 0.7; // each frame is this times the size of the one outside it
const LNQ = Math.log(1 / Q);
const STOPS = ["BOARD MEETING", "ON BREAK", "CODE WORDS", "MEGA COOK"];
const GUESSES = ["SCOPE?", "MAIN?", "MEGA COOK?", "FAST MODE?", "IS IT FIXED?", "USE GIT?", "SWARM IT?", "AURA?"];

let madeFor = ""; // the box the canvas was last wiped for
let scroll = 0; // how far the frames have come at you, in frames (kept in 0..2)
let lastKick = 0;
let hits = 0; // kicks so far: which frames flash, and which way the shove goes
let laidFor = ""; // the sign the rows below were set for
let rows: string[] = [];
let px = 10; // the sign's type size
let span = 1; // its longest row, in letters

const num = (v: number, or: number) => (Number.isFinite(v) ? v : or);

// What a bar asks: [vanishing x, y, frames sat down, twist a frame, held still, direction].
function plan(bar: number, seed: number): number[] {
  const stage = bar & 3;
  const side = hash((bar >> 2) * 5 + seed * 7) < 0.5 ? -1 : 1;
  if (stage === 0) return [0.5 + 0.08 * side, 0.46, 0, 0, 0, 1];
  if (stage === 1) return [0.5 - 0.2 * side, 0.64, 1, -0.03 * side, 0, 1];
  if (stage === 2) return [0.5, 0.5, 0, 0.1 * side, 1, 1];
  return [0.5 + 0.18 * side, 0.36, 0, 0, 0, -1.3];
}

// One band of a frame: between the box shrunk to s0 and to s1 about the vanishing
// point (x, y), where the origin is. The inner edge is wound backwards: a hole.
function ring(ctx: CanvasRenderingContext2D, ink: string, w: number, h: number, x: number, y: number, s0: number, s1: number) {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.rect(-x * s0, -y * s0, w * s0, h * s0);
  ctx.moveTo(-x * s1, -y * s1);
  ctx.lineTo(-x * s1, (h - y) * s1);
  ctx.lineTo((w - x) * s1, (h - y) * s1);
  ctx.lineTo((w - x) * s1, -y * s1);
  ctx.closePath();
  ctx.fill();
}

// Break a term into the rows that let its capitals be biggest in this box.
function lay(term: string, w: number, h: number) {
  const words = term.split(" ");
  px = 0;
  for (let m = 0; m < 1 << (words.length - 1); m++) {
    const set = [words[0]];
    for (let i = 1; i < words.length; i++) {
      if ((m >> (i - 1)) & 1) set.push(words[i]);
      else set[set.length - 1] += " " + words[i];
    }
    let longest = 1;
    for (const row of set) longest = Math.max(longest, row.length);
    const size = Math.min((0.84 * w) / (longest * 0.62), (0.4 * h) / (set.length * 0.95), 0.26 * h);
    if (size > px) {
      px = size;
      rows = set;
      span = longest;
    }
  }
}

const cell: Cell = {
  title: "Is This the Board Meeting?",
  note: "A new hire sent to find the BOARD MEETING, guessing at code words down a corridor that never gets any shorter.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const heat = clamp(num(f.heat, 0));
    const wob = clamp(num(f.wob, 0.5));
    const kick = clamp(num(f.kick, 0));
    const dt = clamp(num(f.dt, 0.016), 0, 0.1);
    const beat = num(f.beat, 0);
    const beatN = Math.floor(beat);
    const part = beat - beatN; // how far through this beat
    const bar = Math.floor(beat / 4);
    const inBar = beatN - bar * 4;
    const hit = Math.pow(kick, 0.7);
    if (kick > lastKick + 0.25) hits = (hits + 1) % 4096;
    lastKick = kick;
    // The slow change: over a bar's first beat the corridor moves from what the last bar asked.
    const was = plan(bar - 1, f.seed);
    const now = plan(bar, f.seed);
    const turn = smooth(0, 1, beat - bar * 4);
    const ask = (i: number) => lerp(was[i], now[i], turn);
    const hold = ask(4);
    const dir = ask(5);
    const twist = ask(3) * (0.6 + 0.6 * wob); // the bass twists the corridor

    // The frames come at you (away from you, reversed), and jump in scale on every kick.
    const speed = dir * ((0.25 + 0.6 * heat) * (1 - 0.75 * hold) + (2 + 4 * heat) * kick * kick);
    scroll = num(scroll + speed * dt, 0);
    scroll -= 2 * Math.floor(scroll / 2);
    const turns = Math.floor(scroll);
    const p = scroll - turns;
    // The vanishing point sways with the bass and is shoved by the kick, a new way each time.
    const way = hash(hits * 13 + f.seed) * TAU;
    const shove = kick * unit * (0.02 + 0.04 * heat);
    const x = clamp(ask(0) + (wob - 0.5) * 0.05 * (0.4 + heat), 0.25, 0.75) * w + Math.cos(way) * shove;
    const y = clamp(ask(1), 0.27, 0.73) * h + Math.sin(way) * shove;
    ctx.save();
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    }
    // Feedback: the last picture again, scaled by as far as the frames have moved and then
    // some (smaller, reversed). Then it sinks into the dark: a smear lasts about an eighth of a second.
    const z = clamp(Math.exp((speed * LNQ + dir * (0.4 + 1.2 * heat + 4 * kick * kick)) * dt), 0.84, 1.2);
    ctx.drawImage(ctx.canvas, x * (1 - z), y * (1 - z), w * z, h * z);
    ctx.fillStyle = alpha(BG, clamp(1 - Math.exp(-dt / (0.1 + 0.06 * heat)), 0.08, 1));
    ctx.fillRect(0, 0, w, h);

    // The corridor, fresh every frame. Going inward, a frame is a wide HOT
    // band, a PALE trim, a DIM band and a dark gap the smear glows into. Of
    // the box, about: HOT 28%, PALE 16%, DIM 21% quiet; 40%, 15%, 20% at the drop.
    const wide = 0.22 + 0.1 * heat;
    const trim = 0.12 + 0.05 * wob;
    const q = [wide, wide + 0.06, wide + 0.06 + trim, wide + 0.29, wide + 0.53].map((u) => Math.pow(Q, u));
    const drop = ask(2) * h * 0.08 * (1 + 0.6 * kick); // ON BREAK: how far a frame sits down
    for (let k = -2; k <= 12; k++) {
      const u = k - p;
      const s = Math.pow(Q, u);
      if (s < 0.05) break;
      const odd = (k + turns) & 1;
      ctx.save();
      ctx.translate(x, y + (odd ? drop * s : 0));
      ctx.rotate(twist * u);
      ring(ctx, alpha(DIM, 0.85), w, h, x, y, s * q[3], s * q[4]);
      ring(ctx, HOT, w, h, x, y, s, s * q[0]);
      ring(ctx, PALE, w, h, x, y, s * q[1], s * q[2]);
      // The hit: dim bands light up, every other frame goes pale (which, swaps each kick; held, they stay pale).
      if (hit > 0.03) ring(ctx, alpha(HOT, 0.55 * hit), w, h, x, y, s * q[3], s * q[4]);
      const lit = odd === (hits & 1) ? Math.max(hit, 0.8 * hold) : 0;
      if (lit > 0.03) ring(ctx, alpha(PALE, lit), w, h, x, y, s, s * q[0]);
      ctx.restore();
    }
    // The lit door at the far end: it swells on the kick.
    const door = 0.07 + 0.05 * hit;
    ctx.fillStyle = PALE;
    ctx.fillRect(x * (1 - door), y * (1 - door), w * door, h * door);

    // Feedback again, on the kick: the whole corridor as a ghost, a size up.
    if (hit > 0.05) {
      const e = 1 + (0.05 + 0.07 * heat) * hit;
      ctx.globalAlpha = 0.42 * hit;
      ctx.drawImage(ctx.canvas, x * (1 - e), y * (1 - e), w * e, h * e);
      ctx.globalAlpha = 1;
    }

    // The sign: the stop on beats one and three, the new hire's guess (?) on beat four.
    const guess = inBar === 3;
    if (inBar === 0 ? part < 0.85 : inBar === 2 ? part < 0.6 : guess && part < 0.75) {
      const term = guess ? GUESSES[Math.floor(hash(bar * 31 + f.seed) * GUESSES.length)] : STOPS[bar & 3];
      if (`${term}|${key}` !== laidFor) {
        laidFor = `${term}|${key}`;
        lay(term, w, h);
      }
      // Capitals at least an eighth of the box high: stretched tall in a narrow box.
      const tall = clamp((0.13 * h) / (0.72 * px), 1, 2.4);
      const pitch = px * 0.95;
      const pw = Math.min(w * 0.96, span * px * 0.62 + px * 0.6);
      const ph = rows.length * pitch * tall + px * 0.25;
      const rule = Math.max(unit * 0.022, px * 0.1);
      const inX = pw / 2 + w * 0.02; // how near the edges its middle may come
      const inY = ph / 2 + rule + h * 0.03;
      ctx.translate(clamp(lerp(w / 2, x, 0.5), inX, w - inX), clamp(lerp(h / 2, y, 0.6), inY, h - inY));
      if (guess) ctx.rotate(hash(bar * 7 + 3) < 0.5 ? -0.05 : 0.05); // not sure of itself
      const grow = lerp(0.72, 1, smooth(0, 0.16, part)) * (1 + 0.1 * kick); // it arrives, and pops
      ctx.scale(grow, grow);
      // A dark plate the corridor still shows through, ruled above and below.
      ctx.fillStyle = alpha(BG, 0.66);
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.fillStyle = guess ? HOT : PALE;
      ctx.fillRect(-pw / 2, -ph / 2 - rule, pw, rule);
      ctx.fillRect(-pw / 2, ph / 2, pw, rule);
      ctx.scale(1, tall);
      ctx.font = `800 ${px.toFixed(1)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = px * 0.2;
      ctx.strokeStyle = BG;
      for (let i = 0; i < rows.length; i++) {
        const ty = (i - (rows.length - 1) / 2) * pitch + px * 0.04;
        ctx.strokeText(rows[i], 0, ty, w * 0.9);
        ctx.fillText(rows[i], 0, ty, w * 0.9);
      }
    }
    ctx.restore();
  },
};

export default cell;
