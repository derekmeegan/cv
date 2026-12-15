import { type Cell, alpha, clamp, hash, smooth } from "../kit";

// Day four of onboarding. A board up top shows a CODE WORD that is slowly
// turning to static; below it a class of little worker-bots sits at a grid
// of desks. At 0 one bot is left and it is asleep. As the heat rises more
// bots wake up, wave, jitter and put up "?" bubbles, and the board goes
// wrong in more of its letters.

const BG = "#120404";
const ORANGE = "#ff4d00";
const AMBER = "#ffb300";
const CREAM = "#ffe9c9";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const WORDS = [
  "CODE WORDS", "MAKE NO MISTAKES", "IS IT FIXED", "SWARM IT HARD",
  "MEGA COOK", "ON BREAK", "MEGA COOKING", "SWARMS OF AGENTS",
  "SLOP PROMPTS", "USE GIT", "AUTO-RELOAD", "LET HIM COOK",
  "MORSE CODE", "SCOPE", "BOARD MEETING", "COOKING", "OVERCOOKED",
];
const STATIC = "#%&?/<>01*+";

// Rectangles collected per colour (x, y, w, h in grid units), then painted
// as one path per colour so a whole class costs four fills.
// 0 = dark (eyes, mouths), 1 = orange, 2 = amber, 3 = cream.
const bins: number[][] = [[], [], [], []];
const add = (c: number, x: number, y: number, w: number, h: number) => {
  bins[c].push(x, y, w, h);
};

// A tiny 3x5 question mark, in grid units.
const question = (x: number, y: number, c: number) => {
  add(c, x, y, 3, 1);
  add(c, x + 2, y + 1, 1, 1);
  add(c, x + 1, y + 2, 1, 1);
  add(c, x + 1, y + 4, 1, 1);
};

const cell: Cell = {
  title: "Day four: the code words",
  note: "Worker-bots at their desks, lost in an onboarding of code words; only the board still pretends to follow.",
  draw(ctx, f) {
    const { w, h, t, heat } = f;
    const unit = Math.min(w, h);
    const px = Math.max(1, unit / 60);
    const gw = Math.floor(w / px);
    const gh = Math.floor(h / px);
    const ox = (w - gw * px) / 2;
    const oy = (h - gh * px) / 2;
    for (const b of bins) b.length = 0;

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // The class: 9 units wide and 12 tall per desk, below the board.
    const top = 11;
    const cols = Math.max(1, Math.floor((gw - 2) / 9));
    const rows = Math.max(1, Math.floor((gh - top) / 12));
    const left = Math.floor((gw - cols * 9) / 2);
    const jitterStep = Math.floor(t * 14);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = r * cols + c;
        const rank = hash(id * 31 + f.seed);
        // Bots wake in a fixed random order; one is always left.
        const awakeAt = id === 0 ? 0 : 0.08 + rank * 0.85;
        if (heat < awakeAt && id !== 0) {
          // Not yet here: just an empty desk edge, faint at the bottom.
          add(1, left + c * 9 + 1, top + r * 12 + 10, 7, 1);
          continue;
        }
        // How sleepy: slow wave per bot, much less sleepy when hot.
        const sleepy =
          (0.5 + 0.5 * Math.sin(t * 0.35 + id * 1.9)) * (1 - heat * 0.85);
        const droop = sleepy > 0.66 ? 2 : sleepy > 0.33 ? 1 : 0;
        const wide = heat > 0.55 && droop === 0;
        const snap = f.kick > 0.6 && heat > 0.3 ? 1 : 0; // wakes on the kick
        const shake = heat > 0.5 ? Math.round((hash(jitterStep + id * 7) - 0.5) * 2 * (heat - 0.4) * 2) : 0;
        const bob = snap && droop < 2 ? -1 : 0;
        const x = left + c * 9 + 1 + shake;
        const y = top + r * 12 + 1 + bob;
        const hy = y + 2 + droop;
        const body = (id + (heat > 0.85 && hash(jitterStep + id) > 0.7 ? 1 : 0)) % 2 ? ORANGE : AMBER;
        const bc = body === ORANGE ? 1 : 2;

        // Antenna, bending over when the bot nods off.
        add(2, x + 3 + (droop === 2 ? 1 : 0), y + droop, 1, 2);
        add(wide ? 3 : 1, x + 3 + (droop === 2 ? 2 : 0), y + droop - (droop === 2 ? 0 : 1), 1, 1);
        // Head, then eyes: shut, half open, or wide.
        add(bc === 1 ? 2 : 3, x + 1, hy, 5, 4);
        if (droop === 2) add(0, x + 2, hy + 2, 3, 1);
        else if (droop === 1) {
          add(0, x + 2, hy + 1, 1, 1);
          add(0, x + 4, hy + 1, 1, 1);
          add(0, x + 3, hy + 3, 1, 1);
        } else {
          add(0, x + 2, hy + 1, 1, wide ? 2 : 1);
          add(0, x + 4, hy + 1, 1, wide ? 2 : 1);
          if (wide) add(0, x + 2, hy + 3, 3, 1);
        }
        // Body, legs, and arms: down when tired, waving when hot.
        add(bc, x + 1, hy + 4, 5, 3);
        add(0, x + 3, hy + 5, 1, 1);
        add(bc, x + 1, hy + 7, 1, 1);
        add(bc, x + 5, hy + 7, 1, 1);
        const wave = heat > 0.45 && Math.sin(t * (6 + heat * 14) + id) > 0;
        add(3, x, hy + 4 + (wave ? -2 : 0), 1, 3);
        add(3, x + 6, hy + 4 + (wave && id % 2 ? -2 : 0), 1, 3);
        // The desk.
        add(1, x - 1, y + 10, 9, 1);

        if (droop === 2) {
          // Z, drifting up and away.
          const zy = ((t * 1.2 + id * 0.37) % 1) * 4;
          const zx = x + 6 + Math.floor(zy / 2);
          const zyy = Math.floor(y - zy);
          add(3, zx, zyy, 3, 1);
          add(3, zx + 1, zyy + 1, 1, 1);
          add(3, zx, zyy + 2, 3, 1);
        } else if (heat > 0.3 && hash(id * 5 + Math.floor(f.beat / 2)) < heat * 0.55) {
          question(x + 5, y - 5, 3); // lost
        }
      }
    }

    // The board: a frame, and the word of the hour.
    add(2, 1, 1, gw - 2, 1);
    add(2, 1, 9, gw - 2, 1);
    add(2, 1, 1, 1, 9);
    add(2, gw - 2, 1, 1, 9);
    // Chalk tray ticks under the board, one more each beat.
    for (let i = 0; i < (Math.floor(f.beat) % 8) + 1; i++) add(1, 3 + i * 2, 10, 1, 1);

    // Static sparks at the top of the heat.
    const sparks = Math.floor(smooth(0.6, 1, heat) * 30);
    for (let i = 0; i < sparks; i++) {
      const k = jitterStep * 40 + i;
      add(hash(k) > 0.5 ? 1 : 3, Math.floor(hash(k * 3) * gw), Math.floor(hash(k * 7) * gh), 1, 1);
    }

    // Paint each colour in one go.
    const inks = [BG, ORANGE, AMBER, CREAM];
    for (let c = 0; c < 4; c++) {
      const b = bins[c];
      if (!b.length) continue;
      ctx.fillStyle = inks[c];
      ctx.beginPath();
      for (let i = 0; i < b.length; i += 4) {
        const bx = Math.max(0, b[i]);
        ctx.rect(ox + bx * px, oy + b[i + 1] * px, b[i + 2] * px, Math.max(0, b[i + 3]) * px);
      }
      ctx.fill();
    }

    // The word, a letter more wrong the hotter it gets.
    const bar = Math.floor(f.beat / 4);
    const word = WORDS[Math.floor(hash(bar * 13 + f.seed) * WORDS.length)];
    const tick = Math.floor(t * (3 + heat * 9));
    let shown = "";
    for (let i = 0; i < word.length; i++) {
      const bad = word[i] !== " " && hash(tick * 17 + i * 5 + bar) < heat * 0.7;
      shown += bad ? STATIC[Math.floor(hash(tick + i * 11) * STATIC.length)] : word[i];
    }
    const size = Math.min(px * 6, ((gw - 6) * px) / (word.length * 0.62));
    ctx.font = `bold ${size}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = alpha(CREAM, clamp(0.3 + heat * 0.7 + f.kick * 0.2));
    ctx.fillText(shown, w / 2, oy + 5.5 * px + (f.kick > 0.5 ? px * 0.5 : 0));
    ctx.restore();
  },
};

export default cell;
