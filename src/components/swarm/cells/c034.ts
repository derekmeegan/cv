import { type Cell, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// The impossible order, filled by a crowd of fat dots: six wheels, two
// doors, four seats in one row, no back seats. The crowd sweeps in and packs
// itself into a sedan, then a supercar, then a tank, then the department's
// name, each as wide as the box, and falls apart between orders. A few dots
// in every build quietly peel off and float away while nobody is looking.

const BG = "#1a1410";
const INK = ["", "#f0e6d6", "#d97757", "#ffb38a"]; // by tag: 1 body, 2 wheels, 3 doors and seats
const P = 0.05; // from one dot to the next, where a vehicle is 2 wide
const WX = [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8]; // six wheels in a row
const WY = 0.3; // how low the axles sit
const WORD = ["### ### ##  ###", "#   # # # # #  ", "#   ### ##  ###", "#   # # # #   #", "### # # # # ###"]; // CARS

type Tag = (x: number, y: number) => number;
interface Shape { x: number[]; y: number[]; g: number[]; n: number }

const box = (x: number, y: number, a: number, b: number, c: number, d: number) =>
  x >= a && x <= c && y >= b && y <= d;
// A slab from y0 down to y1 whose sides run from l0..r0 at the top to l1..r1.
const slab = (x: number, y: number, y0: number, y1: number, l0: number, r0: number, l1: number, r1: number) => {
  const k = (y - y0) / (y1 - y0);
  return k >= 0 && k <= 1 && x >= lerp(l0, l1, k) && x <= lerp(r0, r1, k);
};
const wheel = (x: number, y: number) => WX.some((c) => Math.hypot(x - c, y - WY) < 0.14);
const seat = (x: number, at: number[]) => at.some((s) => Math.abs(x - s) < 0.035);

// The sedan: a long body, a cabin, two doors, four heads in the one window.
const sedan: Tag = (x, y) => {
  if (wheel(x, y)) return 2;
  if (slab(x, y, -0.43, -0.15, -0.3, 0.26, -0.43, 0.4))
    return y > -0.31 && seat(x, [-0.3, -0.15, 0.07, 0.22]) ? 3 : Math.abs(x + 0.04) < 0.035 ? 1 : 0;
  if (box(x, y, -0.46, -0.04, -0.08, 0.2) || box(x, y, 0.02, -0.04, 0.4, 0.2)) return 3;
  if (slab(x, y, -0.5, -0.1, -0.38, 0.32, -0.56, 0.52)) return 1;
  return box(x, y, -0.96, -0.1, 0.96, 0.26) && y > -0.1 + Math.max(0, Math.abs(x) - 0.78) * 0.8 ? 1 : 0;
};

// The supercar: a wedge with a wing on the back, and still six wheels.
const roof = (x: number) =>
  x < -0.3 ? -0.06 : x < -0.12 ? lerp(-0.06, -0.34, (x + 0.3) / 0.18) : x < 0.1 ? -0.34 : lerp(-0.34, 0.1, (x - 0.1) / 0.87);
const supercar: Tag = (x, y) => {
  if (wheel(x, y)) return 2;
  if (box(x, y, -0.08, roof(x) + 0.07, 0.42, -0.04)) return y > -0.15 && seat(x, [-0.04, 0.09, 0.22, 0.35]) ? 3 : 0;
  if (box(x, y, -0.36, 0, -0.06, 0.19) || box(x, y, 0, 0, 0.3, 0.19)) return 3;
  if (box(x, y, -0.98, -0.42, -0.64, -0.33) || box(x, y, -0.87, -0.33, -0.77, -0.06)) return 1;
  return Math.abs(x) <= 0.97 && y >= roof(x) && y <= 0.26 ? 1 : 0;
};

// The tank: hull, turret, gun, a track under the wheels, the seats on the roof.
const tank: Tag = (x, y) => {
  if (wheel(x, y)) return 2;
  if (box(x, y, -0.32, -0.56, 0.2, -0.47) && seat(x, [-0.27, -0.13, 0.01, 0.15])) return 3;
  if (box(x, y, -0.58, -0.1, -0.28, 0.1) || box(x, y, 0.3, -0.1, 0.6, 0.1)) return 3;
  if (box(x, y, 0.2, -0.37, 1, -0.27) || slab(x, y, -0.45, -0.16, -0.32, 0.22, -0.42, 0.34)) return 1;
  if (slab(x, y, -0.16, 0.02, -0.82, 0.86, -0.97, 0.97)) return 1;
  return box(x, y, -0.97, 0.02, 0.97, 0.2) || box(x, y, -0.9, 0.44, 0.9, 0.49) ? 1 : 0;
};

// The department's name in letters three dots thick, the S in the other ink.
const word: Tag = (x, y) => {
  const col = Math.floor((x + 0.97) / (1.94 / 15)), row = Math.floor((y + 0.54) / 0.2);
  return WORD[row]?.[col] === "#" ? (col > 11 ? 3 : 1) : 0;
};

// Every dot of a packed grid that falls inside the shape, row by row.
function build(tag: Tag): Shape {
  const s: Shape = { x: [], y: [], g: [], n: 0 };
  for (let r = 0; r < 26; r++)
    for (let c = 0; c < 41; c++) {
      const x = -1 + (c + (r % 2) / 2) * P, y = -0.58 + r * P * 0.866, g = tag(x, y);
      if (g) { s.x.push(x); s.y.push(y); s.g.push(g); s.n++; }
    }
  return s;
}

const SHAPES = [sedan, supercar, tank, word].map(build);
const ROWS = 3; // a tall box stacks up to three orders
const DOTS = Math.max(...SHAPES.map((s) => s.n)) + 60; // one crew: the biggest order, and some spare hands
const RND = Float32Array.from({ length: DOTS * ROWS * 5 }, (_, i) => hash(i + 34));
const CAP = DOTS * ROWS + 400;
const PX = new Float32Array(CAP), PY = new Float32Array(CAP), PR = new Float32Array(CAP);
const PC = new Uint8Array(CAP);
let spin = 0; // how far the wheels have turned
let road = 0; // how far the road has run

const cell: Cell = {
  title: "Six wheels, two doors, no back seats",
  note: "A crowd of dots packs itself into the impossible order: sedan, supercar, tank, CARS. A few quietly walk off the job.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, wob } = f;
    const heat = clamp(f.heat);
    const rows = clamp(Math.round(h / (0.6 * w)), 1, ROWS);
    const S = Math.min(w * 0.47, (h / rows) * 0.78); // one unit of vehicle, in pixels
    spin += f.dt * (1 + 7 * heat);
    road += f.dt * (0.2 + 1.8 * heat);
    // What a kick does: every dot swells, the body hops on its springs, the
    // whole thing jumps in scale and is shoved sideways, and the inks swap
    // (wheels and road go cream; when it is hot the bodywork and the trim trade too).
    const hit = kick > 0.78 - 0.45 * heat;
    const base = Math.max(Math.min(w, h) * 0.01, 0.5 * P * S * (0.9 + 0.22 * heat + kick * (0.1 + 0.2 * heat)));
    const sc = S * (1 + kick * (0.02 + 0.07 * heat));
    const shove = (Math.floor(beat) % 2 ? 1 : -1) * kick * (0.01 + 0.05 * heat);
    const hop = kick * (0.015 + 0.05 * heat);
    const tilt = (wob - 0.5) * (0.02 + 0.08 * heat); // the bass rocks it nose to tail
    const jit = kick * heat * heat * 0.05;
    const sn = Math.sin(spin), cs = Math.cos(spin);
    let n = 0;

    for (let r = 0; r < rows; r++) {
      // Each row takes a new order every two bars, two beats after the row above.
      const q = beat / 8 + r * 0.25;
      const k = Math.floor(q), u = q - k;
      const si = (k + r) % 4;
      const sh = SHAPES[si];
      const flip = si < 3 && hash(k * 7 + r) < 0.5 ? -1 : 1; // which way it faces this time
      const cy = (h * (r + 0.5)) / rows;
      for (let i = 0; i < DOTS; i++) {
        const o = (r * DOTS + i) * 5;
        const h1 = RND[o], h2 = RND[o + 1], h3 = RND[o + 2], h4 = RND[o + 3], h5 = RND[o + 4];
        // Where it loiters when it has no place in the order: anywhere in the box.
        const drift = h3 + t * (h4 - 0.5) * 0.05;
        let x = (drift - Math.floor(drift)) * w;
        let y = (h5 + 0.05 * Math.sin(t * (0.4 + h4) + h3 * TAU)) * h;
        let c = 2, rad = base;
        if (i >= sh.n) {
          if (h1 > 0.4 + 0.6 * heat) continue; // spare hands: more of them turn up as it heats
        } else {
          const g = sh.g[i], sx = (sh.x[i] + 1) / 2;
          let tx = sh.x[i] * flip, ty = sh.y[i];
          // The build sweeps along the vehicle, and so does the falling apart.
          const d0 = 0.02 + sx * 0.07 + h1 * 0.02, d1 = 0.84 + sx * 0.06 + h1 * 0.02;
          const a = smooth(d0, d0 + 0.08, u) * (1 - smooth(d1, d1 + 0.08, u));
          c = g;
          if (g === 2) {
            // Wheels stay on the road, throb with the bass, and show a spoke turning.
            const wi = clamp(Math.round((sh.x[i] + 0.8) / 0.32), 0, 5);
            if (Math.abs((sh.x[i] - WX[wi]) * sn - (ty - WY) * cs) < 0.03) c = 1;
            rad *= 1 + 0.25 * wob * (0.3 + 0.7 * heat);
          } else {
            ty += tilt * tx - hop;
            if (g === 1 && h2 < 0.04 + 0.1 * heat) {
              // Going rogue: it slips out of the bodywork and drifts up and away.
              const creep = smooth(0.25, 0.8, u);
              tx += creep * (h4 - 0.35) * 0.6;
              ty -= creep * (0.1 + 0.35 * h5);
              if (creep > 0.02) c = 3;
            }
          }
          tx += (h4 - 0.5) * jit + shove;
          ty += (h5 - 0.5) * jit;
          x = lerp(x, w / 2 + tx * sc, a);
          y = lerp(y, cy + ty * sc, a);
          if (hit) c = c === 2 ? 1 : heat < 0.45 ? c : c === 1 ? 3 : 1;
        }
        PX[n] = x; PY[n] = y; PR[n] = rad; PC[n++] = c;
      }
      // The road under it: two rows of dots from edge to edge, dashes running.
      const half = w / (2 * S);
      for (let j = 0; j < 2; j++)
        for (let xu = -half + (j * P) / 2; xu < half + P && n < CAP; xu += P) {
          const d = (xu + road) / 0.5;
          if (d - Math.floor(d) > 0.6) continue;
          PX[n] = w / 2 + xu * S; PY[n] = cy + (0.55 + j * P * 0.866) * S; PR[n] = base; PC[n++] = hit ? 1 : 2;
        }
    }

    ctx.save();
    ctx.fillStyle = alpha(BG, 1 - 0.45 * heat); // hotter leaves a smear behind
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = alpha(INK[2], kick ** 3 * heat * 0.2); // the room flashes on the kick
    ctx.fillRect(0, 0, w, h);
    // One fill an ink: the loose crowd and wheels first, bodywork over them, trim last.
    for (const c of [2, 1, 3]) {
      ctx.fillStyle = INK[c];
      ctx.beginPath();
      for (let i = 0; i < n; i++)
        if (PC[i] === c) {
          ctx.moveTo(PX[i] + PR[i], PY[i]);
          ctx.arc(PX[i], PY[i], PR[i], 0, TAU);
        }
      ctx.fill();
    }
    ctx.restore();
  },
};

export default cell;
