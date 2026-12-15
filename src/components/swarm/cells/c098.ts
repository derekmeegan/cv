import { type Cell, TAU, alpha, hash, MONO } from "../kit";

// Sub-agents out the wazoo, on an oscilloscope. Every agent is a Lissajous
// figure; every figure hands three smaller figures to points on its own
// trace, and those do the same, down as far as the heat allows. A flat
// voice line runs through the middle. The new hire keeps second-guessing:
// now and then a child flips to the wrong side of its parent, and the
// screen asks if anything is fixed.

const BG = "#020b05";
const BRIGHT = "#d5ffe3";
const GREEN = "#00ff66";
const DIM = "#0a7a3a";

// Frequency pairs for each depth: the shape of an agent at that level.
const RATIOS: [number, number][] = [
  [3, 2],
  [5, 4],
  [3, 4],
  [5, 6],
  [7, 6],
];
// How many points each figure is traced with, by depth.
const STEPS = [72, 44, 30, 22, 16];
const MAX_DEPTH = 5;

interface Node {
  x: number;
  y: number;
  r: number;
  ph: number;
  id: number;
}

let spin = 0;

const cell: Cell = {
  title: "Swarm scope",
  note: "Lissajous agents hand smaller Lissajous agents to their own traces: a recursion with no floor.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const heat = f.heat;
    ctx.save();

    // Phosphor trails: shorter memory when hot.
    ctx.fillStyle = alpha(BG, 0.32 - 0.14 * heat);
    ctx.fillRect(0, 0, w, h);

    // The scope's phase runs faster the hotter it gets.
    spin += f.dt * (0.35 + 2.6 * heat * heat + 0.8 * f.wob * heat);

    // How deep it goes: one level at rest, five at the drop.
    const reach = 1 + heat * (MAX_DEPTH - 1) * 0.999;
    const levels = Math.floor(reach) + 1;
    const fresh = reach - Math.floor(reach);
    const kids = heat < 0.35 ? 2 : 3;
    const rootR = unit * (0.07 + 0.2 * heat + 0.03 * f.kick);
    const bar = Math.floor(f.beat / 4);

    let layer: Node[] = [{ x: w / 2, y: h / 2, r: rootR, ph: 0, id: 1 }];
    ctx.lineJoin = "round";

    for (let d = 0; d < levels && d < MAX_DEPTH; d++) {
      const [a, b] = RATIOS[(d + bar) % RATIOS.length];
      const steps = STEPS[d];
      const next: Node[] = [];
      // Newest level fades in as the heat reaches it.
      const fade = d === levels - 1 && d > 0 ? fresh : 1;
      ctx.lineWidth = Math.max(0.6, unit * (0.007 - d * 0.0011) * (1 + f.kick * 0.5));
      ctx.strokeStyle = alpha(d === 0 ? BRIGHT : d % 2 ? GREEN : DIM, (d === 0 ? 0.95 : 0.7) * fade);
      ctx.beginPath();
      for (const n of layer) {
        // Each agent's figure, drifting its own way.
        const pa = n.ph + spin * (0.6 + hash(n.id) * 0.8);
        for (let s = 0; s <= steps; s++) {
          const th = (s / steps) * TAU;
          const px = n.x + Math.sin(a * th + pa) * n.r;
          const py = n.y + Math.sin(b * th) * n.r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        // Hand out the children: points riding along this trace.
        if (d < MAX_DEPTH - 1) {
          for (let k = 0; k < kids; k++) {
            const id = n.id * 4 + k;
            // The new hire second-guesses: some children flip sides each bar.
            const wrong = hash(id * 7 + bar) > 0.9 - 0.1 * heat ? 1 : 0;
            const th = spin * 0.9 * (k % 2 ? -1 : 1) + (k / kids) * TAU + wrong * Math.PI;
            next.push({
              x: n.x + Math.sin(a * th + pa) * n.r,
              y: n.y + Math.sin(b * th) * n.r,
              r: n.r * (0.4 + 0.08 * f.wob * heat),
              ph: hash(id) * TAU,
              id,
            });
          }
        }
      }
      ctx.stroke();
      layer = next;
    }

    // The voice: a flat line through everything, shaken by the bass.
    const amp = unit * (0.004 + 0.07 * f.wob * heat + 0.02 * f.kick);
    ctx.strokeStyle = alpha(BRIGHT, 0.35 + 0.4 * heat);
    ctx.lineWidth = Math.max(0.8, unit * 0.004);
    ctx.beginPath();
    const cols = 90;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const env = Math.sin(u * Math.PI);
      const y = h / 2 + Math.sin(u * 40 + spin * 9) * amp * env * Math.sin(u * 7 + f.t);
      if (i === 0) ctx.moveTo(u * w, y);
      else ctx.lineTo(u * w, y);
    }
    ctx.stroke();

    // Labels from a confused new hire, only when there is room and heat.
    if (unit > 140) {
      ctx.font = `${Math.round(unit * 0.045)}px ${MONO}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(GREEN, 0.5);
      ctx.fillText(heat > 0.6 ? "SUB-AGENTS" : "SUB-AGENT?", unit * 0.04, unit * 0.04);
      ctx.textBaseline = "bottom";
      ctx.fillStyle = alpha(BRIGHT, 0.25 + 0.5 * heat);
      const ask = ["IS IT FIXED", "CODE WORDS", "OUT THE WAZOO", "LET HIM COOK"][bar % 4];
      ctx.fillText(ask + (heat < 0.5 ? "?" : ""), unit * 0.04, h - unit * 0.04);
    }
    ctx.restore();
  },
};

export default cell;
