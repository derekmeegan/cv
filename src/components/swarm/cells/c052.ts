import { type Cell, MONO, alpha, clamp, hash, noise, smooth } from "../kit";

// Five chat tabs named like departments, all scrolling at once, none of them
// reading the others. Day four: the tabs doze off, slump, and put up ON BREAK
// until the kick drum or the heat wakes them again.

const BG = "#120404";
const ORANGE = "#ff4d00";
const AMBER = "#ffb300";
const CREAM = "#ffe9c9";

// The tab names, and the words that fill the chat under them.
const TABS = ["MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS"];
const POOL = [
  "SWARM", "SWARM IT", "MEGA COOK", "COOKING", "OVERCOOKED", "LET HIM COOK",
  "FAST MODE", "CREDITS", "TOKENS", "SPEND LIMIT", "AUTO-RELOAD", "USAGE",
  "CONTEXT", "SCOPE", "SWARMS", "MEGA COOKING", "SLOP PROMPTS", "IS IT FIXED",
  "USE GIT", "MULTI-PC", "VIBESLOP", "ROT RUN", "AURA", "SUB-AGENTS",
  "OUT THE WAZOO", "MAKE NO MISTAKES", "SWARMS OF AGENTS", "ESCAPE",
];

const COLS = 5;
// How far each column has scrolled, in pixels.
let pos: number[] = [];
let madeFor = "";

const cell: Cell = {
  title: "Departments, Day Four",
  note: "Five chat tabs scroll past each other, slumping, napping and jolting awake on the kick.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, heat } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      pos = Array.from({ length: COLS }, (_, c) => hash(f.seed * 9 + c) * 1000);
    }

    const cw = w / COLS;
    const hh = Math.max(h * 0.14, 6);
    // Line height: never so small that a column needs more than ~22 rows.
    const lh = Math.max(unit * 0.075, h / 22);
    const rows = Math.ceil((h - hh) / lh) + 2;
    // Every 4 bars the tabs trade names and the chat reshuffles: never the same twice.
    const phase = Math.floor(beat / 16);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";

    for (let c = 0; c < COLS; c++) {
      // How awake this tab is: naps come and go on their own noise; heat and kick prop the eyes open.
      const nap = noise(c * 7.3 + f.seed, t * 0.09, 3);
      const awake = clamp(smooth(0.3, 0.62, nap) * (0.55 + 0.45 * heat) + kick * 0.25 + heat * 0.25);
      const asleep = awake < 0.22;
      const x0 = c * cw;
      const dir = c % 2 ? -1 : 1;
      const shove = kick * cw * 0.035 * dir * (0.4 + awake);

      // Each tab scrolls at its own pace; the kick shoves it a step.
      const speed = lh * (0.25 + 2.5 * heat) * (0.5 + hash(c + 40)) * awake;
      pos[c] += f.dt * (speed + kick * lh * 5 * awake);
      const first = Math.floor(pos[c] / lh);
      const frac = pos[c] - first * lh;

      // The body of the tab, clipped to its own column.
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, hh, cw, h - hh);
      ctx.clip();
      ctx.fillStyle = alpha(c % 2 ? AMBER : ORANGE, 0.05 + 0.05 * awake);
      ctx.fillRect(x0, hh, cw, h - hh);

      if (asleep) {
        // Nobody home: one slumped word, drifting down.
        const size = Math.min(cw * 0.9 / (8 * 0.6), unit * 0.14);
        ctx.font = `700 ${size}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillStyle = alpha(CREAM, 0.35 + 0.3 * kick);
        ctx.save();
        ctx.translate(x0 + cw / 2, hh + (h - hh) * (0.55 + 0.05 * Math.sin(t * 0.8 + c)));
        ctx.rotate(0.12 * Math.sin(t * 0.5 + c));
        ctx.fillText("ON BREAK", 0, 0);
        ctx.restore();
      } else {
        for (let r = 0; r < rows; r++) {
          const n = first + r;
          const y = hh + (r + 0.5) * lh - frac;
          const idx = Math.floor(hash(c * 131 + n * 7 + phase * 977) * POOL.length);
          const word = POOL[idx];
          const side = hash(n * 3 + c) < 0.5 ? 0 : 1;
          // Shrink to fit the column.
          const size = Math.min(lh * 0.78, (cw * 0.9) / (word.length * 0.6));
          const tw = word.length * 0.6 * size;
          const pad = size * 0.4;
          // Tired lines sag further the lower they sit.
          const sag = (1 - awake) * Math.sin(n * 1.7 + t) * lh * 0.25;
          const bx = side ? x0 + cw - tw - pad * 2 - cw * 0.04 : x0 + cw * 0.04;
          const fade = smooth(hh, hh + lh * 2, y) * (0.45 + 0.55 * awake);
          // On the kick, some lines flare into solid blocks.
          const flare = hash(n * 11 + c + Math.floor(beat * 2)) < kick * 0.45 + heat * 0.12;
          ctx.font = `700 ${size}px ${MONO}`;
          ctx.textAlign = "left";
          if (flare) {
            ctx.fillStyle = alpha(hash(n + c) < 0.4 ? AMBER : ORANGE, fade);
            ctx.fillRect(bx + shove, y - lh * 0.45 + sag, tw + pad * 2, lh * 0.9);
            ctx.fillStyle = alpha(BG, fade);
          } else {
            const pick = hash(n * 5 + c);
            ctx.fillStyle = alpha(pick < 0.2 ? AMBER : pick < 0.3 ? ORANGE : CREAM, fade * 0.9);
          }
          ctx.fillText(word, bx + pad + shove, y + sag);
        }
        // A blinking cursor: someone is typing, allegedly.
        if (Math.floor(beat * 2) % 2 === 0) {
          ctx.fillStyle = alpha(CREAM, awake);
          ctx.fillRect(x0 + cw * 0.06, h - lh * 0.9, cw * 0.1, lh * 0.5);
        }
      }
      ctx.restore();

      // The tab header: solid when awake, hollow and drooping when not.
      const name = TABS[(c + phase) % COLS];
      const hsize = Math.min((cw * 0.92) / (name.length * 0.6), hh * 0.7) * (1 + 0.18 * kick);
      const droop = (1 - awake) * hh * 0.18;
      ctx.fillStyle = alpha(ORANGE, 0.25 + 0.7 * awake);
      ctx.fillRect(x0 + 1, 0, cw - 2, hh);
      ctx.font = `800 ${hsize}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = awake > 0.5 ? BG : CREAM;
      ctx.fillText(name, x0 + cw / 2 + shove, hh / 2 + droop);
    }
    ctx.restore();
  },
};

export default cell;
