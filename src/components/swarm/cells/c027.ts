import { type Cell, MONO, alpha, lerp, rng, smooth } from "../kit";

// Chat tabs named for company departments, all running at once and none of them
// talking to the others. Each beat some tabs jump sideways; each bar the whole
// department list is shuffled into new rows. On day four the tabs drift, the
// tearing gets tired every fourth bar, and nobody updates anybody.

const BG = "#0b0614";
const VIOLET = "#9b5cff";
const PINK = "#ff4fd8";
const WHITE = "#f2f2f2";

// Terms from the swarm's own vocabulary, used as the labels of the tabs.
const DEPARTMENTS = [
  "MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS", "DEPARTMENTS",
  "SCOPE", "COOKING", "ON BREAK", "ON STRIKE", "COMPANY CARD", "CONTEXT",
  "USAGE", "BOARD MEETING", "SPEND LIMIT", "AURA", "MEGA COOK", "SUB-AGENTS",
];

// The big stamp across the middle when the heat is up, one per bar.
const STAMPS = [
  "SWARM IT HARD", "MASS SWARMING", "LET HIM COOK", "OUT THE WAZOO",
  "OVERCOOKED", "ROT RUN", "SWARM HARDER",
];

interface Tab {
  name: string;
  /** Which ink it is printed in: 0 violet, 1 pink, 2 hollow white. */
  tone: number;
  /** How many slots it has been pushed sideways, -2..2. */
  shift: number;
  /** A per-tab offset so the blinking does not run in step. */
  blink: number;
}

let tabs: Tab[] = [];
// Which tab sits in which row, reshuffled every bar.
let order: number[] = [];
let lastStep = -1;
let lastBar = -1;

const cell: Cell = {
  title: "Departments, Unsynced",
  note: "Chat tabs named for company departments, all running at once, none talking to the others.",
  draw(ctx, f) {
    const { w, h } = f;

    // Made the first time only: the tabs are the same at every size.
    if (tabs.length === 0) {
      const r = rng(f.seed + 27);
      tabs = DEPARTMENTS.map((name) => ({
        name,
        tone: Math.floor(r() * 3),
        shift: 0,
        blink: r(),
      }));
      order = tabs.map((_, i) => i);
    }

    const step = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    // Late in every fourth bar the glitch runs out of steam.
    const tired = bar % 4 === 3 ? 0.5 : 1;

    // Each bar: reshuffle the departments into new rows (Fisher-Yates).
    if (bar !== lastBar) {
      lastBar = bar;
      const r = rng(bar * 31 + 27);
      order = tabs.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }

    // Each beat: some tabs jump sideways, more the hotter it gets.
    if (step !== lastStep) {
      lastStep = step;
      const r = rng(step * 97 + 27);
      for (const t of tabs) {
        if (r() < 0.15 + 0.55 * f.heat) t.shift = Math.round(r() * 4 - 2);
        else if (r() < 0.3) t.shift = 0;
      }
    }

    ctx.save();
    // Opaque background every frame: no trails, the tearing is the only memory.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // Quiet at 0 heat: a handful of tabs. Unhinged at 1: all of them.
    const n = Math.round(lerp(5, tabs.length, smooth(0.05, 0.9, f.heat)));
    const pad = h * 0.04;
    const rowH = (h - pad * 2) / n;
    const kickPush = f.kick * w * 0.03;

    // The tabs themselves: slabs in three inks, each shoved by its own shift.
    for (let k = 0; k < n; k++) {
      const t = tabs[order[k]];
      const y = pad + k * rowH;
      const tabH = rowH * 0.78;
      const indent = (k % 3) * w * 0.04 * (0.4 + f.heat);
      const x =
        w * 0.06 +
        indent +
        t.shift * w * 0.035 * f.heat +
        (k % 2 ? kickPush : -kickPush);
      const tabW = w * (0.52 + 0.1 * t.tone) - indent;
      const ink = t.tone === 0 ? VIOLET : t.tone === 1 ? PINK : WHITE;

      // Tab body: a solid slab, or a hollow frame for the white ones.
      if (t.tone === 2) {
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = Math.max(1, rowH * 0.06);
        ctx.strokeRect(x, y, tabW, tabH);
      } else {
        ctx.fillStyle = alpha(ink, 0.9);
        ctx.fillRect(x, y, tabW, tabH);
      }

      // The little notch on top-left, like a chat tab.
      ctx.fillStyle = alpha(WHITE, 0.85);
      ctx.fillRect(x, y - tabH * 0.2, tabW * 0.14, tabH * 0.2);

      // The label: the department, shrunk until it fits the slab.
      let px = Math.max(5, rowH * 0.42);
      ctx.font = `700 ${px}px ${MONO}`;
      const got = ctx.measureText(t.name).width;
      const room = tabW * 0.8;
      if (got > room) px *= room / got;
      ctx.font = `700 ${Math.max(4, px)}px ${MONO}`;
      ctx.fillStyle = t.tone === 2 ? WHITE : BG;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(t.name, x + tabW * 0.06, y + tabH / 2);

      // The busy square at the right end: it blinks on its own, and flashes on the kick.
      const lit = Math.floor(f.t * 6 + t.blink * 10) % 2 === 0 || f.kick > 0.5;
      ctx.fillStyle = lit ? alpha(PINK, 1) : alpha(WHITE, 0.2);
      ctx.fillRect(x + tabW - tabH * 0.5, y + tabH * 0.375, tabH * 0.25, tabH * 0.25);
    }

    // Colour split: a pink bar and a violet bar pulled apart on the kick.
    if (f.kick > 0.4 && f.heat > 0.15) {
      const r = rng(step * 11 + 5);
      for (let i = 0; i < 3; i++) {
        const y = r() * h;
        const bh = Math.max(2, h * (0.01 + r() * 0.03));
        const sp = w * 0.02 * f.kick * (0.5 + f.heat);
        ctx.fillStyle = alpha(PINK, 0.55);
        ctx.fillRect(sp, y, w, bh);
        ctx.fillStyle = alpha(VIOLET, 0.55);
        ctx.fillRect(-sp, y, w, bh);
      }
    }

    // Tearing: slices of the picture shoved sideways, copied from the canvas itself.
    // The source is in bitmap pixels; the destination is in the show's own CSS units.
    const tears = Math.round((f.heat < 0.2 ? 0 : f.heat < 0.6 ? 2 : 4) * tired);
    const k = ctx.canvas.width / w;
    for (let i = 0; i < tears; i++) {
      const r = rng(step * 13 + i * 7 + 3);
      const sy = r() * h;
      const sh = h * (0.015 + r() * 0.06);
      const dx = (r() - 0.5) * w * 0.14 * f.heat;
      ctx.drawImage(ctx.canvas, 0, sy * k, ctx.canvas.width, sh * k, dx, sy, w, sh);
    }

    // Scanlines: a dark stripe every few pixels, all in one path.
    const gap = Math.max(3, h / 110);
    ctx.fillStyle = alpha(BG, 0.35);
    ctx.beginPath();
    for (let y = 0; y < h; y += gap) ctx.rect(0, y, w, gap * 0.45);
    ctx.fill();

    // The big stamp, at high heat: one swarm term per bar, rotated and fitted to the box.
    if (f.heat > 0.7) {
      const word = STAMPS[bar % STAMPS.length];
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(-0.12 + 0.05 * Math.sin(f.t * 2));
      let px = Math.max(8, h * 0.1);
      ctx.font = `800 ${px}px ${MONO}`;
      const tw = ctx.measureText(word).width;
      if (tw > w * 0.9) px *= (w * 0.9) / tw;
      ctx.font = `800 ${px}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(1, px * 0.06);
      ctx.strokeStyle = PINK;
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = alpha(WHITE, 0.85);
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  },
};

export default cell;
