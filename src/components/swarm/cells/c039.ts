import { type Cell, MONO, alpha, hash } from "../kit";

// FAST MODE: everything at double speed, money on fire, the chat begging him to stop.
// Two families of straight lines beat against each other into moire. A sequencer
// re-spaces them on every beat and re-angles them on every bar. Embers climb when it gets hot.

const BLACK = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";

// Line spacings to step through, as shares of the short side.
const SPACINGS = [0.05, 0.07, 0.045, 0.09, 0.06, 0.11, 0.035];
// Chat bubbles, one per bar: the swarm's own terms, nothing longer.
const CHAT = [
  "SPEND LIMIT", "AUTO-RELOAD", "CREDITS", "TOKENS",
  "TURN IT OFF", "FAST MODE", "OUT THE WAZOO", "MEGA COOK",
  "SWARM IT HARD", "OVERCOOKED", "COMPANY CARD", "SLOP PROMPTS",
];

interface Ember {
  /** Its starting column, how fast it climbs, and where in the climb it starts. */
  x: number;
  speed: number;
  phase: number;
}

let embers: Ember[] = [];
let madeFor = "";

// A number wrapped into 0..m, for things that loop.
const wrap = (x: number, m: number) => ((x % m) + m) % m;

const cell: Cell = {
  title: "FAST MODE, money on fire",
  note: "Moire from two line families at double speed, re-arranged each beat, with the chat begging him to stop.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    // Made the first time, and again when the box changes.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      embers = Array.from({ length: 48 }, (_, i) => ({
        x: hash(i * 7 + f.seed) * w,
        speed: 0.4 + hash(i * 13 + f.seed) * 1.2,
        phase: hash(i * 3 + f.seed),
      }));
    }

    const beat = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    // Every other bar, family B goes rogue and ignores the sequencer.
    const rogue = bar % 2 === 1;

    // Sequencer: spacing picks itself on each beat, angle and centre on each bar.
    const spaceA = SPACINGS[Math.floor(hash(beat * 31 + f.seed) * SPACINGS.length)] * unit;
    const spaceB =
      SPACINGS[Math.floor(hash(beat * 17 + f.seed + 5) * SPACINGS.length)] *
      unit *
      (1 + 0.15 * f.heat);
    const angA = hash(bar * 11 + f.seed) * Math.PI;
    const angB = rogue
      ? angA + 0.2 + f.t * 0.9 // the rogue family drifts on its own clock
      : angA + Math.PI * (0.25 + 0.5 * hash(bar * 5 + f.seed));

    // Where each family is centred this bar; family B gets a kick nudge.
    const cxA = w / 2 + Math.sin(bar * 2.3 + f.seed) * 0.2 * w;
    const cyA = h / 2 + Math.cos(bar * 1.7 + f.seed) * 0.2 * h;
    const cxB = w / 2 - Math.sin(bar * 2.9) * 0.15 * w + f.kick * unit * 0.03;
    const cyB = h / 2 - Math.cos(bar * 0.6) * 0.15 * h;

    // Double speed: each family slides past its spacing twice per beat.
    const offA = wrap(f.beat * 2 * spaceA * 0.5, spaceA);
    const offB = wrap(f.beat * 2 * spaceB * (rogue ? 0.75 : 0.5), spaceB);

    // One family of parallel lines through a centre, at an angle, shifted by off.
    const family = (
      ang: number,
      space: number,
      off: number,
      cx: number,
      cy: number,
      color: string,
      a: number,
    ) => {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const L = Math.hypot(w, h);
      // Never more than about 280 lines a family, however big the box.
      const gap = Math.max(space, L / 140);
      const reach = Math.ceil(L / gap) + 1;
      ctx.beginPath();
      for (let i = -reach; i <= reach; i++) {
        const o = i * gap + off;
        const px = cx - dy * o;
        const py = cy + dx * o;
        ctx.moveTo(px - dx * L, py - dy * L);
        ctx.lineTo(px + dx * L, py + dy * L);
      }
      ctx.strokeStyle = alpha(color, a);
      ctx.lineWidth = unit * (0.004 + 0.004 * f.heat);
      ctx.stroke();
    };

    ctx.save();
    // Opaque black every frame: no trails, the moire does the moving.
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, w, h);

    // Quiet at heat 0 (faint lines), unhinged at 1 (bold, and family B turns hot pink).
    family(angA, spaceA, offA, cxA, cyA, WHITE, 0.35 + 0.5 * f.heat);
    if (f.heat > 0.15 || rogue) {
      family(angB, spaceB, offB, cxB, cyB, rogue || f.heat > 0.6 ? HOT : GREY, 0.3 + 0.5 * f.heat);
    }

    // Money on fire: embers climb from the bottom, more of them the hotter it gets.
    const count = Math.round(embers.length * f.heat);
    const size = Math.max(1, unit * 0.012);
    ctx.fillStyle = HOT;
    for (let i = 0; i < count; i++) {
      const e = embers[i];
      const climb = wrap(e.phase * h + f.t * e.speed * h * 0.35 * (1 + f.heat), h);
      const y = h - climb;
      const x = e.x + Math.sin(y * 0.02 + e.phase * 9) * unit * 0.03;
      ctx.fillRect(x, y, size, size);
    }

    // The chat, begging: a bubble pops up at the top of each bar while the heat is on.
    // Too small to read at thumbnail size, so it only appears on bigger boxes.
    const local = f.beat % 4;
    if (f.heat > 0.2 && local < 2 && unit >= 120) {
      const term = CHAT[(bar * 5 + f.seed) % CHAT.length];
      const fontPx = Math.round(unit * 0.06);
      ctx.font = `${fontPx}px ${MONO}`;
      ctx.textBaseline = "middle";
      const tw = ctx.measureText(term).width;
      const bx = w * (0.08 + 0.6 * hash(bar * 3 + f.seed));
      const by = h * (0.1 + 0.7 * hash(bar * 7 + f.seed));
      const pad = fontPx * 0.5;
      // Rogue bars get a hot bubble; the rest are white.
      ctx.fillStyle = rogue ? HOT : WHITE;
      ctx.fillRect(bx, by, tw + pad * 2, fontPx * 1.6);
      ctx.fillStyle = BLACK;
      ctx.fillText(term, bx + pad, by + fontPx * 0.8);
    }
    ctx.restore();
  },
};

export default cell;
