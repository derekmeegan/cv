import { type Cell, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// ON BREAK. The staff were told to test the brick game. A crowd of big cream
// dots spells ON BREAK edge to edge, and the sign itself is the brick wall:
// a ball bounces between the top and a paddle, shouldering the letters apart
// as it goes. Every few bars the crowd scatters and comes back as the alibi,
// MEGA COOK. Behind them the office sits in rows of orange dots.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

// A 5x7 dot font, only the letters the two signs need ("#" is a dot).
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".###."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
};

// Each sign, with the ways it may be broken into lines: wide boxes take the
// first, tall boxes the second, whichever makes the dots biggest.
const SIGNS = [
  [["ON", "BREAK"], ["ON", "BRE", "AK"]],
  [["MEGA", "COOK"], ["ME", "GA", "CO", "OK"]],
];

// A sign laid out: where every dot goes (x, y, which line) and how many lines.
interface Sign {
  pts: number[][];
  lines: number;
}

let madeFor = "";
let p = 1; // the pitch: one dot of the font, and one desk of the office grid
let cy = 0; // the height of the middle row of every sign
let signs: Sign[] = [];
let n = 0; // dots in the crowd
let px = new Float32Array(0);
let py = new Float32Array(0);

// How big a dot can be if these lines are to fit the box.
const fit = (o: string[], w: number, h: number) =>
  Math.min((0.94 * w) / (Math.max(...o.map((s) => s.length)) * 6 - 1), (0.8 * h) / (o.length * 8 - 1));

// Rows and columns are odd in number, so every dot lands on the office grid.
function lay(o: string[], w: number): Sign {
  const pts: number[][] = [];
  const rows = o.length * 8 - 1;
  o.forEach((line, li) => {
    const cols = line.length * 6 - 1;
    [...line].forEach((ch, ci) => {
      FONT[ch].forEach((row, r) => {
        for (let c = 0; c < 5; c++) {
          if (row[c] !== "#") continue;
          pts.push([w / 2 + (ci * 6 + c - (cols - 1) / 2) * p, cy + (li * 8 + r - (rows - 1) / 2) * p, li]);
        }
      });
    });
  });
  return { pts, lines: o.length };
}

function setup(w: number, h: number) {
  const best = SIGNS.map((opts) => opts.reduce((a, b) => (fit(b, w, h) > fit(a, w, h) ? b : a)));
  p = Math.min(...best.map((o) => fit(o, w, h)));
  cy = h * 0.46; // a little high: the paddle needs the bottom edge
  signs = best.map((o) => lay(o, w));
  n = Math.max(...signs.map((s) => s.pts.length));
  px = new Float32Array(n);
  py = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    px[i] = hash(i * 31 + 7) * w;
    py[i] = hash(i * 57 + 3) * h;
  }
}

// 0 at whole numbers, 1 half way between: how a ball goes back and forth.
const tri = (u: number) => 1 - Math.abs(2 * (u - Math.floor(u)) - 1);

const cell: Cell = {
  title: "Testing, allegedly",
  note: "Told to test the brick game, the staff spell ON BREAK and bat a ball through their own sign.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat } = f;
    const key = `${w}x${h}`;
    if (key !== madeFor) {
      madeFor = key;
      setup(w, h);
    }
    const bi = Math.floor(beat);
    const fr = beat - bi;

    // Sixteen beats: ten of ON BREAK, six of the alibi. Around each change
    // the crowd falls apart; when it is hot the downbeat knocks it loose too.
    const c = ((beat % 16) + 16) % 16;
    const wi = c < 10 ? 0 : 1;
    const since = wi ? c - 10 : c;
    const left = wi ? 16 - c : 10 - c;
    const burst = bi % 4 === 0 ? kick * heat * heat * 0.55 : 0;
    const apart = Math.max(1 - smooth(0, 0.8, since), smooth(0, 0.7, 0.7 - left), burst);
    const change = Math.floor(beat / 16) * 2 + wi + (left < since ? 1 : 0);
    const sign = signs[wi];

    // The ball: off the top on even beats, off the paddle on odd ones.
    const top = p * 1.2;
    const bot = h - p * 2.6;
    const ballX = (b: number) => p * 1.6 + (w - p * 3.2) * tri(b * 0.19 + f.seed * 0.37);
    const bx = ballX(beat);
    const by = lerp(top, bot, tri(beat / 2));
    // Where it last bounced: the shock ring spreads from there.
    const ix = ballX(bi);
    const iy = bi % 2 ? bot : top;

    ctx.save();
    // Hotter music leaves trails.
    ctx.fillStyle = alpha(BG, 1 - 0.5 * heat);
    ctx.fillRect(0, 0, w, h);

    // The kick lights the whole band behind one line of the sign, a new line each beat.
    const li = bi % sign.lines;
    const bandY = cy + (li * 8 + 3 - (sign.lines * 8 - 2) / 2) * p;
    ctx.fillStyle = alpha(ORANGE, kick * (0.1 + 0.3 * heat));
    ctx.fillRect(0, bandY - p * 4, w, p * 8);

    // The office: a desk dot on every grid point, breathing in a slow diagonal
    // wave that turns round each bar. Dots the shock ring is passing go peach
    // and swell. Two passes, one fill for each ink.
    const dir = Math.floor(beat / 4) % 2 ? 1 : -1;
    const base = p * (0.48 + 0.12 * heat + 0.1 * kick * heat);
    const ringR = Math.pow(fr, 0.7) * Math.hypot(w, h);
    const ringW = p * (1.6 + 2.6 * heat);
    const ni = Math.ceil(w / 2 / p);
    const j0 = -Math.ceil(cy / p);
    const j1 = Math.ceil((h - cy) / p);
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? PEACH : alpha(ORANGE, 0.82 + 0.18 * heat);
      ctx.beginPath();
      for (let j = j0; j <= j1; j++) {
        for (let i = -ni; i <= ni; i++) {
          const x = w / 2 + i * p;
          const y = cy + j * p;
          const ring = 1 - Math.abs(Math.hypot(x - ix, y - iy) - ringR) / ringW;
          const hot = ring > 0 ? ring * (1 - 0.7 * fr) : 0;
          if (hot > 0.12 !== (pass === 1)) continue;
          const wave = Math.sin((i * dir + j) * 0.6 - beat * 0.8);
          const d = pass ? lerp(base, p * (0.8 + 0.25 * heat), hot) : base * (1 + 0.08 * wave * (0.5 + wob));
          ctx.moveTo(x + d / 2, y);
          ctx.arc(x, y, d / 2, 0, TAU);
        }
      }
      ctx.fill();
    }

    // The crowd: every cream dot heads for its place in the sign (or for
    // nowhere in particular while apart), and steps out of the ball's way.
    const m = sign.pts.length;
    const ease = 1 - Math.exp(-f.dt * (7 + 9 * heat));
    const reach = p * (2.2 + 2.2 * heat);
    const shove = kick * p * (0.25 + 1.5 * heat);
    const sway = wob * p * (0.12 + 0.7 * heat);
    const r = (p * (0.92 + 0.06 * heat + 0.22 * kick * (0.3 + 0.7 * heat))) / 2;
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const t = sign.pts[i % m];
      let x = lerp(t[0], hash(i * 13 + change * 101) * w, apart);
      let y = lerp(t[1], hash(i * 17 + change * 211 + 5) * h, apart);
      const dx = x - bx;
      const dy = y - by;
      const d = Math.hypot(dx, dy) || 1;
      if (d < reach) {
        const k = (0.85 * (reach - d)) / d;
        x += dx * k;
        y += dy * k;
      }
      px[i] += (x - px[i]) * ease;
      py[i] += (y - py[i]) * ease;
      // On the kick each line is shoved sideways, lines taking turns; the
      // bass sways the letters like washing.
      const X = px[i] + ((t[2] + bi) % 2 ? shove : -shove);
      const Y = py[i] + Math.sin(((px[i] - w / 2) / p) * 0.45 + beat * Math.PI) * sway;
      ctx.moveTo(X + r, Y);
      ctx.arc(X, Y, r, 0, TAU);
    }
    ctx.fill();

    // The game they are "testing": a square ball and a paddle of seven dots
    // that follows it a little too well, and dips when it is struck.
    const bs = p * (1.7 + 0.5 * kick);
    const padX = clamp(bx, p * 3.6, w - p * 3.6);
    const padY = h - p * 1.1 + (bi % 2 ? kick * p * 0.45 : 0);
    ctx.fillStyle = PEACH;
    ctx.beginPath();
    ctx.rect(bx - bs / 2, by - bs / 2, bs, bs);
    for (let k = 0; k < 7; k++) ctx.rect(padX + (k - 3.5) * p + p * 0.05, padY - p * 0.45, p * 0.9, p * 0.9);
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
