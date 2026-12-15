import { type Cell, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// USE GIT, says the sign nailed to the trunk. Nobody reads it. The one file
// everybody edits is a blocky tree that forks at every node and never merges:
// fat limbs, and a canopy of saved-over copies from one edge of the box to the
// other. On the ground the house's PCs are chained on one cable (MULTI-PC, the
// plan instead). Asked for one branch, this worker grows dozens, then starts over.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";

// What one frame's growth leaves behind for the painting that follows.
let limbs: number[][] = []; // by level: x0, y0, bend x, bend y, x1, y1
let leaves: number[][] = []; // x, y, size: behind the limbs in pink and in cyan,
// in front of them in pink and in cyan, and the bough that this kick lights up
let swayT = 0; // the wind's own clock: it runs faster with heat

// The frame's numbers, set once in draw and read by the recursion.
let SEED = 0, EP = 0, MORPH = 0; // which tree this is, how far into the next
let G = 5; // how many levels have grown, fraction and all
let SX = 1, SY = 1; // pixels to a unit of limb, across and up
let SWAY = 0, SHOVE = 0, LEAF = 1, SPLIT = 0, ODD = 0, LIT = 0;

// A node's luck, 0..1: it slides into the next tree's luck as the bars turn.
const luck = (id: number, k: number) => {
  const n = id * 13 + k * 101 + SEED * 7919;
  return lerp(hash(n + EP * 977), hash(n + (EP + 1) * 977), MORPH);
};

// Fork one node (the trunk in three, every limb after it in two), and each of
// those again, as far as growth has got. `b` is which of the six boughs.
function fork(x0: number, y0: number, a0: number, len: number, k: number, id: number, lean: number, b: number) {
  const q = G - k + 1; // how long this level has been growing
  const vis = clamp(q);
  const last = k >= Math.ceil(G);
  // A leaf block swells as its twig grows, and goes on swelling behind it.
  const size = LEAF * smooth(0, 1, q) * (1 + 0.35 * clamp(q - 1, 0, 3));
  const n = k === 1 ? 3 : 2;
  for (let s = 0; s < n; s++) {
    const cid = id * 3 + s;
    const bough = k < 3 ? b * 2 + s : b;
    const bend = lean * 0.6 + (noise(cid * 0.37, swayT) - 0.5) * SWAY;
    const open = (s - (n - 1) / 2) * (k === 1 ? 0.85 : 0.92) * (0.7 + 0.6 * luck(cid, 1));
    const a = clamp(a0 + open + bend + SHOVE, -1.9, 1.9);
    const l = len * (k === 1 ? 1 : 0.62 + 0.24 * luck(cid, 2));
    const x1 = x0 + Math.sin(a) * l * vis * SX;
    const y1 = y0 - Math.cos(a) * l * vis * SY;
    // A limb leaves along its parent's heading, then bends to its own.
    limbs[k].push(x0, y0, x0 + Math.sin(a0) * l * vis * 0.5 * SX, y0 - Math.cos(a0) * l * vis * 0.5 * SY, x1, y1);
    if (k > 1 && size > LEAF * 0.2) {
      leaves[(last ? 2 : 0) + (((bough >> SPLIT) & 1) ^ ODD)].push(x1, y1, size);
      if (bough >> 1 === LIT) leaves[4].push(x1, y1, size);
    }
    if (!last) fork(x1, y1, a, l, k + 1, cid, bend, bough);
  }
}

const cell: Cell = {
  title: "128 Branches, Zero Commits",
  note: "USE GIT: the one shared file forks 128 ways and never merges, so the house's PCs get cabled together. MULTI-PC.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat } = f;
    const unit = Math.min(w, h);
    const g = Math.sqrt(w * h); // the size of things, whatever the box's shape
    const hit = kick * (0.45 + 0.55 * heat); // a quiet room hits softer
    const phase = (beat / 8) % 1; // two bars to a tree
    const nth = Math.floor(beat);
    swayT += f.dt * (0.2 + 0.7 * heat);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // The sign, measured first: the tree forks just above it. In a tall box
    // the words stack; in a wide one the plan cuts in late in the second bar.
    const tall = w < h * 0.85;
    const plan = w >= h && phase >= 0.75;
    const words = tall ? ["USE", "GIT"] : [plan ? "MULTI-PC" : "USE GIT"];
    let fs = h * 0.17; // capitals come out at 12% of the height
    ctx.font = `800 ${fs.toFixed(2)}px ${MONO}`;
    let tw = Math.max(...words.map((s) => ctx.measureText(s).width));
    const fit = Math.min(1, (w * 0.84) / tw); // never wider than the box
    fs *= fit; tw *= fit;
    const pw = tw + fs * 0.4;
    const ph = words.length * fs * 0.95 + fs * 0.2;
    const sy = h - ph / 2 - h * 0.035;
    const ox = w / 2, oy = sy - ph / 2 - h * 0.07; // where the trunk forks

    // The house's PCs in the room either side of the sign, all on one cable
    // that comes in at one edge of the box and leaves by the other.
    const room = (w - pw) / 2;
    const cols = Math.max(1, Math.round(room / (g * 0.2)));
    const ps = Math.min((room / cols) * 0.8, h * 0.2);
    const rows = Math.max(1, Math.floor(ph / (ps * 1.05)));
    const pcs: number[] = [];
    for (let i = 0; i < 2 * cols * rows; i++) {
      const right = i >= cols * rows;
      const r = right ? rows - 1 - (i % rows) : i % rows; // down, then back up
      const hop = (i + nth) % 2 ? hit * ps * 0.3 : 0; // every other one jumps
      pcs.push(
        (right ? w - room : 0) + ((Math.floor(i / rows) % cols) + 0.5) * (room / cols),
        sy + (r - (rows - 1) / 2) * (ph / rows) - hop,
      );
    }
    const sag = unit * (0.03 + 0.07 * wob);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    let cx = -g * 0.03, cy = pcs[1];
    ctx.moveTo(cx, cy);
    for (let i = 0; i <= pcs.length; i += 2) {
      const nx = i < pcs.length ? pcs[i] : w + g * 0.03;
      const ny = i < pcs.length ? pcs[i + 1] : cy;
      const low = Math.min(sag, Math.hypot(nx - cx, ny - cy) * 0.4);
      ctx.quadraticCurveTo((cx + nx) / 2, Math.max(cy, ny) + low, nx, ny);
      cx = nx; cy = ny;
    }
    ctx.lineWidth = g * 0.02;
    ctx.strokeStyle = alpha(CYAN, 0.9);
    ctx.stroke();
    // Blocky monitors on a stub of a neck; the screens take turns to light.
    ctx.beginPath();
    for (let i = 0; i < pcs.length; i += 2) {
      ctx.rect(pcs[i] - ps / 2, pcs[i + 1] - ps * 0.42, ps, ps * 0.8);
      ctx.rect(pcs[i] - ps * 0.16, pcs[i + 1] + ps * 0.36, ps * 0.32, ps * 0.16);
    }
    ctx.fillStyle = PINK;
    ctx.fill();
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = pass * 2; i < pcs.length; i += 4)
        ctx.rect(pcs[i] - ps * 0.32, pcs[i + 1] - ps * 0.26, ps * 0.64, ps * 0.44);
      ctx.fillStyle = BG;
      ctx.fill();
      ctx.fillStyle = alpha(YELLOW, pass === nth % 2 ? kick : 0);
      ctx.fill();
    }

    // This frame's tree. It sheds its outer levels on the first beat of every
    // other bar and grows them back; heat adds two whole levels of forks.
    SEED = f.seed;
    EP = Math.floor(beat / 8);
    MORPH = smooth(0.85, 1, phase);
    G = 5 + 2 * heat - (0.8 + 0.8 * heat) * (1 - smooth(0, 0.22, phase));
    // How far the limbs add up to, so the canopy fills the box at any heat.
    let reach = 0;
    for (let k = 0; k < 7; k++) reach += clamp(5 + 2 * heat - k) * Math.pow(0.74, k);
    const push = 1 + 0.08 * hit; // the whole canopy lunges on the kick
    SX = ((w * 0.6) / reach) * push;
    SY = ((oy * 1.1) / reach) * push;
    SWAY = (0.25 + 0.45 * heat) * (0.6 + 0.8 * wob);
    ODD = nth % 2; // every kick the two inks change places,
    SHOVE = (ODD ? 0.05 : -0.05) * hit; // the canopy is shoved the other way,
    LIT = Math.floor(hash(nth * 31 + f.seed) * 3); // and a third of it is saved over
    SPLIT = Math.floor(beat / 4) % 2; // a bar of inks by sixths, a bar by thirds
    LEAF = g * lerp(0.056, 0.046, heat) * (1 + 0.16 * hit) * (0.95 + 0.1 * wob);
    limbs = [[], [], [], [], [], [], [], []];
    leaves = [[], [], [], [], []];
    fork(ox, oy, 0, 1, 1, 1, 0, 0);

    // Leaf blocks: a list of squares in one ink.
    const blocks = (l: number[], ink: string) => {
      if (!l.length) return;
      ctx.beginPath();
      for (let i = 0; i < l.length; i += 3) ctx.rect(l[i] - l[i + 2] / 2, l[i + 1] - l[i + 2] / 2, l[i + 2], l[i + 2]);
      ctx.fillStyle = ink;
      ctx.fill();
    };
    blocks(leaves[0], PINK);
    blocks(leaves[1], CYAN);
    blocks(leaves[4], alpha(YELLOW, kick * kick)); // the kick's flash

    // Limbs level by level, then the trunk, in the brightest ink: fat at the fork.
    // The three thickest levels get a dark keyline first, to stand off the leaves.
    const fat = 1 + 0.3 * hit;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = ctx.strokeStyle = pass ? YELLOW : BG;
      for (let k = pass ? limbs.length - 1 : 3; k > 0; k--) {
        const l = limbs[k];
        if (!l.length) continue;
        ctx.beginPath();
        for (let i = 0; i < l.length; i += 6) {
          ctx.moveTo(l[i], l[i + 1]);
          ctx.quadraticCurveTo(l[i + 2], l[i + 3], l[i + 4], l[i + 5]);
        }
        ctx.lineWidth = g * Math.max(0.013, 0.085 * Math.pow(0.7, k)) * fat + (pass ? 0 : unit * 0.03);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.moveTo(ox - g * 0.075 * fat, h);
    ctx.lineTo(ox - g * 0.042 * fat, oy);
    ctx.arc(ox, oy, g * 0.042 * fat, Math.PI, 0);
    ctx.lineTo(ox + g * 0.075 * fat, h);
    ctx.fill();

    // The newest leaves, in front of the twigs.
    blocks(leaves[2], PINK);
    blocks(leaves[3], CYAN);

    // The sign, over everything, knocked askew by each kick.
    ctx.translate(ox, sy);
    ctx.rotate(-0.03 + (ODD ? 0.07 : -0.07) * hit);
    ctx.scale(1 + 0.07 * hit, 1 + 0.07 * hit);
    const edge = unit * 0.018;
    ctx.fillStyle = BG;
    ctx.fillRect(-pw / 2 - edge, -ph / 2 - edge, pw + edge * 2, ph + edge * 2);
    ctx.fillStyle = plan ? PINK : YELLOW;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.fillStyle = BG;
    ctx.font = `800 ${fs.toFixed(2)}px ${MONO}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    words.forEach((s, i) => ctx.fillText(s, 0, (i + (1 - words.length) / 2) * fs * 0.95 + fs * 0.04));
    ctx.restore();
  },
};

export default cell;
