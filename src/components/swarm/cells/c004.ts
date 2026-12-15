import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// A tidy mandala of rings and spokes, the staff's official work. One wedge
// of it has gone rogue: it drifts off its post, shoves outward on the kick
// and plays a little block game on its own rings (the "testing"). Every
// sixteenth beat the words LET HIM COOK flash and the wedge snaps shut.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

const RINGS = 8;
const CELLS = 5; // blocks across the rogue wedge, per ring

// Rogue state, kept between frames.
let wedge = 0; // where the rogue wedge sits (radians)
let ringF = 3; // the player's ring, smoothed
let colF = 2; // the player's column, smoothed
let ringT = 3; // where the player is headed
let colT = 2;
let lastBeat = -1;
let eaten: boolean[] = [];

const cell: Cell = {
  title: "Testing, Allegedly",
  note: "A mandala of staff, one wedge off the clock playing the game it was told to build.",
  draw(ctx, f) {
    const { w, h, t, dt, kick, heat } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const beatI = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);

    // Each bar the rogue picks a new post; each beat the player takes a step.
    if (lastBeat < 0) eaten = new Array(RINGS * CELLS).fill(false);
    if (beatI !== lastBeat) {
      lastBeat = beatI;
      ringT = clamp(Math.round(ringT + (hash(beatI * 3 + f.seed) - 0.5) * 3), 0, RINGS - 1);
      colT = clamp(Math.round(colT + (hash(beatI * 5 + 9 + f.seed) - 0.5) * 3), 0, CELLS - 1);
      eaten[ringT * CELLS + colT] = true;
      if (beatI % 16 === 0) eaten.fill(false);
    }
    const post = hash(bar * 7 + f.seed) * TAU;
    const gap = Math.atan2(Math.sin(post - wedge), Math.cos(post - wedge));
    wedge += gap * Math.min(1, dt * 3);
    ringF = lerp(ringF, ringT, Math.min(1, dt * 14));
    colF = lerp(colF, colT, Math.min(1, dt * 14));

    // The boss walks in on the last beat of sixteen: the wedge closes up and looks busy.
    const phase = (f.beat % 16) / 16;
    const boss = smooth(0.9, 0.97, phase) * (1 - smooth(0.985, 1, phase));
    const rogue = 1 - boss;
    const half = (0.3 + 0.25 * heat) * rogue + 0.001;

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.3);
    ctx.fillRect(0, 0, w, h);

    // The spokes: one path, jittering more as it heats up.
    const spokes = 18 + Math.round(heat * 18);
    ctx.strokeStyle = alpha(ORANGE, 0.55);
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.beginPath();
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU + t * 0.08;
      const d = Math.atan2(Math.sin(a - wedge), Math.cos(a - wedge));
      if (Math.abs(d) < half) continue; // the rogue wedge has no spokes
      const reach = unit * (0.32 + 0.1 * kick + 0.06 * heat * hash(i + bar * 31));
      ctx.moveTo(cx + Math.cos(a) * unit * 0.05, cy + Math.sin(a) * unit * 0.05);
      ctx.lineTo(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach);
    }
    ctx.stroke();

    // The rings: dashed blocks going round, odd rings the other way.
    // A ring now and then jumps a notch on the beat. Wedge left empty.
    const lw = unit * 0.026;
    const radius = (j: number) => unit * (0.09 + j * 0.043) * (1 + 0.05 * kick);
    ctx.lineWidth = lw;
    for (let j = 0; j < RINGS; j++) {
      const r = radius(j);
      const segs = 10 + j * 4;
      const dash = (r * TAU) / segs;
      const dir = j % 2 ? -1 : 1;
      const jump = hash(beatI + j * 17) < 0.1 + 0.3 * heat ? 0.5 : 0;
      ctx.setLineDash([dash * 0.62, dash * 0.38]);
      ctx.lineDashOffset = (dir * (t * (0.25 + 0.05 * j) + jump) * dash * 2) % (dash * segs);
      ctx.strokeStyle = j % 3 === 0 ? CREAM : j % 3 === 1 ? ORANGE : alpha(PEACH, 0.85);
      ctx.beginPath();
      ctx.arc(cx, cy, r, wedge + half, wedge - half + TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // The rogue wedge: a little grid of blocks, shoved outward by the kick.
    const shove = unit * 0.05 * kick * rogue;
    const spanA = half * 2;
    for (let j = 0; j < RINGS; j++) {
      for (let k = 0; k < CELLS; k++) {
        const here = j === ringT && k === colT;
        if (eaten[j * CELLS + k] && !here) continue;
        const a = wedge - half + ((k + 0.5) / CELLS) * spanA;
        const r = radius(j) + shove;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.rotate(a);
        const arc = Math.max(1, (spanA * r) / CELLS) * 0.7;
        ctx.fillStyle = (j + k) % 2 ? alpha(ORANGE, 0.9) : alpha(PEACH, 0.8);
        ctx.fillRect(-lw / 2, -arc / 2, lw, arc);
        ctx.restore();
      }
    }

    // The player, a cream square, mid-hop. It is "testing".
    const pa = wedge - half + ((colF + 0.5) / CELLS) * spanA;
    const pr = unit * (0.09 + ringF * 0.043) * (1 + 0.05 * kick) + shove;
    const px = cx + Math.cos(pa) * pr;
    const py = cy + Math.sin(pa) * pr;
    const ps = unit * (0.035 + 0.03 * kick);
    ctx.fillStyle = CREAM;
    ctx.fillRect(px - ps / 2, py - ps / 2, ps, ps);
    ctx.strokeStyle = PEACH;
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.strokeRect(px - ps, py - ps, ps * 2, ps * 2);

    // A burst of short rays on every kick.
    ctx.strokeStyle = alpha(PEACH, kick * 0.8);
    ctx.lineWidth = Math.max(1, unit * 0.006);
    ctx.beginPath();
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + bar * 0.4;
      const r0 = unit * (0.06 + 0.3 * (1 - kick));
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r0 + unit * 0.05), cy + Math.sin(a) * (r0 + unit * 0.05));
    }
    ctx.stroke();

    // The hub, and the words on it (the words only at a size to read).
    ctx.fillStyle = BG;
    ctx.beginPath();
    ctx.arc(cx, cy, unit * 0.055, 0, TAU);
    ctx.fill();
    if (unit > 110) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.03)}px ${MONO}`;
      ctx.fillStyle = boss > 0.5 ? PEACH : CREAM;
      ctx.fillText(boss > 0.5 ? "LET HIM COOK" : "ON BREAK", cx, cy);
      // The outer ring of words, letter by letter.
      const line = "SUB-AGENTS ON BREAK  ";
      ctx.font = `${Math.round(unit * 0.028)}px ${MONO}`;
      ctx.fillStyle = alpha(CREAM, 0.7);
      for (let i = 0; i < line.length; i++) {
        const a = (i / line.length) * TAU - t * 0.15;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * unit * 0.47, cy + Math.sin(a) * unit * 0.47);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillText(line[i], 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  },
};

export default cell;
