import { type Cell, MONO, TAU, alpha, clamp, hash, smooth } from "../kit";

// A hundred cooks and one pot. Studded bricks fly in and stack a pot on a
// diamond grid (COOKING), the lid breathes with the wobble, then the whole
// thing is knocked flat (OVERCOOKED). Every four bars a new, bigger pot.

const BG = "#0d0d0d";
const INKS = ["#ffd400", "#ff3b30", "#ffffff"];

/** A colour pulled toward the background: k=0 same, k=1 background. */
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (c: number) => Math.round(c + (13 - c) * k);
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
};

interface Brick {
  gx: number; gy: number; gz: number; // home on the grid
  ink: number; // which colour
  order: number; // 0..1, when it arrives
  vx: number; vy: number; vz: number; // how it flies when knocked
  lid: boolean;
}

let bricks: Brick[] = [];
let built = -1;

/** One pot per cycle: rings of bricks, more of them the hotter it is. */
function buildPot(cycle: number, heat: number) {
  const r = (k: number) => hash(cycle * 977 + k);
  const side = 4 + Math.floor(r(1) * 2); // 4 or 5 a side
  const layers = Math.min(4, 2 + Math.round(heat * 2 + r(2) * 0.6)); // overeager: extra layers
  bricks = [];
  let k = 0;
  for (let z = 0; z < layers; z++) {
    for (let x = 0; x < side; x++) {
      for (let y = 0; y < side; y++) {
        if (x > 0 && y > 0 && x < side - 1 && y < side - 1) continue;
        const a = r(10 + k++) * TAU;
        bricks.push({
          gx: x - (side - 1) / 2, gy: y - (side - 1) / 2, gz: z,
          ink: (z + Math.floor(cycle + r(3) * 3)) % 3,
          order: clamp(z / layers + r(400 + k) * 0.8 / layers),
          vx: Math.cos(a) * (2 + r(800 + k) * 5), vy: Math.sin(a) * (2 + r(900 + k) * 5),
          vz: 3 + r(700 + k) * 6, lid: false,
        });
      }
    }
  }
  // The lid: a 2x2 block that rides the wobble.
  for (let i = 0; i < 4; i++) {
    bricks.push({
      gx: (i % 2) - 0.5, gy: Math.floor(i / 2) - 0.5, gz: layers,
      ink: (cycle + 1) % 3, order: 0.95, vx: (i % 2 - 0.5) * 9,
      vy: (Math.floor(i / 2) - 0.5) * 9, vz: 10 + i, lid: true,
    });
  }
}

/** One studded isometric brick, top face centred on (x,y), half-width s. */
function brick(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string, stud: boolean) {
  const hh = s * 0.55;
  ctx.fillStyle = shade(ink, 0.35); // left face
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x, y + s / 2 + hh); ctx.lineTo(x - s, y + hh);
  ctx.fill();
  ctx.fillStyle = shade(ink, 0.6); // right face
  ctx.beginPath();
  ctx.moveTo(x + s, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x, y + s / 2 + hh); ctx.lineTo(x + s, y + hh);
  ctx.fill();
  ctx.fillStyle = ink; // top
  ctx.beginPath();
  ctx.moveTo(x, y - s / 2); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s / 2); ctx.lineTo(x - s, y);
  ctx.fill();
  if (!stud) return;
  ctx.fillStyle = shade(ink, 0.45); // the stud, raised
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.12, s * 0.4, s * 0.22, 0, 0, TAU);
  ctx.fill();
}

const cell: Cell = {
  title: "Mega Cook: one pot, a hundred bricks",
  note: "Everyone stacks the same pot at once until it boils over, gets knocked flat, and they build a bigger one anyway.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const cycle = Math.floor(f.beat / 16);
    const p = (f.beat % 16) / 16; // where in this pot's life we are
    if (cycle !== built) { built = cycle; buildPot(cycle, f.heat); }

    ctx.save();
    // Trails get longer as it overcooks.
    ctx.fillStyle = alpha(BG, 0.85 - 0.45 * f.heat * smooth(0.75, 0.85, p));
    ctx.fillRect(0, 0, w, h);

    const s = unit * (0.075 - 0.01 * f.heat) * (1 + 0.15 * f.wob); // half-width of a brick
    const zh = s * 0.55; // height of a layer
    const cx = w / 2;
    const cy = h * 0.62 + f.kick * unit * 0.01;
    const knock = smooth(0.8, 0.84, p); // the moment it all goes over
    const tk = Math.max(0, p - 0.8) * 16 * (60 / 140) * 1.4; // seconds since knocked
    const flip = cycle % 2 ? -1 : 1; // mirrored every other pot

    // The hundred cooks: little bricks scurrying on the floor grid toward the pot.
    const cooks = 10 + Math.round(f.heat * 8);
    for (let i = 0; i < cooks; i++) {
      const a = hash(i * 31 + cycle) * TAU + f.t * (0.2 + hash(i) * 0.6) * (i % 2 ? 1 : -1);
      const rr = 3.2 + 2.2 * Math.abs(Math.sin(f.t * 1.3 + i)) + knock * 3;
      const gx = Math.cos(a) * rr, gy = Math.sin(a) * rr;
      const hop = Math.abs(Math.sin(f.beat * Math.PI + i)) * zh * (0.4 + f.heat);
      brick(ctx, cx + (gx - gy) * s * flip, cy + (gx + gy) * s * 0.5 - hop, s * 0.35, INKS[i % 3], false);
    }

    // Where every brick of the pot is now: arriving, sitting, wobbling or flying.
    const placed = bricks.map((b, i) => {
      const arrive = smooth(b.order * 0.6, b.order * 0.6 + 0.08, p);
      let gx = b.gx * (1 + 0.25 * f.wob * (b.gz / 3)); // the pot opens with the wobble
      let gy = b.gy * (1 + 0.25 * f.wob * (b.gz / 3));
      let gz = b.gz + (1 - arrive) * 12; // dropped in from above
      gx += Math.sin(b.gz * 0.9 + f.t * 3) * f.wob * 0.6 * (b.gz / 2); // bend
      if (b.lid) gz += f.wob * 1.6 + f.kick * 0.5 * (0.5 + f.heat); // lid rattles
      if (knock > 0) {
        gx += b.vx * tk * (0.6 + f.heat); gy += b.vy * tk * (0.6 + f.heat);
        gz += b.vz * tk - 9 * tk * tk;
      }
      const shake = (hash(i + Math.floor(f.t * 20)) - 0.5) * f.heat * 0.15 * smooth(0.6, 0.8, p);
      return { b, gx: gx + shake, gy, gz, depth: gx + gy + gz * 0.01, on: arrive > 0.001 };
    });
    placed.sort((a, b) => a.depth - b.depth);

    const top = bricks.length ? bricks[bricks.length - 5].gz : 0;
    for (const q of placed) {
      if (!q.on) continue;
      const x = cx + (q.gx - q.gy) * s * flip;
      const y = cy + (q.gx + q.gy) * s * 0.5 - q.gz * zh;
      if (y < -s * 2 || y > h + s * 2) continue;
      brick(ctx, x, y, s, INKS[q.b.ink], q.b.lid || q.b.gz === top || knock > 0);
    }

    // Steam: rising diamonds out of the gap under the lid, with the wobble.
    ctx.fillStyle = alpha(INKS[2], 0.5 * f.wob * (1 - knock));
    for (let i = 0; i < 8 + f.heat * 10; i++) {
      const k = (f.t * 0.6 + hash(i)) % 1;
      const x = cx + Math.sin(k * 9 + i) * s * 1.5 * f.wob;
      const y = cy - (top + 1.5) * zh - k * unit * 0.4;
      const d = s * 0.25 * (1 - k);
      ctx.fillRect(x - d, y - d, d * 2, d * 2);
    }

    // The words, stamped like order tickets.
    const word = knock > 0 ? "OVERCOOKED" : p > 0.6 ? "MEGA COOK" : f.heat > 0.6 ? "MEGA COOKING" : "COOKING";
    const fs = Math.max(6, unit * (0.07 + 0.05 * knock + 0.03 * f.kick));
    ctx.font = `800 ${fs}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = knock > 0 ? INKS[1] : INKS[0];
    ctx.translate(w / 2, h * 0.14);
    ctx.rotate((knock * 0.3 + (f.wob - 0.5) * 0.12) * flip);
    ctx.fillText(word, 0, 0);
    if (f.heat > 0.4) {
      ctx.font = `700 ${fs * 0.4}px ${MONO}`;
      ctx.fillStyle = alpha(INKS[2], 0.5 + 0.5 * f.kick);
      ctx.fillText(knock > 0 ? "SWARMS OF AGENTS" : "LET HIM COOK", 0, fs * 0.9);
    }
    ctx.restore();
  },
};

export default cell;
