import { type Cell, MONO, TAU, alpha, clamp, noise, rng, smooth } from "../kit";

// MEGA COOK: a hundred cooks and one pot. Cooks are particles carried by a
// noise flow field. The field spirals into the pot in the middle, and the
// bass bends it. Cold, a few cooks drift. Hot, hundreds spiral in, the pot
// boils over, and the whole thing reads OVERCOOKED.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";
const INKS = [PINK, CYAN, YELLOW];

interface Cook {
  x: number;
  y: number;
  px: number;
  py: number;
  ink: number;
  speed: number;
  life: number;
}

const MAX = 300;
let cooks: Cook[] = [];
let madeFor = "";
let next = rng(46);
let spin = 0;

// Put a cook on the rim of the box, ready to run.
const spawn = (c: Cook, w: number, h: number) => {
  const a = next() * TAU;
  const r = Math.hypot(w, h) * 0.5;
  c.x = c.px = w / 2 + Math.cos(a) * r * (0.7 + next() * 0.3) * (w > h ? 1 : w / h);
  c.y = c.py = h / 2 + Math.sin(a) * r * (0.7 + next() * 0.3) * (h > w ? 1 : h / w);
  c.life = 2 + next() * 6;
};

const cell: Cell = {
  title: "A hundred cooks, one pot",
  note: "Flow-field cooks spiral into a pot until the bass bends them and it boils over: MEGA COOK, then OVERCOOKED.",
  draw(ctx, f) {
    const { w, h, t, heat, kick, wob, dt } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      next = rng(f.seed + 7);
      cooks = Array.from({ length: MAX }, () => {
        const c: Cook = { x: 0, y: 0, px: 0, py: 0, ink: Math.floor(next() * 3), speed: 0.6 + next() * 0.8, life: 0 };
        spawn(c, w, h);
        // Scatter the first crowd so the box is not empty.
        c.x = c.px = next() * w;
        c.y = c.py = next() * h;
        return c;
      });
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    }

    const cx = w / 2;
    const cy = h / 2;
    const potR = unit * (0.07 + 0.05 * heat + 0.03 * kick * heat);
    spin += dt * (0.4 + 3 * heat) * (1 + wob);

    ctx.save();
    // Trails: they linger longer the hotter it gets.
    ctx.fillStyle = alpha(BG, 0.2 - 0.14 * heat);
    ctx.fillRect(0, 0, w, h);

    // The crowd grows from a handful to everyone.
    const count = Math.round(8 + (MAX - 8) * heat * heat);
    const buckets: number[][] = [[], [], []];
    const scale = 2.6 / unit;
    const pull = 0.25 + 1.6 * heat;
    const bend = 0.5 + 2.5 * wob * heat;

    for (let i = 0; i < count; i++) {
      const c = cooks[i];
      const dx = c.x - cx;
      const dy = c.y - cy;
      const d = Math.hypot(dx, dy) + 0.001;
      // Flow angle: noise, bent by the bass, plus a spiral toward the pot.
      const n = noise(c.x * scale, c.y * scale, t * 0.25 + spin * 0.1);
      const around = Math.atan2(dy, dx) + Math.PI / 2;
      const inward = Math.atan2(-dy, -dx);
      const swirl = clamp(heat * 1.2);
      const ang = n * TAU * (1 + bend) + Math.sin(d / unit * 9 - t * 3) * wob * heat;
      let vx = Math.cos(ang) * (1 - swirl * 0.6);
      let vy = Math.sin(ang) * (1 - swirl * 0.6);
      vx += (Math.cos(around) * 0.8 + Math.cos(inward) * pull * 0.5) * swirl;
      vy += (Math.sin(around) * 0.8 + Math.sin(inward) * pull * 0.5) * swirl;
      const v = unit * (0.12 + 0.55 * heat + 0.3 * kick * heat) * c.speed * dt;
      c.px = c.x;
      c.py = c.y;
      c.x += vx * v * 3;
      c.y += vy * v * 3;
      c.life -= dt;
      // Cooks that reach the pot, run out of time or leave the box start over.
      if (d < potR * 0.9 || c.life <= 0 || c.x < -20 || c.y < -20 || c.x > w + 20 || c.y > h + 20) {
        spawn(c, w, h);
      } else {
        // Hot cooks go yellow and pink; cool ones cyan.
        const pick = (c.ink + (n > 0.7 - 0.4 * heat ? 1 : 0)) % 3;
        buckets[heat > 0.5 ? pick : pick === 2 ? 1 : pick].push(i);
      }
    }

    // One stroke per ink keeps it cheap.
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, unit * (0.004 + 0.006 * heat));
    for (let k = 0; k < 3; k++) {
      if (!buckets[k].length) continue;
      ctx.strokeStyle = alpha(INKS[k], 0.45 + 0.5 * heat);
      ctx.beginPath();
      for (const i of buckets[k]) {
        const c = cooks[i];
        ctx.moveTo(c.px, c.py);
        ctx.lineTo(c.x, c.y);
      }
      ctx.stroke();
    }

    // The pot: a dark disc with a ring, shaking harder as it heats.
    const shake = unit * 0.012 * heat * heat * (0.5 + kick);
    const px = cx + Math.sin(t * 61) * shake;
    const py = cy + Math.cos(t * 53) * shake;
    ctx.fillStyle = alpha(BG, 0.92);
    ctx.beginPath();
    ctx.arc(px, py, potR, 0, TAU);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, unit * 0.012);
    ctx.strokeStyle = heat > 0.8 ? YELLOW : PINK;
    ctx.stroke();

    // Bubbles climb out of the pot as it boils.
    const bubbles = Math.round(2 + 14 * heat);
    ctx.fillStyle = alpha(CYAN, 0.8);
    ctx.beginPath();
    for (let b = 0; b < bubbles; b++) {
      const ph = (t * (0.4 + heat) + b / bubbles) % 1;
      const bx = px + Math.sin(b * 12.9 + t) * potR * 0.6;
      const by = py - ph * potR * (1 + 2.5 * heat);
      const br = unit * 0.008 * (1 - ph) * (1 + heat * 1.5);
      ctx.moveTo(bx + br, by);
      ctx.arc(bx, by, br, 0, TAU);
    }
    ctx.fill();

    // Words: MEGA COOK while it simmers, OVERCOOKED when it boils over.
    const over = smooth(0.8, 0.95, heat);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${Math.round(unit * (0.05 + 0.03 * over))}px ${MONO}`;
    if (heat > 0.25) {
      ctx.fillStyle = alpha(over > 0 ? YELLOW : CYAN, smooth(0.25, 0.5, heat) * (1 - over * 0.3));
      ctx.fillText("MEGA COOK", cx, cy + potR + unit * 0.08);
    }
    if (over > 0 && (Math.floor(f.beat * 2) % 2 === 0 || kick > 0.5)) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 9) * 0.06 * over);
      ctx.font = `bold ${Math.round(unit * 0.13 * (0.9 + 0.2 * kick))}px ${MONO}`;
      ctx.fillStyle = alpha(PINK, over);
      ctx.fillText("OVERCOOKED", 3, 3);
      ctx.fillStyle = alpha(YELLOW, over);
      ctx.fillText("OVERCOOKED", 0, 0);
      ctx.restore();
    }
    ctx.restore();
  },
};

export default cell;
