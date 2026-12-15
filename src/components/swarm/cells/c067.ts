import { type Cell, alpha, clamp, hash, rng, MONO } from "../kit";

// Onboarding the CODE WORDS: new hires get flashcards of the swarm's terms.
// The deck reshuffles on every beat like a sequencer, and nobody understands it.

const BG = "#0b0614";
const VIOLET = "#9b5cff";
const PINK = "#ff4fd8";
const WHITE = "#f2f2f2";

// The terms printed on the cards: the swarm's own words, in capitals.
const TERMS = [
  "SWARM", "SWARMS", "SWARM IT", "SWARM IT HARD", "MASS SWARMING",
  "MEGA SWARM", "SWARM HARDER", "AGENT SWARM", "SUB-AGENTS", "OUT THE WAZOO",
  "MEGA COOK", "MEGA COOKING", "COOKING", "OVERCOOKED", "LET HIM COOK",
  "FAST MODE", "CREDITS", "TOKENS", "SPEND LIMIT", "AUTO-RELOAD", "USAGE",
  "CONTEXT", "DEPARTMENTS", "MAIN", "ISLAND", "FUNCTIONALITY", "CARS",
  "GRAPHICS", "ON BREAK", "ON STRIKE", "SCOPE", "BOARD MEETING", "VIBING",
  "SWARMS OF AGENTS", "STILL COOKING", "SLOP PROMPTS", "CODE WORDS",
  "MAKE NO MISTAKES", "IS IT FIXED", "USE GIT", "MULTI-PC", "VIBE CODING",
  "VIBESLOP", "ROT RUN", "MORSE CODE", "ESCAPE", "GENERATIONAL PROMPTER",
  "CONDUCTOR", "AURA", "ABSOLUTE GARBANZO", "COMPANY CARD",
];

/** One flashcard in the deck. */
interface Card {
  /** The grid cell it starts in, and how many columns and rows it spans. */
  x0: number;
  y0: number;
  span: number;
  tall: number;
  /** The word printed on it. */
  term: string;
  /** Which of the two inks its colour split leans toward. */
  ink: string;
  /** 0..1: under 0.18 the card is ON BREAK, a tired outline. */
  mood: number;
}

const DECK = 14; // cards in a full deck
let deck: Card[] = [];
let cols = 8; // grid columns (more when the box is wide)
let grid = 5; // grid rows
let madeFor = "";

// Deal a fresh deck for one beat: new layout, new words, new colours.
function deal(w: number, h: number, beat: number, seed: number) {
  cols = w >= h ? 8 : 4;
  grid = w >= h ? 5 : 8;
  const next = rng(beat * 131 + seed * 7919 + 3);
  deck = [];
  for (let i = 0; i < DECK; i++) {
    const span = 1 + Math.floor(next() * 3);
    const tall = 1 + Math.floor(next() * 2);
    deck.push({
      x0: Math.floor(next() * (cols - span + 1)),
      y0: Math.floor(next() * (grid - tall + 1)),
      span,
      tall,
      term: TERMS[Math.floor(next() * TERMS.length)],
      ink: next() < 0.5 ? VIOLET : PINK,
      mood: next(),
    });
  }
}

const cell: Cell = {
  title: "Onboarding the CODE WORDS",
  note: "New hires get flashcards of the swarm's terms; the deck reshuffles on every beat.",
  draw(ctx, f) {
    const { w, h, heat, kick } = f;
    const unit = Math.min(w, h);
    // The deck moves on whole beats: re-deal only when the beat or box changes.
    const beat = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    const key = `${Math.round(w)}x${Math.round(h)}@${beat}`;
    if (key !== madeFor) {
      madeFor = key;
      deal(w, h, beat, f.seed);
    }

    ctx.save();
    // Paint over the whole box first: the background.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    const cw = w / cols;
    const ch = h / grid;
    const gap = Math.min(cw, ch) * 0.05;
    // Quiet at heat 0 (a handful of cards), crowded at heat 1.
    const shown = Math.round(DECK * (0.3 + 0.7 * heat));
    // The inks swap every bar, like a sequencer changing pattern.
    const swap = bar % 2 === 1;

    for (let i = 0; i < shown; i++) {
      const c = deck[i];
      const x = c.x0 * cw + gap;
      const y = c.y0 * ch + gap;
      const bw = c.span * cw - gap * 2;
      const bh = c.tall * ch - gap * 2;
      // Colour split: a violet and a pink copy pulled apart, wider when hot.
      const split = (1 + heat * unit * 0.02) * (0.5 + c.mood);
      const ink = swap ? c.ink : c.ink === VIOLET ? PINK : VIOLET;

      if (c.mood < 0.18) {
        // ON BREAK: an outline card with the words stamped on it.
        ctx.strokeStyle = alpha(ink, 0.9);
        ctx.lineWidth = Math.max(1, unit * 0.004);
        ctx.strokeRect(x, y, bw, bh);
        ctx.fillStyle = alpha(ink, 0.9);
        ctx.font = `700 ${Math.max(6, bh * 0.14)}px ${MONO}`;
        ctx.fillText("ON BREAK", x + bw * 0.06, y + bh * 0.2);
        continue;
      }

      // The two split copies, then the dark card face over them.
      ctx.fillStyle = alpha(VIOLET, 0.75);
      ctx.fillRect(x - split, y, bw, bh);
      ctx.fillStyle = alpha(PINK, 0.75);
      ctx.fillRect(x + split, y, bw, bh);
      ctx.fillStyle = alpha(BG, 0.94);
      ctx.fillRect(x, y, bw, bh);

      // The word, sized down until it fits the card.
      let size = Math.max(6, Math.min(bh * 0.36, unit * 0.07));
      ctx.font = `700 ${size}px ${MONO}`;
      const tw = ctx.measureText(c.term).width;
      if (tw > bw * 0.86) {
        size *= (bw * 0.86) / tw;
        ctx.font = `700 ${size}px ${MONO}`;
      }
      ctx.fillStyle = kick > 0.5 ? WHITE : alpha(WHITE, 0.92);
      ctx.fillText(c.term, x + bw * 0.07, y + bh * 0.5 + size * 0.35);

      // A bar underneath that grows on each kick drum.
      ctx.fillStyle = ink;
      ctx.fillRect(x, y + bh - gap * 2, bw * (0.2 + 0.8 * kick), Math.max(1, gap));
    }

    // Scanlines: every other strip dimmed, more so the hotter it gets.
    const lines = 40;
    ctx.fillStyle = alpha(BG, 0.2 + 0.4 * heat);
    for (let j = 0; j < lines; j++) {
      ctx.fillRect(0, (j + 0.5) * (h / lines), w, (h / lines) * 0.5);
    }

    // Tearing: bands of the picture slide sideways, copied from the canvas
    // itself. The tick changes about twelve times a second, not every frame.
    const tears = clamp(Math.round(heat * 3 + kick), 0, 4);
    const k = ctx.canvas.width / w; // device pixels per CSS pixel
    const tick = Math.floor(f.t * 12);
    for (let i = 0; i < tears; i++) {
      const y = hash(tick * 11 + i * 3 + f.seed) * h;
      const bh = h * (0.02 + 0.07 * hash(tick + i * 7));
      const dx = (hash(tick * 5 + i) - 0.5) * w * 0.2 * (0.3 + heat);
      ctx.drawImage(ctx.canvas, 0, y * k, ctx.canvas.width, bh * k, dx, y, w, bh);
      // A pink smear over the torn band.
      ctx.fillStyle = alpha(PINK, 0.12);
      ctx.fillRect(dx, y, w, bh);
    }

    // A white flash on the first beat of a bar, but only when it is hot.
    if (heat > 0.5 && f.beat % 4 < 0.1) {
      ctx.fillStyle = alpha(WHITE, 0.08);
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  },
};

export default cell;
