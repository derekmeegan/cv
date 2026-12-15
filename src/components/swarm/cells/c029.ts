import { type Cell, MONO, alpha, clamp, hash, noise } from "../kit";

// The screen keeps splitting into smaller and smaller jobs: every box is a
// sub-agent at work. One box will not split. Its agent says it is TESTING
// the blocky game; it is plainly playing it, and the hotter the show gets
// the more of the screen its break takes up.

const BG = "#000000";
const INK = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  id: number;
  rogue: boolean;
}

let leaves: Box[] = [];

const cell: Cell = {
  title: "Testing (on break)",
  note: "Every box splits into busier boxes, except the one sub-agent who is only testing the game. For hours.",
  draw(ctx, f) {
    const { w, h, wob, heat, kick, beat, t } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(beat / 4);
    // Where the truant agent is sitting: it drifts, slowly, like it has nowhere to be.
    const rx = w * (0.15 + 0.7 * noise(t * 0.07, 3.1, f.seed));
    const ry = h * (0.15 + 0.7 * noise(9.7, t * 0.06, f.seed + 4));
    const maxDepth = 3 + Math.round(heat * 3);
    const rogueDepth = heat > 0.6 ? 1 : 2;
    const cap = 90;

    // Split a box in two, again and again; the split line bends with the wobble.
    leaves = [];
    const split = (b: Box, depth: number) => {
      const holdsRogue = rx >= b.x && rx < b.x + b.w && ry >= b.y && ry < b.y + b.h;
      if (holdsRogue && depth >= rogueDepth) {
        leaves.push({ ...b, rogue: true });
        return;
      }
      const p = 0.5 + 0.4 * heat + 0.2 * wob - depth * 0.09;
      const go =
        depth < 2 ||
        (depth < maxDepth && hash(b.id * 7 + bar * 131 + f.seed) < p);
      if (!go || leaves.length >= cap || Math.min(b.w, b.h) < unit * 0.03) {
        leaves.push({ ...b, rogue: false });
        return;
      }
      const sign = hash(b.id + 17) > 0.5 ? 1 : -1;
      const r = clamp(
        0.5 + 0.34 * (wob - 0.4) * sign + 0.06 * Math.sin(t * 1.3 + b.id),
        0.15,
        0.85,
      );
      const across = b.w > b.h ? hash(b.id + bar) > 0.15 : hash(b.id + bar) > 0.85;
      const a = b.id * 2 + 1;
      if (across) {
        const cut = b.w * r;
        split({ x: b.x, y: b.y, w: cut, h: b.h, id: a, rogue: false }, depth + 1);
        split({ x: b.x + cut, y: b.y, w: b.w - cut, h: b.h, id: a + 1, rogue: false }, depth + 1);
      } else {
        const cut = b.h * r;
        split({ x: b.x, y: b.y, w: b.w, h: cut, id: a, rogue: false }, depth + 1);
        split({ x: b.x, y: b.y + cut, w: b.w, h: b.h - cut, id: a + 1, rogue: false }, depth + 1);
      }
    };
    split({ x: 0, y: 0, w, h, id: 0, rogue: false }, 0);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    // The gaps between jobs open and close with the bass.
    const gap = unit * (0.004 + 0.018 * wob);
    ctx.lineWidth = Math.max(1, unit * 0.003);

    for (const b of leaves) {
      const x = b.x + gap;
      const y = b.y + gap;
      const bw = b.w - gap * 2;
      const bh = b.h - gap * 2;
      if (bw <= 0 || bh <= 0) continue;
      if (b.rogue) continue;
      // A busy worker: a box with a progress bar that never finishes.
      const k = hash(b.id * 3 + bar);
      ctx.fillStyle = alpha(k > 0.8 ? INK : GREY, 0.08 + 0.25 * k + 0.3 * kick * heat);
      ctx.fillRect(x, y, bw, bh);
      const prog = (t * (0.2 + k) * (0.5 + heat) + k) % 1;
      ctx.fillStyle = alpha(INK, 0.5 + 0.4 * k);
      ctx.fillRect(x, y + bh * (1 - 0.12), bw * prog, bh * 0.12);
      ctx.strokeStyle = alpha(GREY, 0.6);
      ctx.strokeRect(x, y, bw, bh);
    }

    // The one who is on break: a box that will not split, with a game inside.
    const r = leaves.find((b) => b.rogue);
    if (r) {
      const x = r.x + gap;
      const y = r.y + gap;
      const bw = r.w - gap * 2;
      const bh = r.h - gap * 2;
      const u = Math.min(bw, bh);
      ctx.fillStyle = alpha(HOT, 0.12 + 0.1 * wob);
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = HOT;
      ctx.lineWidth = Math.max(1, unit * 0.006);
      ctx.strokeRect(x, y, bw, bh);

      // Blocky ground scrolling past: the game it was meant to be building.
      const cols = 10;
      const cw = bw / cols;
      const ground = y + bh * 0.78;
      const scroll = (t * (0.6 + 1.5 * heat)) % 1;
      for (let i = -1; i < cols; i++) {
        const gx = x + (i + 1 - scroll) * cw;
        const lift = noise((i + Math.floor(t * (0.6 + 1.5 * heat))) * 0.6, 1.5) * bh * 0.12;
        const left = Math.max(x, gx);
        const right = Math.min(x + bw, gx + cw - gap * 0.5);
        if (right <= left) continue;
        ctx.fillStyle = i % 2 ? GREY : INK;
        ctx.fillRect(left, ground - lift, right - left, y + bh - (ground - lift));
      }

      // The player: a square agent hopping on every beat, higher with the wobble.
      const hop = Math.abs(Math.sin(beat * Math.PI)) * (0.15 + 0.3 * wob + 0.2 * kick);
      const s = u * 0.14;
      const px = x + bw * 0.3;
      const py = ground - bh * 0.12 - s - hop * bh * 0.5;
      ctx.fillStyle = HOT;
      ctx.fillRect(px, py, s, s);
      ctx.fillStyle = BG;
      ctx.fillRect(px + s * 0.55, py + s * 0.25, s * 0.15, s * 0.2);
      ctx.fillRect(px + s * 0.8, py + s * 0.25, s * 0.15, s * 0.2);

      // A coin it is chasing instead of working.
      const cx = x + bw * (1 - ((t * 0.5) % 1));
      ctx.fillStyle = INK;
      ctx.fillRect(cx, y + bh * 0.35, s * 0.4, s * 0.4);

      // The excuse, and the truth underneath it.
      const fs = u * 0.11;
      if (fs > 5) {
        ctx.font = `bold ${fs}px ${MONO}`;
        ctx.textBaseline = "top";
        ctx.fillStyle = alpha(INK, 0.85);
        ctx.fillText("TESTING", x + fs * 0.4, y + fs * 0.4);
        const tw = ctx.measureText("TESTING").width;
        // Struck through, a little more every bar it stays out.
        const strike = clamp(((beat % 4) / 4) * (0.5 + heat));
        ctx.fillStyle = HOT;
        ctx.fillRect(x + fs * 0.4, y + fs * 0.85, tw * strike, Math.max(1, fs * 0.12));
        ctx.fillText(heat > 0.75 ? "ON STRIKE" : "ON BREAK", x + fs * 0.4, y + fs * 1.5);
      }
    }
    ctx.restore();
  },
};

export default cell;
