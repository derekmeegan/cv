import { type Cell, MONO, TAU, alpha, clamp, noise, smooth } from "../kit";

// FAST MODE as a mandala. Rings of tokens spin at double speed each ring in,
// flames lick off the rim, and the words go round. One spoke has quietly
// stopped listening: it drifts off its slot, ignores the kick, and every
// bar it takes a little more of the wheel.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

let spin = 0; // how far the whole wheel has turned (sped up by heat)
let rogue = 0; // how far the rogue spoke has wandered
let lastBar = -1;
let rogueSlot = 0; // which spoke is the rogue this bar

// Words set on a circle, one letter at a time.
function ringText(
  ctx: CanvasRenderingContext2D,
  text: string,
  r: number,
  start: number,
  size: number,
) {
  const step = (size * 0.78) / r; // angle taken by one letter
  ctx.font = `700 ${size}px ${MONO}`;
  for (let i = 0; i < text.length; i++) {
    const a = start + i * step;
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }
}

const cell: Cell = {
  title: "Fast mode, mandala",
  note: "Everything doubles in speed, tokens burn off the rim, and one spoke goes its own way.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob } = f;
    const unit = Math.min(w, h);
    const R = unit * 0.46;
    const bar = Math.floor(f.beat / 4);
    if (bar !== lastBar) {
      lastBar = bar;
      rogueSlot = Math.floor(noise(bar * 3.1, f.seed) * 12) % 12;
      rogue += 0.15; // a little more drift each bar
    }
    // Double speed: the wheel turns faster the hotter it gets.
    spin += f.dt * (0.25 + 1.4 * heat) * 2;
    const t = f.t;
    const punch = 1 + kick * 0.09;

    ctx.save();
    // Translucent wash: burnt trails behind everything.
    ctx.fillStyle = alpha(BG, 0.28 - 0.1 * heat);
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.lineCap = "round";

    // Heat haze: a glow disc that thumps on the kick.
    ctx.fillStyle = alpha(ORANGE, 0.05 + 0.12 * kick * (0.4 + heat));
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.9 * punch, 0, TAU);
    ctx.fill();

    // Spokes: 12 of them, 24 when hot. The rogue one is drawn apart.
    const spokes = heat > 0.5 ? 24 : 12;
    const slot = TAU / spokes;
    ctx.strokeStyle = alpha(CREAM, 0.45 + 0.4 * kick);
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.beginPath();
    for (let i = 0; i < spokes; i++) {
      if (i % (spokes / 12) === 0 && i / (spokes / 12) === rogueSlot) continue;
      const a = i * slot + spin * 0.5;
      ctx.moveTo(Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12);
      ctx.lineTo(Math.cos(a) * R * punch, Math.sin(a) * R * punch);
    }
    ctx.stroke();

    // Rings of tokens: each ring in goes twice as fast as the last, and
    // alternate rings run backwards. Dots are batched per ring.
    for (let k = 0; k < 6; k++) {
      const r = R * (0.2 + k * 0.13) * (1 + kick * 0.04 * (k + 1) * 0.3);
      const n = 12 + k * 6;
      const dir = k % 2 ? -1 : 1;
      const base = spin * dir * Math.pow(2, k * 0.5);
      const dot = unit * (0.008 + 0.004 * k) * (1 + kick * 0.6);
      ctx.fillStyle = k % 3 === 0 ? CREAM : k % 3 === 1 ? ORANGE : PEACH;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = base + (i * TAU) / n;
        // Tokens wobble off the ring with the bass.
        const rr = r + Math.sin(i * 3 + t * 6) * wob * unit * 0.01;
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        ctx.moveTo(x + dot, y);
        ctx.arc(x, y, dot, 0, TAU);
      }
      ctx.fill();
    }

    // Flames: teardrop petals off the rim, one per spoke, flickering.
    const petals = spokes * 2;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? alpha(PEACH, 0.7) : alpha(ORANGE, 0.75);
      ctx.beginPath();
      for (let i = 0; i < petals; i++) {
        const a = (i * TAU) / petals + spin * 0.5 + (i % 2) * 0.01;
        const fl = noise(i * 1.7, t * (3 + 4 * heat), f.seed);
        const len = R * (0.05 + (0.1 + 0.28 * heat) * fl + 0.12 * kick) * (pass ? 0.6 : 1);
        const wide = (TAU / petals) * 0.38;
        const r0 = R * punch;
        const r1 = r0 + len;
        ctx.moveTo(Math.cos(a - wide) * r0, Math.sin(a - wide) * r0);
        ctx.quadraticCurveTo(
          Math.cos(a - wide * 0.3) * (r0 + len * 0.5),
          Math.sin(a - wide * 0.3) * (r0 + len * 0.5),
          Math.cos(a + wob * 0.05) * r1,
          Math.sin(a + wob * 0.05) * r1,
        );
        ctx.quadraticCurveTo(
          Math.cos(a + wide * 0.3) * (r0 + len * 0.5),
          Math.sin(a + wide * 0.3) * (r0 + len * 0.5),
          Math.cos(a + wide) * r0,
          Math.sin(a + wide) * r0,
        );
      }
      ctx.fill();
    }

    // The rogue spoke: off its slot, ignoring the kick, a ring of its own.
    {
      const a = rogueSlot * (TAU / 12) + spin * 0.5 + Math.sin(t * 0.7) * rogue * 0.4;
      const len = R * (0.55 + 0.35 * smooth(0, 1, rogue % 1));
      ctx.strokeStyle = PEACH;
      ctx.lineWidth = Math.max(2, unit * 0.012);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
      ctx.fillStyle = CREAM;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * len, Math.sin(a) * len, unit * 0.02, 0, TAU);
      ctx.fill();
    }

    // Words around the wheel, the outer one going the wrong way.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tsize = Math.max(7, unit * 0.045);
    if (unit > 120) {
      ctx.fillStyle = alpha(CREAM, 0.8);
      ringText(ctx, "FAST MODE FAST MODE", R * 0.35, spin * 2, tsize);
      ctx.fillStyle = alpha(PEACH, 0.35 + 0.65 * heat);
      ringText(ctx, "SPEND LIMIT  USAGE  CREDITS", R * 0.9, -spin * 1.3, tsize * 0.8);
    }

    // The hub: a hard core that pulses, with a hollow eye that closes
    // when the chat gets loud (heat).
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(0, 0, unit * (0.03 + 0.03 * kick), 0, TAU);
    ctx.fill();
    ctx.fillStyle = BG;
    ctx.beginPath();
    ctx.arc(0, 0, unit * 0.015 * (1 - clamp(heat) * 0.7 + kick * 0.5), 0, TAU);
    ctx.fill();

    ctx.restore();
  },
};

export default cell;
