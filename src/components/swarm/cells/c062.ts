import { type Cell, MONO, TAU, alpha, hash, smooth } from "../kit";

// A divine crate with wings and a halo. Worn-out little bots stand around it
// on a 36-cell grid. Every 16 beats the lid pops and a TV rises out of the
// box, and the TV's screen is another TV, and that one holds another.

const BG = "#120404";
const OR = "#ff4d00";
const AM = "#ffb300";
const CR = "#ffe9c9";
const PAL: Record<string, string> = { o: OR, y: AM, c: CR, d: BG };
const SWAP: Record<string, string> = { o: AM, y: OR, c: CR, d: BG };

// Sprites: o orange, y amber, c cream, d background. One right wing (the
// left is its mirror); the "up" flap is the same rows upside down.
const WING = ["ccc.....", "cccccc..", "ccccccyy", "ycccyyyy", ".yyyyooo", "..yooo.."];
const BOX = [
  "oooooooooooo",
  "oyyyyyccyyyo",
  "oyyyyyccyyyo",
  "oyyyyyccyyyo",
  "oyyyyyccyyyo",
  "oooooooooooo",
];
const LID = ["cccccccccccc", "yyyyyccyyyyy", "oooooooooooo"];
// The workers: antenna, head, eyes (slits when tired), body, badge, legs.

const IDLE_WORDS = ["ON BREAK", "COOKING", "ON STRIKE", "MEGA COOKING", "SCOPE"];
const OPEN_WORDS = ["IS IT FIXED", "OVERCOOKED", "MEGA COOK", "SWARMS OF AGENTS", "LET HIM COOK"];
// Grid state for the frame being drawn.
let px = 1;
let ox = 0;
let oy = 0;
let fills = 0;

/** One rectangle in grid units, snapped to whole pixels. */
function rect(ctx: CanvasRenderingContext2D, col: string, gx: number, gy: number, gw: number, gh: number) {
  if (fills >= 385) return;
  fills++;
  const x0 = Math.round(ox + gx * px);
  const y0 = Math.round(oy + gy * px);
  const x1 = Math.round(ox + (gx + gw) * px);
  const y1 = Math.round(oy + (gy + gh) * px);
  ctx.fillStyle = col;
  ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
}

/** A sprite as runs of same-coloured cells, one rectangle per run. */
function spr(ctx: CanvasRenderingContext2D, rows: string[], gx: number, gy: number, pal = PAL, flip = false) {
  rows.forEach((raw, r) => {
    const row = flip ? [...raw].reverse().join("") : raw;
    let c = 0;
    while (c < row.length) {
      const ch = row[c];
      let e = c;
      while (e < row.length && row[e] === ch) e++;
      if (ch !== ".") rect(ctx, pal[ch], gx + c, gy + r, e - c, 1);
      c = e;
    }
  });
}

/** A TV whose screen holds a smaller TV, down to `maxD` levels. */
function tv(ctx: CanvasRenderingContext2D, gx: number, gy: number, s: number, d: number, maxD: number, shift: number, f: { t: number; heat: number }) {
  const fr = [OR, AM, CR][(d + shift) % 3];
  if (d < 2) {
    // Rabbit ears.
    for (const [ex, ey] of [[2, 2], [3, 1], [7, 2], [6, 1]]) rect(ctx, fr, gx + ex * s, gy - ey * s, 0.8 * s, s);
  }
  rect(ctx, fr, gx, gy, 10 * s, 7 * s);
  rect(ctx, BG, gx + s, gy + s, 8 * s, 5 * s);
  if (d < maxD && s * 4 * px > 1.5) {
    tv(ctx, gx + 2 * s, gy + 1.4 * s, 0.6 * s, d + 1, maxD, shift, f);
  } else {
    // The last screen: a flicker of snow.
    const fl = hash(Math.floor(f.t * 12) + d);
    rect(ctx, alpha(CR, 0.3 + 0.5 * fl), gx + s, gy + s, 8 * s, 5 * s);
  }
  if (d === 0) rect(ctx, alpha(CR, 0.3), gx + s, gy + s + ((f.t * 3) % 5) * s, 8 * s, 0.5 * s);
}

const cell: Cell = {
  title: "Divine Crate, Another TV",
  note: "A winged, haloed loot box opens with ceremony. Inside: a TV, showing a TV. The bots have seen it before.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, heat: H } = f;
    px = Math.min(w, h) / 36;
    ox = (w - 36 * px) / 2;
    oy = (h - 36 * px) / 2;
    fills = 0;
    const [gw, gh, gx0, gy0] = [w / px, h / px, -ox / px, -oy / px];

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    const lum = 0.25 + 0.75 * Math.pow(H, 0.6);
    ctx.globalAlpha = lum;
    // Where we are in the 16-beat ceremony, and which ceremony it is.
    const bar = Math.floor(beat / 16);
    const p = (beat / 16) % 1;
    const lift = smooth(0.48, 0.56, p) * (1 - smooth(0.92, 0.99, p));
    const rise = smooth(0.54, 0.78, p) * (1 - smooth(0.88, 0.98, p));
    const build = smooth(0.25, 0.46, p) * (1 - smooth(0.47, 0.5, p));
    const dir = bar % 2 ? 1 : -1;
    // Shake before the lid goes, and a hover that jumps on the kick.
    const amp = build * (0.3 + 1.6 * H);
    const sx = Math.round((hash(Math.floor(t * 24) * 3 + bar) - 0.5) * 2 * amp);
    const hy = Math.round(Math.sin(t * 1.3) - kick * H * 1.6) + Math.round((hash(Math.floor(t * 24) * 5) - 0.5) * 2 * amp);
    // A flash on the kick when it is hot.
    if (H > 0.4) rect(ctx, alpha(OR, 0.1 * kick * H), gx0, gy0, gw, gh);
    // Beams out of the open crate.
    if (lift > 0.05) {
      const beams = 2 + Math.round(H * 8);
      for (let k = 0; k < beams; k++) {
        const bx = 12 + hash(k * 7 + bar * 9) * 12;
        const fl = 0.15 + 0.35 * hash(Math.floor(t * 10) + k * 17);
        rect(ctx, alpha(AM, fl * lift), bx, gy0, 1 + (k % 2), 15 + hy - gy0);
      }
    }
    // Embers rising: more of them the hotter it gets.
    const embers = Math.floor(H * 36);
    for (let i = 0; i < embers; i++) {
      const sp = (0.3 + H) * (2 + 6 * hash(i + 9));
      const y = gy0 + gh - ((hash(i * 5 + 1) * gh + t * sp) % gh);
      const x = gx0 + hash(i * 3 + bar) * gw;
      rect(ctx, alpha(i % 3 ? AM : CR, 0.7), Math.floor(x), Math.floor(y), 1, 1);
    }
    // Floor line, and the crate's shadow.
    rect(ctx, alpha(OR, 0.35), gx0, 31, gw, 1);
    const sw = 12 - hy * 0.8 - rise * 2;
    rect(ctx, alpha(OR, 0.5), 18 - sw / 2, 31, sw, 1);
    // Halo: a tilted ring of dots, riding up with the TV.
    const haloY = 7 - 5 * rise + hy;
    const dots = 8 + Math.round(H * 8);
    for (let k = 0; k < dots; k++) {
      const a = (k / dots) * TAU + t * (0.3 + H * 3);
      const hot = Math.sin(a) > 0 ? 0.95 : 0.5;
      rect(ctx, alpha(AM, hot), Math.round(18 + sx + Math.cos(a) * 6.5), Math.round(haloY + Math.sin(a) * 1.5), 1, 1);
    }
    // Wings flap faster as the heat goes up.
    const flap = Math.sin(t * TAU * (0.5 + 5 * H));
    const wings = flap > 0 ? [...WING].reverse() : WING;
    const wy = 12 + hy + Math.round(flap * 1.5);
    spr(ctx, wings, 4 + sx, wy, PAL, true);
    spr(ctx, wings, 24 + sx, wy);
    // The TV, hidden below the rim of the box until it rises.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, oy + (15 + hy) * px);
    ctx.clip();
    const maxD = 1 + Math.round(H * 3);
    const shift = H > 0.5 ? Math.floor(beat * 0.5) : bar;
    tv(ctx, 13 + sx, 15 - 11 * rise + hy + 2, 1, 0, maxD, shift, f);
    ctx.restore();
    // The box, a glow along its rim when open, and the lid flung aside.
    spr(ctx, BOX, 12 + sx, 15 + hy);
    if (lift > 0.1) rect(ctx, alpha(CR, lift), 13 + sx, 15 + hy, 10, 1);
    spr(ctx, LID, 12 + sx + Math.round(lift * 10 * dir), 12 + hy - Math.round(lift * 6));
    // The workers: slits for eyes, drooping antennae, and some asleep.
    const n = 1 + Math.round(H * 9);
    const gap = Math.min(4.2, 30 / n);
    const step = Math.floor(beat * (1 + H)) % 2;
    let zs = 0;
    ctx.font = `bold ${Math.max(6, px * 2.2)}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < n; i++) {
      const back = i % 2;
      const bx = Math.round(18 + (i - (n - 1) / 2) * gap + Math.sin(t * 0.6 + i * 2.1) * (0.6 + 1.6 * H) - 2);
      const asleep = hash(i * 13 + bar * 5) < 0.55 * (1 - H) + 0.05;
      const hop = !asleep && kick > 0.5 && H > 0.3 && (i + Math.floor(beat)) % 2 === 0 ? -1 : 0;
      const top = (back ? 23 : 25) + hop + (asleep ? 1 : 0);
      const blink = hash(Math.floor(t * 0.8) * 31 + i) > 0.93;
      const eyes = asleep ? "ooooo" : blink ? "ododo" : "ococo";
      const ant = asleep || H < 0.3 ? "..yy." : "..y..";
      const legs = step ? "y...y" : ".y.y.";
      const rows = [ant, "ooooo", eyes, "yyyyy", "yycyy"];
      if (!asleep) rows.push(legs);
      ctx.globalAlpha = lum * (back ? 0.7 : 1);
      spr(ctx, rows, bx, top, i % 2 ? SWAP : PAL);
      if (asleep && zs < 3 && fills < 380) {
        zs++;
        ctx.fillStyle = CR;
        ctx.fillText("z", ox + (bx + 5) * px, oy + (top - ((t * 1.5 + i) % 3)) * px);
      }
    }
    ctx.globalAlpha = lum;
    // The caption: tired before the lid, smug after.
    const word = p < 0.5 ? IDLE_WORDS[Math.floor(hash(bar * 7 + 3) * IDLE_WORDS.length)] : OPEN_WORDS[Math.floor(hash(bar * 11 + 5) * OPEN_WORDS.length)];
    ctx.font = `bold ${Math.max(6, px * 2.2)}px ${MONO}`;
    ctx.fillStyle = p < 0.5 ? alpha(CR, 0.55) : AM;
    ctx.fillText(word, w / 2, oy + 33.8 * px, 34 * px);

    ctx.restore();
  },
};

export default cell;
