import { type Cell, MONO, alpha, clamp, hash, lerp, smooth } from "../kit";

// The order form: one box per order, split again and again into smaller
// orders. Every order is the same impossible car (six wheels, two doors,
// four seats, no back seats) and the orders escalate: sedan, supercar, tank.
// One sub-agent, in pink, ignores the depth limit and keeps splitting.

const BG = "#000000";
const INK = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";
const TIERS = ["CARS", "FAST MODE", "MEGA COOK"];
const ROGUE = ["SCOPE", "OUT THE WAZOO", "SWARM HARDER", "OVERCOOKED"];

let ops = 0; // draws this frame, kept under budget

// One split's ratio, eased from the last bar's choice to this bar's.
function ratio(id: number, bar: number, k: number, wob: number) {
  const a = 0.5 + (hash(id * 31 + bar * 977) - 0.5) * 0.55;
  const b = 0.5 + (hash(id * 31 + (bar + 1) * 977) - 0.5) * 0.55;
  const bend = (wob - 0.5) * 0.28 * (hash(id + 7) < 0.5 ? -1 : 1);
  return clamp(lerp(a, b, smooth(0.6, 1, k)) + bend, 0.18, 0.82);
}

// The impossible vehicle, drawn inside a leaf. tier 0 sedan, 1 supercar, 2 tank.
function car(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tier: number, ink: string, f: { wob: number; kick: number }) {
  const bw = w * 0.78;
  const bh = h * (tier === 1 ? 0.18 : tier === 2 ? 0.3 : 0.24) * (1 + f.wob * 0.3);
  const bx = x + (w - bw) / 2;
  const by = y + h * 0.62 - bh - f.kick * h * 0.04;
  ctx.fillStyle = ink;
  ctx.beginPath();
  if (tier === 1) {
    // supercar: a wedge
    ctx.moveTo(bx, by + bh);
    ctx.lineTo(bx + bw * 0.25, by);
    ctx.lineTo(bx + bw, by + bh * 0.45);
    ctx.lineTo(bx + bw, by + bh);
  } else {
    ctx.rect(bx, by, bw, bh);
    // cabin, or turret
    const cw = bw * (tier === 2 ? 0.4 : 0.5);
    ctx.rect(bx + bw * 0.25, by - bh * 0.6, cw, bh * 0.6);
  }
  ctx.fill();
  ops++;
  // six wheels, always six
  const r = Math.max(0.6, bw / 16);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const cx = bx + r + (i * (bw - 2 * r)) / 5;
    ctx.moveTo(cx + r, by + bh + r * 0.6);
    ctx.arc(cx, by + bh + r * 0.6, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ops++;
  // two doors and a barrel for the tank
  ctx.strokeStyle = BG;
  ctx.lineWidth = Math.max(0.5, bw / 60);
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.4, by + bh * 0.15);
  ctx.lineTo(bx + bw * 0.4, by + bh * 0.9);
  ctx.moveTo(bx + bw * 0.62, by + bh * 0.15);
  ctx.lineTo(bx + bw * 0.62, by + bh * 0.9);
  ctx.stroke();
  ops++;
  if (tier === 2) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.8, bh * 0.18);
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.6, by - bh * 0.3);
    ctx.lineTo(bx + bw * (1.05 + f.wob * 0.15), by - bh * (0.5 + f.kick * 0.4));
    ctx.stroke();
    ops++;
  }
}

const cell: Cell = {
  title: "Six wheels, two doors, no back seats",
  note: "Orders split into orders, sedan to supercar to tank; one sub-agent keeps splitting past scope.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(f.beat / 4);
    const k = f.beat / 4 - bar;
    const tier = Math.floor(f.beat / 16) % 3;
    const limit = 2 + Math.round(f.heat * 3) + (hash(bar * 13) < 0.4 ? 1 : 0);
    const gap = unit * (0.004 + 0.02 * f.wob * (0.4 + f.heat));
    // the rogue: a leaf path chosen per bar that refuses to stop
    const rogueLeaf = (1 << limit) - 1 + Math.floor(hash(bar * 71 + f.seed) * (1 << limit));
    ops = 0;

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.55 + 0.45 * (1 - f.heat));
    ctx.fillRect(0, 0, w, h);
    ops++;
    let biggest = { x: 0, y: 0, w: 0, h: 0 };

    const split = (x: number, y: number, bw: number, bh: number, d: number, id: number, rogue: boolean) => {
      const deep = rogue ? limit + 3 : limit;
      const tiny = Math.min(bw, bh) < unit * 0.03;
      if (d >= deep || tiny || ops > 360) {
        // a leaf: an order
        const lit = hash(id * 5 + bar) < 0.18 + f.kick * 0.2;
        ctx.strokeStyle = rogue ? HOT : alpha(GREY, 0.7);
        ctx.lineWidth = Math.max(0.5, unit * 0.003);
        if (lit && !rogue) {
          ctx.fillStyle = alpha(INK, 0.12 + 0.2 * f.wob);
          ctx.fillRect(x, y, bw, bh);
          ops++;
        }
        ctx.strokeRect(x, y, bw, bh);
        ops++;
        if (Math.min(bw, bh) > unit * 0.09 && ops < 330) {
          car(ctx, x, y, bw, bh, rogue ? 2 : tier, rogue ? HOT : lit ? INK : GREY, f);
        }
        if (!rogue && bw * bh > biggest.w * biggest.h) biggest = { x, y, w: bw, h: bh };
        return;
      }
      // split the longer side, mostly; the rogue splits whichever way it likes
      const across = rogue ? hash(id + bar) < 0.5 : bw / bh > 0.7 + hash(id * 3 + bar) * 0.6;
      const r = ratio(id, bar, k, f.wob);
      const isRogue = (c: number) => rogue || (d + 1 === limit && id * 2 + c === rogueLeaf);
      const g = gap / (1 + d * 0.5);
      if (across) {
        const a = bw * r;
        split(x, y, a - g / 2, bh, d + 1, id * 2 + 1, isRogue(1));
        split(x + a + g / 2, y, bw - a - g / 2, bh, d + 1, id * 2 + 2, isRogue(2));
      } else {
        const a = bh * r;
        split(x, y, bw, a - g / 2, d + 1, id * 2 + 1, isRogue(1));
        split(x, y + a + g / 2, bw, bh - a - g / 2, d + 1, id * 2 + 2, isRogue(2));
      }
    };
    const m = unit * 0.03;
    split(m, m, w - 2 * m, h - 2 * m, 0, 0, false);

    // the term for this order, stamped across the biggest box
    if (biggest.w > unit * 0.2) {
      const word = hash(bar * 3) < 0.5 ? TIERS[tier] : ROGUE[bar % ROGUE.length];
      const size = Math.min(biggest.h * 0.18, (biggest.w * 1.5) / word.length);
      ctx.font = `700 ${size}px ${MONO}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(INK, 0.55 + 0.45 * f.kick);
      ctx.fillText(word, biggest.x + size * 0.3, biggest.y + size * 0.3);
    }
    ctx.restore();
  },
};

export default cell;
