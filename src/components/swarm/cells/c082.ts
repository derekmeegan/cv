import { type Cell, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Two departments on strike, pixel by chunky pixel. Little worker-bots
// walk a picket line either side of an empty box that nobody will fill
// with SCOPE. It is day four: at low heat they slump, doze and blink
// slowly; as the heat climbs they wake up, march, hop and hoist signs.

const BG = "#120404";
const RED = "#ff4d00";
const AMBER = "#ffb300";
const CREAM = "#ffe9c9";
const WORDS = [
  "ON STRIKE", "SCOPE", "ON BREAK", "COOKING", "DEPARTMENTS", "LET HIM COOK",
  "SWARMS OF AGENTS", "BOARD MEETING", "MEGA COOK", "SUB-AGENTS", "SWARM IT",
];

// Make-up of one bot: its own rhythm, and how sleepy it is by nature.
interface Bot {
  side: number; // 0 left department, 1 right
  slot: number; // place in its line
  phase: number;
  lazy: number;
}

let bots: Bot[] = [];
let madeFor = "";

const cell: Cell = {
  title: "Day Four, No Scope",
  note: "Two departments on strike beside an empty box, withholding everything until somebody hands out SCOPE.",
  draw(ctx, f) {
    const { w, h, t, heat } = f;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      bots = [];
      for (let side = 0; side < 2; side++) {
        for (let slot = 0; slot < 7; slot++) {
          const n = side * 7 + slot + f.seed * 31;
          bots.push({ side, slot, phase: hash(n) * 6.28, lazy: hash(n + 99) });
        }
      }
    }

    // The chunky grid: every length comes from the box.
    const px = Math.max(2, Math.floor(Math.min(w, h) / 44));
    const gw = Math.floor(w / px);
    const gh = Math.floor(h / px);
    const ox = Math.floor((w - gw * px) / 2);
    const oy = Math.floor((h - gh * px) / 2);
    const bar = Math.floor(f.beat / 4);
    // The departments change colours every eight bars.
    const swap = Math.floor(bar / 2) % 2;
    const cols = swap ? [AMBER, RED] : [RED, AMBER];
    const step = Math.floor(f.beat * (0.5 + heat * 2.5)); // pose clock
    const awake = smooth(0.0, 0.5, heat);

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    // One pixel-rect in grid units.
    const r = (x: number, y: number, a: number, b: number, c: string, al = 1) => {
      ctx.fillStyle = al < 1 ? alpha(c, al) : c;
      ctx.fillRect(ox + Math.round(x) * px, oy + Math.round(y) * px, a * px, b * px);
    };

    // Heat flares: light bars behind the picket line on the kick.
    if (heat > 0.45) {
      const lanes = 2 + Math.floor(heat * 5);
      for (let i = 0; i < lanes; i++) {
        const x = Math.floor(hash(bar * 13 + i + f.seed) * gw);
        r(x, 0, 1 + (i % 3), gh, cols[i % 2], f.kick * (heat - 0.3) * 0.35);
      }
    }

    // Ground: a dotted line the bots stand on.
    const ground = Math.floor(gh * 0.78);
    for (let x = 0; x < gw; x += 2) r(x, ground + 1, 1, 1, CREAM, 0.25);

    // The empty slot in the middle: a dashed box where scope should be.
    const bw = Math.max(8, Math.floor(gw * 0.16));
    const bx = Math.floor(gw / 2 - bw / 2);
    const by = Math.floor(gh * 0.18);
    const blink = Math.floor(f.beat * 0.5) % 2 === 0 ? 0.9 : 0.35;
    const wobble = heat > 0.8 ? Math.round(f.wob * 1) : 0;
    for (let i = 0; i < bw; i += 2) {
      r(bx + i, by + wobble, 1, 1, CREAM, blink);
      r(bx + i, by + bw - 1, 1, 1, CREAM, blink);
      r(bx, by + i, 1, 1, CREAM, blink);
      r(bx + bw - 1, by + i, 1, 1, CREAM, blink);
    }
    // A single question-pixel inside, hopeful and then not.
    if (Math.floor(f.beat) % 4 === 3) r(bx + bw / 2, by + bw / 2, 1, 1, cols[0], 0.8);

    // The bots.
    const per = 2 + Math.round(heat * 5); // how many of 7 per side are out
    const left = 3;
    const span = Math.floor(gw / 2 - bw / 2 - 8);
    for (const b of bots) {
      if (b.slot >= per) continue;
      const col = cols[b.side];
      const sleepy = noise(t * 0.12 + b.slot * 3.1, b.side * 7.7) < 0.55 * (1 - awake) * (0.5 + b.lazy);
      const mirror = b.side ? -1 : 1;
      // Pace a few squares to and fro, on the pose clock.
      const walk = Math.round(Math.sin(step * 0.9 + b.phase) * (sleepy ? 0 : 1 + heat * 3));
      const baseX = b.side
        ? gw - left - 4 - Math.round((b.slot * span) / 7) - (b.slot % 2) * 3
        : left + 4 + Math.round((b.slot * span) / 7) + (b.slot % 2) * 3;
      const x = baseX + walk * mirror;
      const hop = !sleepy && heat > 0.6 && (step + b.slot) % 2 === 0 ? -Math.round(heat * 2 * (0.4 + f.kick)) : 0;
      const y = ground - (b.slot % 2) * 4 + 4 + hop;
      const droop = sleepy ? 2 : heat < 0.3 && step % 3 === b.slot % 3 ? 1 : 0;

      // Legs and body.
      r(x - 2, y - 2, 1, 2, col);
      r(x + 1, y - 2, 1, 2, col);
      r(x - 2, y - 5, 5, 3, col);
      r(x - 1, y - 4, 3, 1, BG, 0.6); // chest panel
      // Head, drooping when tired.
      r(x - 2, y - 8 + droop, 5, 3, col);
      // Eyes: shut on most beats at low heat, wide open when hot.
      const open = !sleepy && (heat > 0.5 || (step + b.slot) % 5 === 0);
      if (open) {
        r(x - 1, y - 7 + droop, 1, 1, BG);
        r(x + 1, y - 7 + droop, 1, 1, BG);
      } else {
        r(x - 1, y - 6 + droop, 1, 1, BG);
        r(x + 1, y - 6 + droop, 1, 1, BG);
      }
      // Antenna with a bulb that dims when worn out.
      r(x, y - 10 + droop, 1, 2, col);
      r(x, y - 11 + droop, 1, 1, CREAM, sleepy ? 0.2 : 0.4 + 0.6 * f.kick);

      // Sign on a pole: rests low when tired, thrust up when hot.
      const lift = sleepy ? 0 : Math.round(awake * (2 + 3 * f.kick * heat));
      const sx = x + 3 * mirror;
      r(sx, y - 12 - lift, 1, 8 + lift, CREAM, 0.7);
      const bxs = mirror > 0 ? sx : sx - 5;
      const tilt = sleepy ? 1 : 0;
      r(bxs, y - 15 - lift + tilt, 6, 4, CREAM);
      r(bxs + 1, y - 14 - lift + tilt, 4, 2, BG);
      // Sign marks: a blank sign, or a stripe when feeling bold.
      if (heat > 0.35 || b.lazy > 0.7) r(bxs + 1 + (step % 3), y - 14 - lift + tilt, 2, 1, col);
      if (heat > 0.7) r(bxs + 1, y - 13 - lift + tilt, 4, 1, col, f.kick);
      // Little z's rising off a sleeper.
      if (sleepy) {
        const zy = (t * 3 + b.phase * 2) % 6;
        r(x - 3 * mirror, y - 10 - zy, 1, 1, CREAM, 0.7 - zy / 9);
        r(x - 4 * mirror, y - 12 - zy, 1, 1, CREAM, 0.5 - zy / 12);
      }
    }

    // Day-four tally in the corner: four bars, the fifth never comes.
    for (let i = 0; i < 4; i++) r(2 + i * 2, gh - 8, 1, 5, CREAM, 0.7);
    if (heat > 0.5) r(1, gh - 6, 9, 1, RED, 0.8);

    // The banner: one of the swarm's terms, louder with heat.
    const word = WORDS[(bar * 5 + f.seed) % WORDS.length];
    const size = px * (3 + Math.floor(heat * 3));
    ctx.font = `bold ${size}px ${MONO}`;
    const ty = oy + px * (gh * 0.07 + (heat > 0.6 ? (f.beat % 1 < 0.5 ? 0 : 1) : 0));
    const ink = cols[Math.floor(f.beat / 2) % 2];
    if (heat > 0.4) {
      ctx.fillStyle = alpha(cols[1 - (Math.floor(f.beat / 2) % 2)], clamp(heat - 0.2) * 0.8);
      ctx.fillText(word, w / 2 + px * Math.round(heat * 2), ty + px);
    }
    ctx.fillStyle = alpha(ink, lerp(0.35, 1, heat));
    ctx.fillText(word, w / 2, ty);
    // A second term at the bottom once things are overcooked.
    if (heat > 0.75) {
      ctx.fillStyle = alpha(CREAM, (heat - 0.7) * 3 * (0.4 + 0.6 * f.kick));
      ctx.fillText(WORDS[(bar * 3 + 4) % WORDS.length], w / 2, oy + (gh - 3) * px);
    }
    ctx.restore();
  },
};

export default cell;
