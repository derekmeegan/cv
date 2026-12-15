import { type Cell, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// A road tunnel seen head on, edge to edge, with CARS driving into it.
// The tunnel is square rings coming at you, and every ring has three walls
// lit and one not: three quarters done, all the way down, all along.
// The rings are drawn whole every frame, so the picture is always full. The
// feedback is the light: before anything is drawn, last frame is pasted back
// a little bigger and dimmed, so every wall drags a smear of itself outward,
// and on a kick the smear floods the dark between the rings.
// Sixteen beats a round. Eight with the unlit walls spiralling and the tunnel
// writhing with the bass: two of the new hire guessing which department is
// meant, six of the boss's prompt down the tunnel, CARS, FAST MODE, IS IT
// FIXED. Four of reading the gauge: the tunnel goes almost straight and pale,
// the unlit wall is the floor in every ring, 75%. Four of LET HIM COOK: the
// floor lights up from the far end and the car drives off.

const BG = "#020b05";
const HOT = "#00ff66";
const MID = "#0a7a3a";
const PALE = "#d5ffe3";

// Each ring is this many times the size of the one inside it.
const K = 1.55;
const LNK = Math.log(K);
// The outermost ring starts this many frames out, so the corners are covered.
const OUTER = 1.9;
// Corners clockwise from the top left. Wall q runs from corner q to the
// next: ceiling, right, floor, left.
const SX = [-1, 1, 1, -1];
const SY = [-1, -1, 1, 1];
const FLOOR = 2;
// The new hire's guess at the department, then the boss's prompt in pieces.
const GUESSES = ["MAIN?", "SCOPE?", "AURA?", "ISLAND?"];
const PROMPT = ["CARS", "FAST/MODE", "IS IT/FIXED"];
// Per act (guess and prompt, gauge, cook): ring speed, how loose the tunnel.
const GEAR = [1, 0.45, 0.75];
const LOOSE = [1, 0.1, 0.4];

type Ctx = CanvasRenderingContext2D;

let boxKey = "";
let phase = 0; // rings gone by, fraction and all
let loose = 1; // eased towards LOOSE[act]
// This frame's tunnel: middle, half sizes, where the far end bends to, and
// how much each ring is turned against the one outside it.
let cx = 0, cy = 0, hw = 0, hh = 0, bx = 0, by = 0, tw = 0;
const A = [0, 0, 0, 0, 0, 0, 0, 0];
const B = [0, 0, 0, 0, 0, 0, 0, 0];

// The tunnel's four corners at depth s: 1 is the frame, 0 the far end.
function corners(s: number, o: number[]) {
  const turn = tw * Math.max(0, -Math.log(s) / LNK);
  const c = Math.cos(turn), n = Math.sin(turn);
  const bend = clamp(1 - s) ** 2;
  for (let q = 0; q < 4; q++) {
    const x = SX[q] * hw * s;
    const y = SY[q] * hh * s;
    o[q * 2] = cx + bx * bend + x * c - y * n;
    o[q * 2 + 1] = cy + by * bend + x * n + y * c;
  }
}

// One wall of a ring, added to the path: from its edge at A in to its edge at B.
function wall(ctx: Ctx, q: number) {
  const j = ((q + 1) % 4) * 2;
  ctx.moveTo(A[q * 2], A[q * 2 + 1]);
  ctx.lineTo(A[j], A[j + 1]);
  ctx.lineTo(B[j], B[j + 1]);
  ctx.lineTo(B[q * 2], B[q * 2 + 1]);
  ctx.closePath();
}

// A block car from behind: x is its middle, y is under its wheels.
function car(ctx: Ctx, x: number, y: number, cw: number, brake: boolean) {
  const ch = cw * 0.56, pad = cw * 0.07, l = x - cw / 2;
  ctx.fillStyle = BG; // a dark plate behind it, so it shows on any wall
  ctx.fillRect(l - pad, y - ch * 0.64 - pad, cw + pad * 2, ch * 0.64 + pad);
  ctx.fillRect(l + cw * 0.14 - pad, y - ch - pad, cw * 0.72 + pad * 2, ch * 0.5);
  ctx.fillStyle = MID; // wheels
  ctx.fillRect(l + cw * 0.06, y - ch * 0.22, cw * 0.2, ch * 0.22);
  ctx.fillRect(l + cw * 0.74, y - ch * 0.22, cw * 0.2, ch * 0.22);
  ctx.fillStyle = PALE;
  ctx.fillRect(l, y - ch * 0.64, cw, ch * 0.5); // body
  ctx.fillRect(l + cw * 0.14, y - ch, cw * 0.72, ch * 0.4); // cabin
  ctx.fillStyle = BG;
  ctx.fillRect(l + cw * 0.22, y - ch * 0.9, cw * 0.56, ch * 0.22); // rear window
  ctx.fillRect(l + cw * 0.05, y - ch * 0.54, cw * 0.22, ch * 0.26); // lamp housings
  ctx.fillRect(l + cw * 0.73, y - ch * 0.54, cw * 0.22, ch * 0.26);
  ctx.fillStyle = brake ? HOT : MID; // tail lamps
  ctx.fillRect(l + cw * 0.08, y - ch * 0.49, cw * 0.16, ch * 0.16);
  ctx.fillRect(l + cw * 0.76, y - ch * 0.49, cw * 0.16, ch * 0.16);
}

const cell: Cell = {
  title: "CARS: three quarters all along",
  note: "A new hire guesses the department. The boss keeps asking down the tunnel if CARS is fixed. 75% all along. Let him cook.",
  draw(ctx, f) {
    const { w, h } = f;

    // Where we are in the story.
    const bi = Math.floor(f.beat);
    const round = Math.floor(f.beat / 16);
    const pos = f.beat - round * 16;
    const act = pos < 8 ? 0 : pos < 12 ? 1 : 2;
    const hit = f.kick > 0.6;

    // The tunnel: the bass twists it and a slow drift bends it, fully in the
    // first act, barely for the gauge, partly for the cook.
    loose += (LOOSE[act] - loose) * (1 - Math.exp(-f.dt * 6));
    cx = hw = w / 2;
    cy = hh = h / 2;
    tw = (f.wob - 0.5) * 2 * lerp(0.06, 0.16, f.heat) * loose;
    const sway = lerp(0.4, 1, f.heat) * loose;
    bx = (noise(f.t * 0.35, f.seed) - 0.5) * w * 0.4 * sway;
    by = (noise(f.t * 0.35, f.seed + 40) - 0.5) * h * 0.28 * sway;

    // Rings a second: a steady roll, and a surge on every kick.
    const speed = (lerp(0.35, 1.1, f.heat) + f.kick * lerp(1, 3, f.heat)) * GEAR[act];
    phase += speed * f.dt;

    ctx.save();
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== boxKey) {
      boxKey = key;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Feedback: last frame again, a little bigger than the rings have
      // grown (much bigger on a kick), turned along the twist, then dimmed.
      const push = speed * LNK + 0.25 + f.kick * lerp(1.6, 3.6, f.heat);
      const zoom = Math.min(1.3, Math.exp(push * f.dt));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-tw * Math.log(zoom)) / LNK);
      ctx.drawImage(ctx.canvas, -hw * zoom, -hh * zoom, w * zoom, h * zoom);
      ctx.restore();
      ctx.fillStyle = alpha(BG, 1 - Math.exp(-f.dt / lerp(0.05, 0.11, f.heat)));
      ctx.fillRect(0, 0, w, h);
    }

    // The rings, outermost first. `gap` is the dark share of each: lit walls
    // cover about 0.55 of the box when quiet and 0.7 at the drop, and three
    // quarters of that is bright. On the kick they all jump out and the two
    // bright inks change places.
    const gap = lerp(0.55, 0.4, f.heat);
    const pulse = 1 + f.kick * lerp(0.05, 0.12, f.heat);
    const base = Math.floor(phase);
    const dir = round % 2 ? 3 : 1;
    // Cooking: floors nearer than this are still to do.
    const done = act === 2 ? 0.08 * Math.pow(30, ((pos - 12) / 4) * 1.15) : 0;
    let s = OUTER * pulse * Math.pow(K, phase - base);
    for (let i = 0; s > 0.085; i++, s /= K) {
      const id = base + i; // stays with the ring as it comes out
      const dim = act === 0 ? (id * dir) % 4 : FLOOR;
      corners(s, A);
      corners(s * Math.pow(K, gap - 1), B);
      ctx.fillStyle = (act === 1 || id % 3 === 0) !== hit ? PALE : HOT;
      ctx.beginPath();
      for (let q = 0; q < 4; q++) if (q !== dim || s < done) wall(ctx, q);
      ctx.fill();
      if (s >= done) {
        ctx.fillStyle = MID;
        ctx.beginPath();
        wall(ctx, dim);
        ctx.fill();
      }
    }
    // The far end: a block of light the next ring is cut from.
    corners(s, A);
    ctx.fillStyle = hit ? PALE : HOT;
    ctx.beginPath();
    ctx.moveTo(A[0], A[1]);
    for (let q = 1; q < 4; q++) ctx.lineTo(A[q * 2], A[q * 2 + 1]);
    ctx.fill();

    // What is being said. Try it on one line, two, and a word a line, and
    // take whichever lets the letters be biggest in this box.
    const guess = GUESSES[Math.floor(hash(round * 7 + f.seed) * GUESSES.length)];
    const say =
      act === 1 ? "75%" : act === 2 ? "LET HIM/COOK" : pos < 2 ? guess : PROMPT[Math.floor(pos / 2) - 1];
    const flat = say.replace("/", " ");
    let lines: string[] = [], size = 0;
    for (const opt of [[flat], say.split("/"), flat.split(" ")]) {
      let len = 1;
      for (const line of opt) len = Math.max(len, line.length);
      const fit = Math.min((w * 0.82) / (len * 0.6), (h * 0.45) / (opt.length * 1.02), h * 0.34);
      if (fit > size) { size = fit; lines = opt; }
    }
    // It jumps on the kick, and in the first act steps left and right by turns.
    size *= 1 + f.kick * (act === 0 ? 0.14 : 0.07);
    const tx = cx + (act === 0 ? (bi % 2 ? 1 : -1) * f.kick * w * 0.03 : 0);
    const top = h * 0.31 - ((lines.length - 1) / 2) * size * 1.02;
    ctx.font = `bold ${size.toFixed(1)}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.3;
    ctx.strokeStyle = BG; // a dark rim, so it reads over lit walls
    for (let i = 0; i < lines.length; i++) ctx.strokeText(lines[i], tx, top + i * size * 1.02);
    ctx.fillStyle = (act === 1) !== hit ? HOT : PALE; // the bright ink most rings are not
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], tx, top + i * size * 1.02);

    // The car idles on the floor near us: it comes up from under the frame as
    // the round opens, hops on every kick, keeps the beat with its brake lamps
    // until the gauge comes up, and drives off down the tunnel to cook.
    const depth = lerp(0.86, 0.2, act === 2 ? smooth(12, 16, pos) : 0);
    const near = (depth - 0.2) / 0.66;
    const far = clamp(1 - depth) ** 2;
    const x = cx + bx * far + (f.wob - 0.5) * w * 0.05 * loose * near;
    const y = cy + by * far + hh * depth + h * (0.6 * (1 - smooth(0, 1.5, pos)) - f.kick * 0.015 * near);
    car(ctx, x, y, (Math.min(w * 0.42, h * 0.6) * depth) / 0.86, act === 0 && f.kick > 0.3);

    ctx.restore();
  },
};

export default cell;
