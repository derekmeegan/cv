import { type Cell, MONO, TAU, alpha, clamp, noise, smooth } from "../kit";

// SWARM as a command that multiplies itself. Radial trunks fork and fork;
// the first forks carry the word, the later ones are just its texture.
// Every 16 beats the whole thing grows from nothing and is wiped, with
// a new temper each time. Kicks punch the branches out and spread them.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELL = "#fffb96";
const INKS = [PINK, CYAN, YELL];
const WORDS = ["SWARM", "SWARM IT", "MASS SWARMING", "MEGA SWARM", "SWARMS", "SWARM HARDER"];
const MAXD = 9;

// Line segments gathered per depth, drawn one stroke per depth.
const segs: number[][] = Array.from({ length: MAXD + 1 }, () => []);
const tips: number[] = [];
// Words to print this frame: x, y, angle, size, depth.
const labels: number[] = [];

let world = {
  unit: 1, cx: 0, cy: 0, spread: 0.5, ratio: 0.75, levels: 1,
  heat: 0, kick: 0, sway: 0, maxd: MAXD,
};

// Fork a branch: record it, then send out two more.
function branch(x: number, y: number, ang: number, len: number, d: number) {
  if (d > world.levels || d > world.maxd) return;
  // The newest level is only part-grown.
  const grow = clamp(world.levels - d);
  const l = len * (d === Math.floor(world.levels) ? grow : 1);
  const x2 = x + Math.cos(ang) * l;
  const y2 = y + Math.sin(ang) * l;
  segs[d].push(x, y, x2, y2);
  if (d <= 3) labels.push((x + x2) / 2, (y + y2) / 2, ang, l, d);
  if (d >= Math.floor(world.levels) || d === world.maxd) tips.push(x2, y2);
  const wob = world.sway * Math.sin(d * 1.3);
  const s = world.spread * (1 + 0.25 * Math.sin(d * 2.1 + world.sway * 3));
  const next = len * world.ratio;
  branch(x2, y2, ang - s + wob, next, d + 1);
  branch(x2, y2, ang + s + wob, next, d + 1);
}

const cell: Cell = {
  title: "SWARM, multiplied",
  note: "A command forks into itself until the word is only texture; every kick throws the branches open.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(f.beat / 4);
    const cycle = Math.floor(f.beat / 16);
    const p = (f.beat % 16) / 16;

    // Trails, thinner when the kick lands so the punch reads.
    ctx.save();
    ctx.fillStyle = alpha(BG, 0.38 - 0.18 * f.kick);
    ctx.fillRect(0, 0, w, h);

    // This bar's temper: how wide the forks open, how long they run.
    const temper = noise(bar * 0.77, f.seed, 3);
    world = {
      unit,
      cx: w / 2,
      cy: h / 2,
      spread: 0.3 + 0.45 * temper + 0.3 * f.kick + 0.12 * f.heat * Math.sin(f.t * 5),
      ratio: 0.72 + 0.06 * f.heat + 0.04 * noise(cycle, 9, 1),
      levels: 1 + (MAXD - 1 - 2 * (1 - f.heat)) * smooth(0, 0.85, p),
      heat: f.heat,
      kick: f.kick,
      sway: 0.08 * Math.sin(f.t * 0.9) + 0.14 * f.wob * f.heat,
      maxd: 5 + Math.round(2 * f.heat),
    };
    for (const s of segs) s.length = 0;
    tips.length = 0;
    labels.length = 0;

    // Trunks go outward from the middle, more of them when hotter.
    const trunks = 3 + Math.round(3 * f.heat) + (cycle % 2);
    const spin = f.t * 0.06 * (1 + 3 * f.heat) + cycle * 0.7;
    const len = unit * 0.15 * (1 + 0.3 * f.kick);
    for (let i = 0; i < trunks; i++) {
      const a = spin + (i / trunks) * TAU;
      branch(world.cx, world.cy, a, len * (w > h ? 1 + (h / w < 0.7 ? 0.1 : 0) : 1), 0);
    }

    // Strokes: one per depth, thinner and quieter the further out.
    ctx.lineCap = "round";
    for (let d = 0; d <= MAXD; d++) {
      const s = segs[d];
      if (!s.length) continue;
      ctx.strokeStyle = alpha(INKS[(d + cycle) % 3], clamp(0.95 - d * 0.06 + 0.2 * f.kick));
      ctx.lineWidth = Math.max(0.7, unit * (0.014 + 0.01 * f.kick) * Math.pow(0.72, d));
      ctx.beginPath();
      for (let i = 0; i < s.length; i += 4) {
        ctx.moveTo(s[i], s[i + 1]);
        ctx.lineTo(s[i + 2], s[i + 3]);
      }
      ctx.stroke();
    }

    // Bright dots at the growing tips.
    ctx.fillStyle = alpha(YELL, 0.9);
    ctx.beginPath();
    const dot = Math.max(1, unit * (0.006 + 0.006 * f.kick));
    for (let i = 0; i < tips.length && i < 300; i += 2) {
      ctx.moveTo(tips[i] + dot, tips[i + 1]);
      ctx.arc(tips[i], tips[i + 1], dot, 0, TAU);
    }
    ctx.fill();

    // The command itself, written along the first forks.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < labels.length; i += 5) {
      const [x, y, a, l, d] = [labels[i], labels[i + 1], labels[i + 2], labels[i + 3], labels[i + 4]];
      const word = WORDS[(Math.floor(i / 5) + bar + d) % WORDS.length];
      // Shrink the type to fit the branch it rides on.
      const size = Math.max(4, Math.min(l * 0.9 / (word.length * 0.62), unit * (0.07 - d * 0.014)));
      if (size < 4.5) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.cos(a) < 0 ? a + Math.PI : a);
      ctx.font = `700 ${size}px ${MONO}`;
      ctx.fillStyle = alpha(d % 2 ? BG : YELL, 0.9);
      // A dark halo under the light letters keeps them legible on the lines.
      if (d % 2 === 0) {
        ctx.strokeStyle = alpha(BG, 0.8);
        ctx.lineWidth = Math.max(1, size * 0.25);
        ctx.strokeText(word, 0, 0);
      }
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    // A fat SWARM at the root while the cycle is young, then it is buried.
    const rootA = 1 - smooth(0.05, 0.4, p);
    if (rootA > 0.02) {
      ctx.font = `800 ${unit * (0.16 + 0.05 * f.kick)}px ${MONO}`;
      ctx.fillStyle = alpha(PINK, rootA);
      ctx.fillText("SWARM", world.cx, world.cy);
    }
    ctx.restore();
  },
};

export default cell;
