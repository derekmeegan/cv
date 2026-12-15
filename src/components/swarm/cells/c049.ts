import { type Cell, SANS, TAU, clamp, hash } from "../kit";

// The GENERATIONAL PROMPTER shouts and nobody can make it out, so the floor
// is cut into departments anyway: boxes into boxes into boxes, deepest where
// the shout is loudest (it roams the frame with a mirrored echo). The bass
// bends every cut, opens the gutters and swells the zone that splits. On
// each kick drum one quarter flashes, steps out and back, and changes colour.
// One quarter has quietly stopped taking orders: it will not be split, it
// tilts, grows and drifts in toward the middle over each phrase, and it
// marks itself by the only measure there is. AURA.

const BG = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const RED = "#ff0055";
const INKS = [BG, WHITE, RED, GREY]; // 0 is a hole: nothing is painted there

// What one frame's cutting needs to know: set at the top of draw().
let C: CanvasRenderingContext2D;
let U = 1; // the short side of the box
let epoch = 0; // re-rolls the cuts every two bars
let minD = 3; // everything is cut at least this deep
let maxD = 6; // and nothing deeper than this
let K = 0.5; // how far the shout reaches, in box sizes
let bend = 0; // how far the bass pushes each cut off centre
let gapK = 0.05; // gutter, as a share of a box's short side
let ax = 0, ay = 0, bx = 0, by = 0; // where the shout and its echo are loudest
let rogue = 4; // the quarter that will not be cut (quarters are 4..7)
let rx = 0, ry = 0, rw = 1, rh = 1; // where that quarter would have been
let beatQ = 5; // the quarter this beat lights
let flash = false; // the kick drum is still ringing
let stepX = 0, stepY = 0; // which way the lit quarter steps out
let made = 0; // boxes so far this frame
const turns = [0, 0, 0, 0]; // how many turns each quarter has had: its colours

// How far a point is from a box (0 inside it).
const reach = (x: number, y: number, w: number, h: number, px: number, py: number) =>
  Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h));

// Cut a box in two and those in two, or stop and paint it. `c` is the ink
// its parent gave it, `q` the quarter of the frame it belongs to.
function cut(
  x: number, y: number, w: number, h: number,
  id: number, d: number, c: number, q: number,
) {
  if (id === rogue) { rx = x; ry = y; rw = w; rh = h; return; }
  if (d === 2) q = id;
  const long = Math.max(w, h);
  const ar = w / h;
  // Across the long side, or a coin toss when the box is near square.
  const vert = d < 2 || ar > 1.3 || ar < 0.77 ? ar > 1 : hash(id * 7 + epoch) < 0.5;
  const lim = d < 2 ? 0.08 : 0.15;
  const k = clamp(
    0.5 + (hash(id * 17 + epoch) - 0.5) * 0.22 + (id & 1 ? bend : -bend),
    0.5 - lim, 0.5 + lim,
  );
  // How much this box wants to be cut: 1 near the shout, 0 far from it.
  let s = 0;
  if (d < minD) s = 1;
  else if (d < maxD && long > 0.085 * U && made < 250) {
    const far = Math.min(reach(x, y, w, h, ax, ay), reach(x, y, w, h, bx, by));
    s = d < minD + 3 && hash(id * 31 + epoch) < 0.3 ? 1 : clamp((K * long - far) / (0.3 * long));
  }
  if (s >= 1) {
    // Hand the halves inks that clash: never two holes, never two the same.
    const e = epoch * 64 + (q ? turns[q - 4] : 0);
    const r = hash(id * 7919 + e * 131);
    const r2 = hash(id * 104729 + e * 17);
    let ca = r < 0.5 ? 0 : r < 0.78 ? 1 : r < 0.93 ? 2 : 3;
    if (ca === 3 && long > 0.5 * U) ca = 1; // big boxes get the bright ink
    const cb = ca === 0 ? (r2 < 0.55 ? 1 : r2 < 0.85 ? 2 : 3) : r2 < 0.6 ? 0 : ca === 1 ? 2 : 1;
    if (vert) {
      cut(x, y, w * k, h, id * 2, d + 1, ca, q);
      cut(x + w * k, y, w * (1 - k), h, id * 2 + 1, d + 1, cb, q);
    } else {
      cut(x, y, w, h * k, id * 2, d + 1, ca, q);
      cut(x, y + h * k, w, h * (1 - k), id * 2 + 1, d + 1, cb, q);
    }
    return;
  }
  // A leaf: one solid box, pulled in from its neighbours by the gutter.
  made++;
  const lit = q === beatQ;
  const p = Math.max(0.006 * U, Math.min(w, h) * gapK);
  const X = x + p + (lit ? stepX : 0);
  const Y = y + p + (lit ? stepY : 0);
  const W = w - 2 * p;
  const H = h - 2 * p;
  if (lit && flash) c = c > 0 ? 1 : id & 1 ? 2 : 0; // boxes go white, odd-id holes red
  if (c > 0) {
    C.fillStyle = INKS[c];
    C.fillRect(X, Y, W, H);
    if (s > 0) {
      // A cut on its way through: the split you can watch happen.
      const th = Math.max(0.016 * U, 2 * p);
      C.fillStyle = BG;
      if (vert) C.fillRect(X + W * k - th / 2, Y, th, H * s);
      else C.fillRect(X, Y + H * k - th / 2, W * s, th);
    }
  } else if (Math.min(W, H) > 0.09 * U && hash(id * 53 + epoch) < 0.65) {
    // Some holes keep a frame, so the dark is not all one dark.
    const lw = 0.018 * U;
    C.strokeStyle = GREY;
    C.lineWidth = lw;
    C.strokeRect(X + lw / 2, Y + lw / 2, W - lw, H - lw);
  }
}

const cell: Cell = {
  title: "Aura Is The Only Metric",
  note: "A shout nobody could make out; the floor is cut into departments anyway. One quarter will not split and grades itself.",
  draw(ctx, f) {
    const { w, h, beat } = f;
    const heat = clamp(f.heat);
    const wob = clamp(f.wob);
    const kick = clamp(f.kick);
    const b = Math.floor(beat);
    const phrase = Math.floor(beat / 16);
    const drive = 0.4 + 0.6 * heat; // quiet shows move less
    C = ctx;
    U = Math.min(w, h);
    epoch = Math.floor(beat / 8) + f.seed * 101;
    minD = 3 + 1.5 * heat;
    maxD = 6 + 4 * heat;
    K = 0.35 + 0.25 * heat + 0.85 * wob * drive + 0.25 * kick * heat;
    bend = 0.11 * (wob * 2 - 1) * drive;
    gapK = (0.035 + 0.09 * wob * drive) * (1 - 0.6 * kick);
    // The shout roams, and jumps a little on every beat; its echo mirrors it.
    ax = w * (0.5 + 0.4 * Math.sin((beat * TAU) / 16 + f.seed) + 0.12 * (hash(b * 3 + 1) - 0.5));
    ay = h * (0.5 + 0.4 * Math.cos((beat * TAU) / 12 + f.seed * 2) + 0.12 * (hash(b * 3 + 2) - 0.5));
    bx = w - ax;
    by = h - ay;
    // Who is rogue this phrase, and which of the other three this beat lights.
    rogue = 4 + ((phrase + (phrase >> 2) + f.seed) % 4);
    let n = 0;
    for (let q = 4; q < 8; q++) {
      if (q === rogue) { turns[q - 4] = 0; continue; }
      if (b % 3 === n) beatQ = q;
      turns[q - 4] = Math.floor((b + 3 - n) / 3);
      n++;
    }
    flash = kick > 0.5;
    const step = U * 0.05 * kick;
    stepX = [step, 0, -step, 0][b % 4];
    stepY = [0, step, 0, -step][b % 4];
    made = 0;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    cut(0, 0, w, h, 1, 0, 1, 0);

    // The rogue quarter: a white card that tilts, grows and drifts toward the
    // middle all phrase, wearing its aura as a red edge that breathes with
    // the bass and the kick drum.
    const pr = (beat % 16) / 16;
    const sc = 0.74 + 0.18 * pr + 0.04 * kick;
    const cw = rw * sc;
    const ch = rh * sc;
    const ox = rx + rw / 2;
    const oy = ry + rh / 2;
    ctx.translate(ox + (w / 2 - ox) * 0.3 * pr, oy + (h / 2 - oy) * 0.3 * pr);
    ctx.rotate((phrase & 1 ? 1 : -1) * (0.015 + 0.1 * pr) + 0.02 * Math.sin(f.t * 0.9));
    const aura = U * (0.02 + 0.03 * wob + 0.02 * kick);
    const edge = aura + U * 0.022;
    ctx.fillStyle = BG;
    ctx.fillRect(-cw / 2 - edge, -ch / 2 - edge, cw + 2 * edge, ch + 2 * edge);
    ctx.fillStyle = RED;
    ctx.fillRect(-cw / 2 - aura, -ch / 2 - aura, cw + 2 * aura, ch + 2 * aura);
    ctx.fillStyle = WHITE;
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    // The word runs along the card's long side, as big as it will go.
    const tall = ch > cw;
    if (tall) ctx.rotate(-Math.PI / 2);
    const L = tall ? ch : cw;
    const S = tall ? cw : ch;
    const fs = Math.min(Math.max(L / 3.4, 0.17 * U), S * 0.66);
    ctx.font = `900 ${fs}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = BG;
    ctx.fillText("AURA", 0, -S * 0.1);
    // The meter under it: self-assessed, filling over the phrase and riding
    // the bass.
    const mw = L * 0.78;
    const mh = Math.max(S * 0.12, 0.03 * U);
    const my = S * 0.26;
    ctx.fillRect(-mw / 2, my, mw, mh);
    ctx.fillStyle = RED;
    const level = clamp(0.12 + 0.8 * pr + 0.08 * wob);
    ctx.fillRect(-mw / 2 + mh * 0.2, my + mh * 0.2, (mw - mh * 0.4) * level, mh * 0.6);
    ctx.restore();
  },
};

export default cell;
