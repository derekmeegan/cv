import { type Cell, MONO, alpha, clamp, hash } from "../kit";

// A VIBESLOP folder with sixteen little worker-bots in it, drawn as coarse
// pixel art and redrawn only three times a second. At 0 heat one bot is
// slumped and the rest are gone home. As heat rises the bots wake up wrong:
// eyes go wide, bodies overcook, slop pixels litter the folder, and the
// verdict gets stamped across the bottom.

const BG = "#120404";
const ORANGE = "#ff4d00";
const AMBER = "#ffb300";
const CREAM = "#ffe9c9";

const COLS = 4;
const ROWS = 4;

// Sprites are 7 wide and 8 tall. b = body, a = antenna, c = cream (eyes).
const WIDE = ["a.....a", ".bbbbb.", "bccbccb", "bccbccb", ".bcccb.", "b.bbb.b", ".b...b.", "bb...bb"];
const UP = ["...a...", ".bbbbb.", "bbcbcbb", "bbbbbbb", ".bbbbb.", "b.bbb.b", ".b.b.b.", ".bb.bb."];
const LID = ["....a..", ".bbbbb.", "bbbbbbb", "bcbbbcb", ".bbbbb.", "b.bbb.b", ".b...b.", ".bb.bb."];
const SHUT = ["..a....", ".bbbbb.", "bbbbbbb", "bbbbbbb", ".bbbbb.", "bb.b.bb", "b.....b", "bb...bb"];

// What the verdict banner says as the heat climbs.
const VERDICT = ["ON BREAK", "VIBE CODING", "MEGA COOKING", "OVERCOOKED", "OUT THE WAZOO"];

/** Draw one sprite as merged runs of pixels, so it costs few fills. */
function sprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  p: number,
  body: string,
) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    let c = 0;
    while (c < row.length) {
      const ch = row[c];
      let e = c;
      while (e < row.length && row[e] === ch) e++;
      if (ch !== ".") {
        ctx.fillStyle = ch === "b" ? body : ch === "a" ? AMBER : CREAM;
        const x0 = Math.round(x + c * p);
        const y0 = Math.round(y + r * p);
        ctx.fillRect(x0, y0, Math.round(x + e * p) - x0, Math.round(y + (r + 1) * p) - y0);
      }
      c = e;
    }
  }
}

const cell: Cell = {
  title: "Four days in VIBESLOP",
  note: "Sixteen worn-out bots in a folder: asleep at 0, overcooked by the drop, verdict at three frames a second.",
  draw(ctx, f) {
    const { w, h, heat } = f;
    // Three frames a second: everything below is a function of the tick.
    const tick = Math.floor(f.t * 3);
    const bar = Math.floor(f.beat / 4);

    // Pixel size from the box: the folder is about 36 by 49 pixels.
    const p = Math.min(w / (COLS * 9 + 4), h / (ROWS * 10 + 10));
    const ox = (w - COLS * 9 * p) / 2;
    const oy = (h - (ROWS * 10 + 8) * p) / 2;
    const top = oy + 4 * p;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    // The drop lights the whole folder up on every kick.
    if (heat > 0.4) {
      ctx.fillStyle = alpha(ORANGE, 0.22 * (heat - 0.4) * f.kick);
      ctx.fillRect(0, 0, w, h);
    }

    // The folder itself: a tab, a body outline.
    const th = Math.max(1, p * 0.6);
    const fw = COLS * 9 * p;
    const fh = ROWS * 10 * p;
    ctx.fillStyle = alpha(AMBER, 0.35 + 0.3 * heat);
    ctx.fillRect(ox, oy + p, fw * 0.4, th);
    ctx.fillRect(ox, oy + p, th, 3 * p);
    ctx.fillRect(ox + fw * 0.4, oy + p, th, th * 2);
    ctx.fillRect(ox, top - th, fw, th);
    ctx.fillRect(ox, top - th, th, fh + th);
    ctx.fillRect(ox + fw - th, top - th, th, fh + th);
    ctx.fillRect(ox, top + fh - th, fw, th);

    // Folder name on the tab.
    ctx.font = `bold ${Math.max(6, p * 2.4)}px ${MONO}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = alpha(CREAM, 0.7);
    ctx.fillText("VIBESLOP", ox + p * 1.2, oy + p * 2.4);

    // The bots. Fewer than you would hope are at their desks.
    const awake = Math.round(1 + Math.pow(heat, 1.3) * 15);
    const always = bar % (COLS * ROWS);
    const shake = heat * p * 1.2;
    for (let i = 0; i < COLS * ROWS; i++) {
      const present = i === always || hash(i * 31 + bar * 17) < awake / 16;
      if (!present) continue;
      // How frazzled this bot is: mostly sleepy when cool, manic when hot.
      const mood = hash(i * 7 + 3 + (bar >> 1) * 5);
      const manic = mood < heat * 1.15 - 0.15;
      const blink = hash(tick * 13 + i) < 0.5;
      const sprites = manic ? (blink ? WIDE : UP) : blink ? LID : SHUT;
      // Tired bots slump a pixel lower; manic ones twitch and bounce on the kick.
      const jx = manic ? (hash(tick * 5 + i) - 0.5) * 2 * shake : 0;
      const jy = manic ? -f.kick * p * heat * 1.5 + (hash(tick * 3 + i * 2) - 0.5) * shake : p;
      const x = ox + (i % COLS) * 9 * p + p + jx;
      const y = top + Math.floor(i / COLS) * 10 * p + p + jy;
      const cooked = manic && heat > 0.65 && hash(i + tick) < heat * 0.6;
      ctx.globalAlpha = manic ? 1 : 0.45 + 0.35 * heat;
      sprite(ctx, sprites, x, y, p, cooked ? AMBER : ORANGE);
      // Sleepers breathe out a Z every other frame.
      if (!manic && tick % 2 === (i & 1)) {
        ctx.fillStyle = CREAM;
        ctx.font = `bold ${Math.max(6, p * 2)}px ${MONO}`;
        ctx.fillText("z", x + p * 7.5, y - p * 0.5 - ((tick + i) % 3) * p * 0.4);
      }
    }
    ctx.globalAlpha = 1;

    // Slop: stray pixels of generated nonsense, thickening with heat.
    const slop = Math.floor(heat * heat * 36);
    for (let i = 0; i < slop; i++) {
      const hx = hash(tick * 97 + i * 11);
      const hy = hash(tick * 57 + i * 23 + 5);
      const pick = hash(i * 3 + tick);
      ctx.fillStyle = pick < 0.5 ? AMBER : pick < 0.8 ? ORANGE : CREAM;
      const s = Math.max(1, Math.round(p * (hash(i + tick * 3) < 0.2 ? 2 : 1)));
      ctx.fillRect(Math.round(ox + hx * fw), Math.round(top + hy * fh), s, s);
    }

    // The verdict, stamped along the bottom; the word depends on the heat.
    const word = VERDICT[Math.min(4, Math.floor(clamp(heat + (bar % 2) * 0.03) * 5))];
    const size = Math.min(p * 3.6, fw / (word.length * 0.64));
    ctx.font = `bold ${Math.max(6, size)}px ${MONO}`;
    ctx.textAlign = "center";
    const flip = heat > 0.8 && tick % 2 === 0;
    ctx.fillStyle = alpha(flip ? ORANGE : CREAM, 0.5 + 0.5 * heat);
    ctx.fillText(word, w / 2, top + fh + p * 2.6);
    ctx.restore();
  },
};

export default cell;
