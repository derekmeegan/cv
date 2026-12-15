import { type Cell, MONO, alpha, clamp, hash, smooth } from "../kit";

// Five districts of one island city, each a street-tree that keeps forking.
// Every district is torn down and regrown in turn (a chunk at a time, because
// the whole thing is too big), always a different shape. A volcano coughs
// sparks, a casino blinks, and the bridges stop just short of each other.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELL = "#fffb96";

const NAMES = ["CARS", "GRAPHICS", "MAIN", "SCOPE", "ISLAND"];
const CHUNKS = 5;
const PERIOD = 8; // beats for one district to grow and fall

// Street segments (x1,y1,x2,y2 ...) in three classes, and building blocks.
let segs: number[][] = [[], [], []];
let blocks: number[] = [];
let U = 0;
let punch = 0;
let sway = 0;
let heatNow = 0;

// One street: grow it, then fork it again and again (the more heat the more).
function grow(
  x: number, y: number, a: number, len: number, d: number,
  id: number, prog: number, maxD: number,
) {
  const g = clamp(prog * (maxD + 1) - d);
  if (g <= 0) return;
  const L = len * g * (1 + 0.14 * punch);
  const x2 = x + Math.sin(a) * L;
  const y2 = y - Math.cos(a) * L;
  segs[d < 2 ? 0 : d < 4 ? 1 : 2].push(x, y, x2, y2);
  if (d >= maxD - 1) {
    // A block at the end of the street.
    blocks.push(x2, y2, U * (0.012 + 0.014 * hash(id + 5)) * g * (1 + 0.5 * punch));
  }
  if (d >= maxD || g < 1) return;
  const n = d === 0 && hash(id) < 0.3 + 0.5 * heatNow ? 3 : 2;
  const step = (Math.PI / 8) * (1 + ((hash(id + 3) * 2) | 0)) * (0.8 + 0.5 * heatNow);
  for (let k = 0; k < n; k++) {
    let a2 = a + (k - (n - 1) / 2) * step * 1.3 + (hash(id + 11 + k) - 0.5) * 0.3;
    a2 += sway * Math.sin(d * 1.7 + k) * (d / maxD);
    a2 = clamp(a2, -1.45, 1.45);
    grow(x2, y2, a2, len * (0.7 + 0.06 * hash(id + k)), d + 1,
      (Math.imul(id, 31) + k + 7) | 0, prog, maxD);
  }
}

// Draw all the segments of one class as one stroke.
function lines(ctx: CanvasRenderingContext2D, list: number[], col: string, wd: number) {
  ctx.strokeStyle = col;
  ctx.lineWidth = wd;
  ctx.beginPath();
  for (let i = 0; i < list.length; i += 4) {
    ctx.moveTo(list[i], list[i + 1]);
    ctx.lineTo(list[i + 2], list[i + 3]);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Island, Rebuilt in Chunks",
  note: "A city of forking streets, torn down and regrown a district at a time.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, wob, heat } = f;
    const u = Math.min(w, h);
    U = u;
    punch = kick;
    heatNow = heat;
    sway = 0.06 * wob;
    const y0 = h * 0.8;
    const bx = (c: number) => w * (0.12 + 0.19 * c);
    ctx.save();
    ctx.lineCap = "square";
    // Trails, and a pink flash on the kick.
    ctx.fillStyle = alpha(BG, 0.55 - 0.2 * heat);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = alpha(PINK, 0.1 * kick);
    ctx.fillRect(0, 0, w, h);
    // Volcano behind the middle districts.
    const vx = w * 0.5 + Math.sin(t * 0.2) * u * 0.04;
    const vw = u * (0.36 + 0.03 * kick);
    ctx.fillStyle = alpha(PINK, 0.3);
    ctx.beginPath();
    ctx.moveTo(vx - vw, y0);
    ctx.lineTo(vx - vw * 0.12, y0 - u * 0.4);
    ctx.lineTo(vx + vw * 0.12, y0 - u * 0.4);
    ctx.lineTo(vx + vw, y0);
    ctx.fill();
    // Sparks on a ballistic path, a fresh volley on every beat.
    const ph = beat % 1;
    const sparks = 10 + Math.round(26 * heat);
    ctx.fillStyle = YELL;
    ctx.beginPath();
    for (let i = 0; i < sparks; i++) {
      const hs = hash(i * 7 + Math.floor(beat) * 13);
      const vxs = (hs - 0.5) * u * 0.9;
      const vys = u * (0.5 + 0.7 * hash(i + 90));
      const sx = vx + vxs * ph;
      const sy = y0 - u * 0.4 - vys * ph + u * 1.1 * ph * ph;
      const sz = u * 0.012 * (1 - ph * 0.6);
      ctx.rect(sx, sy, sz, sz);
    }
    ctx.fill();
    // Stepped island ground and water.
    ctx.fillStyle = alpha(CYAN, 0.28);
    ctx.beginPath();
    for (let r = 0; r < 4; r++) ctx.rect(w * (0.02 + r * 0.04), y0 + r * u * 0.03, w * (0.96 - r * 0.08), u * 0.03);
    ctx.fill();
    ctx.strokeStyle = alpha(CYAN, 0.4);
    ctx.lineWidth = Math.max(1, u * 0.006);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const wy = y0 + u * (0.14 + 0.03 * i);
      const wx = (t * u * 0.1 * (1 + heat) + i * 77) % (w * 0.5);
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + w * 0.2, wy);
      ctx.moveTo(wx + w * 0.5, wy);
      ctx.lineTo(wx + w * 0.7, wy);
    }
    ctx.stroke();
    // Casino: a yellow box whose windows chase each other.
    const cx = w * 0.215;
    const cw = u * 0.2;
    const chh = u * 0.1;
    ctx.strokeStyle = YELL;
    ctx.lineWidth = Math.max(1, u * 0.01 * (1 + kick));
    ctx.strokeRect(cx - cw / 2, y0 - chh, cw, chh);
    ctx.fillStyle = PINK;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      if ((Math.floor(beat * 2) + i) % 3 === 0) {
        ctx.rect(cx - cw / 2 + cw * (0.08 + i * 0.15), y0 - chh * 0.7, cw * 0.1, chh * 0.4);
      }
    }
    ctx.fill();
    // The five districts, each on its own clock.
    segs = [[], [], []];
    blocks = [];
    const frs: number[] = [];
    for (let c = 0; c < CHUNKS; c++) {
      const p = (beat + c * 1.7) / PERIOD;
      const epoch = Math.floor(p);
      const fr = p - epoch;
      frs.push(fr);
      const prog = smooth(0, 0.55 - 0.2 * heat, fr) * (1 - smooth(0.9, 1, fr));
      const id = (epoch * 131 + c * 17 + f.seed * 1009) | 0;
      const maxD = 4 + Math.round(3 * heat);
      grow(bx(c), y0, (hash(id) - 0.5) * 0.3, u * 0.17, 0, id, prog, maxD);
    }
    const wdt = Math.max(1, u * 0.012) * (1 + 0.8 * kick);
    lines(ctx, segs[0], YELL, wdt * 1.6);
    lines(ctx, segs[1], CYAN, wdt);
    lines(ctx, segs[2], PINK, wdt * 0.7);
    // Blocks at the ends of the streets.
    ctx.fillStyle = PINK;
    ctx.beginPath();
    for (let i = 0; i < blocks.length; i += 3) {
      const s = blocks[i + 2];
      ctx.rect(blocks[i] - s / 2, blocks[i + 1] - s, s, s);
    }
    ctx.fill();
    ctx.fillStyle = YELL;
    ctx.beginPath();
    for (let i = 0; i < blocks.length; i += 3) {
      const s = blocks[i + 2];
      ctx.rect(blocks[i] - s * 0.15, blocks[i + 1] - s * 0.7, s * 0.3, s * 0.3);
    }
    ctx.fill();
    // Bridges that leave each district and give up before the next one.
    ctx.strokeStyle = YELL;
    ctx.lineWidth = Math.max(1, u * 0.008);
    ctx.beginPath();
    for (let c = 0; c < CHUNKS - 1; c++) {
      const by = y0 - u * (0.1 + 0.04 * c + 0.03 * kick);
      const gap = (0.1 + 0.08 * Math.sin(beat * 0.5 + c * 2)) * (bx(c + 1) - bx(c));
      const mid = (bx(c) + bx(c + 1)) / 2;
      ctx.moveTo(bx(c), by);
      ctx.lineTo(mid - gap, by);
      ctx.moveTo(mid + gap, by - u * 0.025);
      ctx.lineTo(bx(c + 1), by - u * 0.025);
    }
    ctx.stroke();
    // Words, when there is room for them.
    if (u > 120) {
      ctx.textAlign = "center";
      ctx.font = `bold ${Math.round(u * 0.035)}px ${MONO}`;
      for (let c = 0; c < CHUNKS; c++) {
        const down = frs[c] > 0.92;
        ctx.fillStyle = down ? PINK : CYAN;
        ctx.fillText(down ? "ON BREAK" : NAMES[c], bx(c), y0 + u * 0.1);
      }
      ctx.font = `bold ${Math.round(u * (0.06 + 0.03 * kick))}px ${MONO}`;
      ctx.fillStyle = YELL;
      ctx.fillText("MEGA COOK", w / 2, u * 0.1);
      if (heat > 0.7) {
        ctx.fillStyle = alpha(PINK, (heat - 0.7) * 3);
        ctx.fillText("OVERCOOKED", w / 2, u * 0.2);
      }
    }
    ctx.restore();
  },
};
export default cell;