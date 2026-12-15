import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Onboarding, day four: THE FLASH CARDS. One huge white spirograph star fills
// the box, this beat's code word stamped on its hub. A second star in another
// ink turns the other way behind it. The wheel whose pen draws the star rolls
// round inside it, with a wheel in that and a dot in that. Round the edge of
// the box the new hires go by on a conveyor, watching the pen, dozing off.
//   wob   the pen slides out along its arm: the white star opens into spikes
//         while the one behind closes to a cushion, and back again
//   kick  next card; everything jumps a size and hops aside, the hub and the
//         back star trade inks, every other hire leans in and lights up white
//   bar   a new wheel, so a new star; inks swap and it all reverses every
//         second bar; every fourth bar is ON BREAK: it sags, slows, sleeps

const BG = "#0b0614";
const VIO = "#9b5cff";
const PINK = "#ff4fd8";
const INK = "#f2f2f2";

// The flash cards: one a beat, four to a bar, five letters at most.
const CARDS = [
  "CODE", "WORDS", "AURA", "SCOPE", "MEGA", "COOK", "ROT", "RUN",
  "MORSE", "CODE", "USE", "GIT", "SWARM", "IT", "HARD", "CARS",
  "FAST", "MODE", "USAGE", "MAIN",
];
// Points on the star, and laps of the wheel before the pen gets home.
const STARS: [number, number][] = [[5, 1], [7, 2], [6, 1], [9, 2], [8, 1]];
const REACH = 1.25; // the furthest the pen goes along its arm, in wheel radii

let begun = false;
let turn = 0; // how far the star has turned
let roll = 0; // how far round the wheel has rolled
let march = 0; // how far the hires have gone round, in places
let sag = 0; // 0..1: how far it has all slumped
const hx: number[] = [], hy: number[] = [], hr: number[] = []; // each hire's head: where, and how big

type Ctx = CanvasRenderingContext2D;

/** A filled oval. */
const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, ink: string) => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = ink;
  ctx.fill();
};

/** Adds a spirograph star to the path: a wheel of `laps` teeth rolls inside a
    ring of `n`, its pen `k` wheel radii out. Stretched to ax by ay. */
const star = (ctx: Ctx, cx: number, cy: number, ax: number, ay: number, n: number, laps: number, k: number, rot: number) => {
  const r = laps / n, q = (n - laps) / laps, m = 1 - r + REACH * r;
  const c = Math.cos(rot), s = Math.sin(rot);
  const segs = n * 40;
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * TAU * laps;
    const x = ((1 - r) * Math.cos(t) + r * k * Math.cos(q * t)) / m;
    const y = ((1 - r) * Math.sin(t) - r * k * Math.sin(q * t)) / m;
    if (i) ctx.lineTo(cx + ax * (x * c - y * s), cy + ay * (x * s + y * c));
    else ctx.moveTo(cx + ax * (x * c - y * s), cy + ay * (x * s + y * c));
  }
  ctx.closePath();
};

const cell: Cell = {
  title: "Flash Cards, Day Four",
  note: "The code words go by on a spirograph star, one a beat. The new hires orbit the edge and nod off. Break every fourth bar.",
  draw(ctx, f) {
    const { w, h } = f, S = Math.min(w, h);
    const heat = clamp(f.heat), wob = clamp(f.wob), kick = clamp(f.kick);
    const beatNo = Math.floor(f.beat), bar = Math.floor(f.beat / 4), inBar = (f.beat / 4) % 1;
    // Day four: the last bar of every four is a break.
    const onBreak = bar % 4 === 3;
    const tired = onBreak ? smooth(0, 0.1, inBar) * (1 - smooth(0.92, 1, inBar)) : 0;
    const pace = 1 - 0.8 * tired;
    const dir = Math.floor(bar / 2) % 2 ? -1 : 1;
    if (!begun) {
      begun = true;
      turn = hash(f.seed) * TAU;
      roll = hash(f.seed + 1) * TAU;
    }
    // It all creeps; each kick knocks the stars and the hires on a notch.
    turn += f.dt * dir * pace * (0.12 + 0.3 * heat + kick * (0.8 + 1.4 * heat));
    roll += f.dt * pace * (0.5 + 1.3 * heat) * (0.6 + 0.8 * wob);
    march += f.dt * dir * pace * (0.2 + 0.4 * heat + kick * (1 + 1.5 * heat));
    sag += (tired - sag) * clamp(f.dt * 4);
    const swap = Math.floor(bar / 2) % 2 === 1;
    const back = swap ? VIO : PINK; // the star behind, the hub's flash, the pen
    const crowd = swap ? PINK : VIO; // the hires and the wheel
    // This bar's wheel. The wobble says how far out along its arm the pen is.
    const [n, laps] = STARS[(bar + f.seed) % STARS.length];
    const r = laps / n, q = (n - laps) / laps, m = 1 - r + REACH * r;
    const swing = 0.55 + 0.45 * heat;
    const open = lerp(0.5 - 0.5 * swing, 0.5 + 0.5 * swing, wob) * (1 - 0.6 * tired);
    const kFront = lerp(0.3, REACH, open), kBack = lerp(REACH, 0.55, open);
    // Wide open, the star reaches 0.86 of the way to every edge: more on a kick.
    const zoom = 1 + (0.05 + 0.06 * heat) * kick;
    const hop = S * 0.03 * kick * (0.4 + 0.6 * heat);
    const way = hash(beatNo * 13 + f.seed) * TAU;
    const cx = w / 2 + Math.cos(way) * hop, cy = h / 2 + Math.sin(way) * hop + sag * S * 0.04;
    const A = (w / 2) * 0.86 * zoom, B = (h / 2) * 0.86 * zoom * (1 - 0.12 * sag);
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    // The downbeat of each bar lights the whole wall.
    if (beatNo % 4 === 0) {
      ctx.fillStyle = alpha(crowd, 0.3 * kick);
      ctx.fillRect(0, 0, w, h);
    }
    // The star behind: a size bigger, turning the other way, whiter on the kick.
    ctx.beginPath();
    star(ctx, cx, cy, A * 1.12, B * 1.12, n, laps, kBack, Math.PI / n - turn * 0.6);
    ctx.fillStyle = alpha(back, 0.92);
    ctx.fill();
    ctx.fillStyle = alpha(INK, 0.6 * kick);
    ctx.fill();
    // The star in front, the whitest thing here, and its hub.
    ctx.beginPath();
    star(ctx, cx, cy, A, B, n, laps, kFront, turn);
    ctx.fillStyle = INK;
    ctx.fill();
    oval(ctx, cx, cy, A * 0.5, B * 0.5, INK);
    ctx.fillStyle = alpha(back, kick);
    ctx.fill();
    // The groove the wheel's axle runs in.
    ctx.beginPath();
    ctx.ellipse(cx, cy, (A * (1 - r)) / m, (B * (1 - r)) / m, 0, 0, TAU);
    ctx.strokeStyle = BG;
    ctx.lineWidth = S * 0.014;
    ctx.stroke();
    // The wheels: one, and a second across from it when it heats up.
    const c = Math.cos(turn), s = Math.sin(turn);
    const rx = (A * r) / m, ry = (B * r) / m, edge = S * 0.012;
    let penX = cx, penY = cy;
    ctx.lineCap = "round";
    for (let j = heat > 0.5 ? 1 : 0; j >= 0; j--) {
      const t = roll + j * Math.PI;
      const spin = -q * t;
      const ox = ((1 - r) * Math.cos(t)) / m, oy = ((1 - r) * Math.sin(t)) / m;
      const X = cx + A * (ox * c - oy * s), Y = cy + B * (ox * s + oy * c);
      oval(ctx, X, Y, rx + edge, ry + edge, BG);
      oval(ctx, X, Y, rx, ry, crowd);
      // A wheel in the wheel, across from the pen, and a dot going round in it.
      const ix = ox - (0.45 * r * Math.cos(spin)) / m, iy = oy - (0.45 * r * Math.sin(spin)) / m;
      const dx = ix + (0.22 * r * Math.cos(spin * 3)) / m, dy = iy + (0.22 * r * Math.sin(spin * 3)) / m;
      oval(ctx, cx + A * (ix * c - iy * s), cy + B * (ix * s + iy * c), rx * 0.5, ry * 0.5, back);
      const dot = Math.max(Math.min(rx, ry) * 0.2, S * 0.011);
      oval(ctx, cx + A * (dx * c - dy * s), cy + B * (dx * s + dy * c), dot, dot, INK);
      // The arm and the pen: the pen is always exactly on the star's edge.
      const px = ox + (r * kFront * Math.cos(spin)) / m, py = oy + (r * kFront * Math.sin(spin)) / m;
      penX = cx + A * (px * c - py * s); penY = cy + B * (px * s + py * c);
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(penX, penY);
      ctx.lineWidth = S * 0.018;
      ctx.stroke();
      oval(ctx, penX, penY, S * (0.036 + 0.012 * kick), S * (0.036 + 0.012 * kick), BG);
      oval(ctx, penX, penY, S * (0.022 + 0.012 * kick), S * (0.022 + 0.012 * kick), back);
    }
    // The new hires: heads on a conveyor round the edge, an even number.
    const inset = S * 0.03, W2 = w - 2 * inset, H2 = h - 2 * inset;
    const count = 2 * Math.max(4, Math.round((W2 + H2) / (S * 0.2)));
    for (let i = 0; i < count; i++) {
      let u = ((((i + march) / count) % 1) + 1) % 1 * 2 * (W2 + H2);
      let x = inset, y = inset;
      if (u < W2) x += u;
      else if ((u -= W2) < H2) (x += W2), (y += u);
      else if ((u -= H2) < W2) (x += W2 - u), (y += H2);
      else y += H2 - (u - W2);
      // Every other one leans in and swells on this kick; the rest on the next.
      const pop = (i + beatNo) % 2 ? 0 : kick;
      const far = Math.hypot(w / 2 - x, h / 2 - y) || 1;
      hx[i] = x + ((w / 2 - x) / far) * S * 0.04 * pop;
      hy[i] = y + ((h / 2 - y) / far) * S * 0.04 * pop;
      hr[i] = S * 0.062 * (1 + 0.3 * pop);
    }
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = pass ? (beatNo % 2) : 0; i < count; i += pass + 1) {
        ctx.moveTo(hx[i] + hr[i], hy[i]);
        ctx.arc(hx[i], hy[i], hr[i], 0, TAU);
      }
      ctx.fillStyle = pass ? alpha(INK, 0.85 * kick) : crowd;
      ctx.fill();
    }
    // Their eyes follow the pen. Asleep, an eye is half shut.
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const far = Math.hypot(penX - hx[i], penY - hy[i]) || 1;
      const lx = (penX - hx[i]) / far;
      const ly = (penY - hy[i]) / far;
      const pop = (i + beatNo) % 2 ? 0 : kick;
      const doze = smooth(0.48, 0.6, noise(i * 1.7 + f.seed, f.t * 0.12));
      const lid = 1 - 0.5 * Math.max(tired, doze) * (1 - pop);
      const er = hr[i] * 0.2;
      const lie = Math.atan2(lx, -ly);
      for (let side = -1; side <= 1; side += 2) {
        const ex = hx[i] + (lx * 0.28 - ly * 0.38 * side) * hr[i];
        const ey = hy[i] + (ly * 0.28 + lx * 0.38 * side) * hr[i];
        ctx.moveTo(ex + Math.cos(lie) * er, ey + Math.sin(lie) * er);
        ctx.ellipse(ex, ey, er, er * lid, lie, 0, TAU);
      }
    }
    ctx.fillStyle = BG;
    ctx.fill();
    // This beat's card, cut into the hub: sized so five letters fit.
    const card = onBreak ? (beatNo % 2 ? "BREAK" : "ON") : CARDS[((bar - Math.floor(bar / 4)) * 4 + (beatNo % 4)) % CARDS.length];
    const size = Math.min(h * 0.18, (A * 0.84) / 3) * (1 + 0.08 * kick);
    if (size >= 6) {
      ctx.font = `800 ${size.toFixed(2)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(card, cx, cy + size * 0.04);
    }
    ctx.restore();
  },
};

export default cell;
