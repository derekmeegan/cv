import { type Cell, MONO, alpha, clamp, hash, smooth } from "../kit";

// Five department tabs, stacked. Each has its own little worker-bots on a
// chunky grid, typing into their own scrolling output. Nobody talks to
// anybody. Day four: at low heat they are asleep at their desks; at the
// drop there are swarms of them with extra arms and the output overflows.

const BG = "#120404";
const RED = "#ff4d00";
const AMB = "#ffb300";
const CRM = "#ffe9c9";

const DEPTS = ["MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS"];
const CALM = ["ON BREAK", "SWARMS", "ON BREAK", "CONTEXT", "USAGE", "AURA"];
const BUSY = ["COOKING", "MEGA COOK", "LET HIM COOK", "FAST MODE", "SWARM IT", "ON STRIKE", "TOKENS", "OVERCOOKED"];

// Rectangles are batched by colour and alpha, then filled once each.
const batch = new Map<string, number[]>();
const add = (x: number, y: number, w: number, h: number, col: string, a = 1) => {
  const key = col + "|" + a;
  let list = batch.get(key);
  if (!list) batch.set(key, (list = []));
  list.push(x, y, w, h);
};
const flush = (ctx: CanvasRenderingContext2D) => {
  for (const [key, list] of batch) {
    const [col, a] = key.split("|");
    ctx.fillStyle = alpha(col, +a);
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 4) ctx.rect(list[i], list[i + 1], list[i + 2], list[i + 3]);
    ctx.fill();
  }
  batch.clear();
};

// One worker-bot: antenna, square head, boxy body, a desk to type on.
// mode 0 asleep, 1 working, 2 on strike (arm up). Grid units of p.
function bot(x: number, y: number, p: number, t: number, ph: number, mode: number, heat: number, a: number) {
  const u = (c: number, r: number, w: number, h: number, col: string, al = a) =>
    add(x + c * p, y + r * p, w * p, h * p, col, al);
  const rate = 2 + heat * 9;
  const tick = Math.floor(t * rate + ph * 7);
  const hot = heat > 0.75;
  if (mode === 0) {
    u(5, 1, 1, 1, AMB); // antenna drooped
    u(1, 2, 5, 2, RED); // head, sunk
    u(2, 3, 1, 0.5, BG, 1); // shut eyes
    u(4, 3, 1, 0.5, BG, 1);
    u(0, 5, 1, 1, RED); // limp arms
    u(6, 5, 1, 1, RED);
    // a Z drifting up
    const k = (t * 0.6 + ph) % 1;
    const zx = 6 + k * 2, zy = -k * 5;
    u(zx, zy, 2, 0.7, CRM, a * (1 - k));
    u(zx + 0.7, zy + 0.7, 0.7, 0.7, CRM, a * (1 - k));
    u(zx, zy + 1.4, 2, 0.7, CRM, a * (1 - k));
  } else {
    const lit = (Math.floor(t * 3 + ph * 5) & 1) === 0;
    u(3, 0, 1, 1, lit ? CRM : AMB); // antenna tip
    u(1, 1, 5, 3, RED); // head
    const open = (t * 0.35 + ph) % 1 < 0.15; // mostly half-lidded
    const eh = hot ? 2 : open ? 1 : 0.5;
    u(2, 2, 1, eh, BG, 1);
    u(4, 2, 1, eh, BG, 1);
    u(1, 4, 5, 2, AMB); // body
    u(3, 4, 1, 1, tick % 3 ? RED : CRM); // chest light
    if (mode === 1) {
      u(0, 4 + (tick & 1), 1, 1, RED);
      u(6, 4 + ((tick + 1) & 1), 1, 1, RED);
      if (hot) {
        u(-1, 4 + ((tick + 1) & 1), 1, 1, AMB); // extra arms
        u(7, 4 + (tick & 1), 1, 1, AMB);
      }
    } else {
      u(0, 2, 1, 3, RED); // strike: arm up, sign
      u(-1, 0, 3, 2, CRM);
      u(6, 4, 1, 1, RED);
    }
  }
  u(-1, 6, 9, 1, CRM, a * 0.4); // desk
  if (mode) u(((tick * 3) % 7), 6, 1, 1, CRM, a); // a key being hit
}

// Output lines: runs of blocks, made once.
let lines: { w: number; g: number; v: number; c: number }[][][] = [];
let made = "";

const cell: Cell = {
  title: "Day Four, Five Tabs",
  note: "Departments working at once, nobody talking, bots asleep until the drop.",
  draw(ctx, f) {
    const { w, h, t, heat } = f;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== made) {
      made = key;
      lines = DEPTS.map((_, i) =>
        Array.from({ length: 4 }, (_, l) =>
          Array.from({ length: 14 }, (_, s) => ({
            w: 1 + Math.floor(hash(i * 977 + l * 131 + s * 17) * 7),
            g: 1 + Math.floor(hash(i * 313 + l * 71 + s * 29) * 3),
            v: hash(i * 53 + l * 19 + s * 5 + 3),
            c: hash(i * 7 + l * 3 + s * 11 + 9),
          })),
        ),
      );
    }
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    const bar = Math.floor(f.beat / 4);
    const bandH = h / 5;
    const p = Math.max(1, Math.floor(bandH / 11));
    const pad = 2 * p;
    const fs = p * 2.3;
    ctx.font = `700 ${fs}px ${MONO}`;
    ctx.textBaseline = "middle";
    const words: (string | number)[][] = [];
    const shake = heat > 0.6 ? Math.round(f.kick * heat * 2) * p : 0;

    for (let i = 0; i < 5; i++) {
      const y0 = i * bandH;
      const oy = y0 + Math.floor((bandH - 11 * p) / 2);
      const off = shake ? (hash(bar * 5 + i) < 0.5 ? -shake : shake) : 0;
      // The band floor, brighter on the kick.
      add(0, y0 + 1, w, bandH - 2, RED, (i & 1 ? 0.07 : 0.03) + 0.2 * f.kick * heat * heat);
      if (heat > 0.5 && f.kick > 0.5) add(0, y0 + 1, w, p, AMB, 0.4 * heat);

      // This bar's mood: sleepy or busy, and which side the bots sit on.
      const busy = hash(bar * 31 + i * 7 + f.seed) < heat * 0.95 + 0.02;
      const word = busy
        ? BUSY[Math.floor(hash(bar * 17 + i * 5) * BUSY.length)]
        : CALM[Math.floor(hash(bar * 13 + i * 3) * CALM.length)];
      const strike = word === "ON STRIKE" || word === "SWARMS" && heat > 0.5;
      const right = hash(bar * 3 + i * 11) < 0.5;
      const maxBots = Math.max(1, Math.floor((w * 0.55) / (10 * p)));
      const nb = clamp(Math.round(1 + heat * heat * (maxBots - 1) * (0.6 + 0.4 * hash(i + bar))), 1, maxBots);
      const botW = nb * 10 * p;
      const bx0 = right ? w - pad - botW : pad;
      const dim = 0.35 + 0.65 * Math.pow(heat, 0.6);

      for (let k = 0; k < nb; k++) {
        // Tired: some are asleep whatever is going on.
        const sleepy = hash(k * 7 + i * 13 + bar * 29) > heat * 1.15 || (!busy && k === 0);
        const mode = sleepy ? 0 : strike ? 2 : 1;
        const jit = heat > 0.8 ? Math.round((hash(Math.floor(t * 12) + k + i) - 0.5) * 2) * p : 0;
        bot(bx0 + k * 10 * p + p + off + jit, oy + 3 * p + (mode === 0 ? p : 0), p, t, hash(k + i * 9), mode, heat, dim);
      }

      // The output: slow ticking lines at 0, a flood at 1.
      const ox0 = right ? pad : bx0 + botW + p;
      const ox1 = right ? bx0 - p : w - pad;
      const nl = 1 + Math.floor(heat * 3.99);
      for (let l = 0; l < nl; l++) {
        const segs = lines[i][l];
        let L = 0;
        for (const s of segs) L += (s.w + s.g) * p;
        const speed = (0.8 + hash(i * 5 + l) * 2) * (0.6 + heat * 14) * p * (right ? -1 : 1);
        const scroll = Math.floor(((t * speed) % L + L) / p) * p;
        const row = oy + (3 + l * 2) * p;
        for (let rep = -1; rep < 3; rep++) {
          let x = ox0 - scroll + rep * L;
          for (const s of segs) {
            const sw = s.w * p;
            if (x > ox1) break;
            if (x + sw > ox0 && s.v < 0.12 + 0.88 * heat) {
              const a0 = Math.max(x, ox0), a1 = Math.min(x + sw, ox1);
              if (a1 > a0) {
                const col = s.c > 0.85 ? CRM : s.c > 0.5 ? AMB : RED;
                add(a0 + off, row, a1 - a0, p, col, 0.45 + 0.55 * heat);
              }
            }
            x += (s.w + s.g) * p;
          }
        }
        if (heat > 0.85) add(ox0, row - p, ox1 - ox0, p, RED, 0.25); // overflow
      }
      // The cursor, blinking at nobody.
      if (Math.floor(t * 1.6 + i) % 2 === 0) add(ox0 + off, oy + (3 + nl * 2) * p, p, p * 1.5, CRM, 0.8);

      // The context bar fills, then starts again.
      const fill = (t * 0.03 * (1 + heat * 8) + hash(i * 9)) % 1;
      add(pad, oy + 10 * p, (w - 2 * pad) * fill, p * 0.8, AMB, 0.35 + 0.4 * heat);

      // The tab.
      const label = DEPTS[i];
      const tw = label.length * fs * 0.62 + 2 * p;
      add(pad, oy, tw, 3 * p, RED, 1);
      add(pad + tw, oy + 2.4 * p, w - 2 * pad - tw, 0.6 * p, RED, 0.35);
      if (fs >= 5) {
        words.push([label, pad + p, oy + 1.5 * p, BG, 0, 1], [word, w - pad, oy + 1.2 * p, busy ? CRM : AMB, 1, busy ? 1 : 0.6]);
      }
    }
    flush(ctx);
    // Tab labels and status words go on top of the blocks.
    for (const [s, x, y, col, right, a] of words) {
      ctx.textAlign = right ? "right" : "left";
      ctx.fillStyle = alpha(col as string, a as number);
      ctx.fillText(s as string, x as number, y as number);
    }

    // A word that gets bigger the harder it goes.
    if (heat > 0.55 && fs >= 5) {
      const big = heat > 0.85 ? "OVERCOOKED" : "MEGA COOK";
      ctx.font = `800 ${Math.min(bandH * 0.9, (w * 1.6) / big.length)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = alpha(CRM, 0.1 + 0.3 * smooth(0.55, 1, heat) * (0.4 + 0.6 * f.kick));
      ctx.fillText(big, w / 2 + (f.wob - 0.5) * p * 2, ((bar % 5) + 0.5) * bandH);
    }
    ctx.restore();
  },
};

export default cell;
