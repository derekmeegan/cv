import { type Cell, MONO, TAU, alpha, lerp, rng } from "../kit";

// The staff are ON BREAK. They were told to test the game; they are playing it.
// Two families of rings sit on two centres and beat against each other,
// crossed by a family of lines that turns one step at a time.

const BLACK = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const PINK = "#ff0055";

// Terms from the swarm, shown one per bar.
const WORDS = [
  "ON BREAK",
  "SWARM IT HARD",
  "MEGA COOK",
  "COOKING",
  "SWARMS",
  "LET HIM COOK",
  "MEGA COOKING",
  "MASS SWARMING",
];

const cell: Cell = {
  title: "Testing, Mostly Playing",
  note: "Two ring families beat against each other while the staff are on break.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);

    // A bar is four beats; a step is an eighth of a bar, like a sequencer.
    const bar = Math.floor(f.beat / 4);
    const step = Math.floor(f.beat * 2) % 8;

    // Each bar, both centres jump to new places, chosen from the seed and the bar.
    const pick = rng(f.seed * 7919 + bar * 104729);
    const ax = w * (0.22 + 0.56 * pick());
    const ay = h * (0.22 + 0.56 * pick());
    const bx = w * (0.22 + 0.56 * pick());
    const by = h * (0.22 + 0.56 * pick());

    // Spacing tightens as the heat rises, so the moire gets busier.
    const gap = unit * lerp(0.075, 0.034, f.heat);
    const rings = Math.round(lerp(8, 24, f.heat));
    // On every other step one family goes rogue and wobbles out of time.
    const rogue = step % 2 === 1 ? 1 : 0;

    ctx.save();

    // Opaque black every frame: nothing is cleared for us.
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = Math.max(1, unit * 0.003);

    // Family A: grey rings round centre A. The kick pushes them out a little.
    ctx.strokeStyle = alpha(GREY, 0.75);
    for (let i = 1; i <= rings; i++) {
      // Each ring's own wobble, from the bass; rogue rings swing wider.
      const swing = rogue * Math.sin(f.t * 2 + i * 0.6) * gap * 0.7;
      const r = i * gap + f.kick * gap * 0.5 + swing;
      ctx.beginPath();
      ctx.arc(ax, ay, Math.max(0, r), 0, TAU);
      ctx.stroke();
    }

    // Family B: white rings round centre B, on a slightly different spacing.
    // The two spacings beat, and that beat is the moire.
    ctx.strokeStyle = alpha(WHITE, 0.55);
    const gapB = gap * 1.07;
    for (let i = 1; i <= rings; i++) {
      const swing = (1 - rogue) * Math.cos(f.wob * 3 + i * 0.4) * gap * 0.5;
      const r = i * gapB + swing;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(0, r), 0, TAU);
      ctx.stroke();
    }

    // Family C: a set of parallel lines through the middle, turning one
    // eighth of a turn per step. The sequencer steps it; the bass nudges it.
    const turn = (step * TAU) / 16 + f.wob * 0.08;
    const nx = -Math.sin(turn);
    const ny = Math.cos(turn);
    const dx = Math.cos(turn);
    const dy = Math.sin(turn);
    const reach = Math.hypot(w, h);
    const lines = Math.round(lerp(6, 14, f.heat));
    ctx.strokeStyle = rogue ? alpha(PINK, 0.6) : alpha(GREY, 0.35);
    for (let i = -lines; i <= lines; i++) {
      const p = i * gap * 0.8;
      const cx = w / 2 + nx * p;
      const cy = h / 2 + ny * p;
      ctx.beginPath();
      ctx.moveTo(cx - dx * reach, cy - dy * reach);
      ctx.lineTo(cx + dx * reach, cy + dy * reach);
      ctx.stroke();
    }

    // The two centres: small pink dots that swell on the kick.
    ctx.fillStyle = PINK;
    const dotA = unit * (0.012 + 0.022 * f.kick);
    ctx.beginPath();
    ctx.arc(ax, ay, dotA, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by, unit * 0.01, 0, TAU);
    ctx.fill();

    // One term per bar, in a black box so it reads over the moire.
    const word = WORDS[bar % WORDS.length];
    const size = Math.max(9, Math.round(unit * 0.05));
    ctx.font = `${size}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(word).width;
    ctx.fillStyle = BLACK;
    ctx.fillRect(w / 2 - tw / 2 - size * 0.5, h / 2 - size * 0.7, tw + size, size * 1.4);
    ctx.fillStyle = WHITE;
    ctx.fillText(word, w / 2, h / 2);

    // Past half heat, a second term sits low, in pink, and walks sideways.
    if (f.heat > 0.5) {
      const alt = WORDS[(bar + 3) % WORDS.length];
      const drift = Math.sin(f.t * 1.3) * unit * 0.08;
      ctx.font = `${Math.max(8, Math.round(size * 0.6))}px ${MONO}`;
      ctx.fillStyle = PINK;
      ctx.fillText(alt, w / 2 + drift, h * 0.88);
    }

    // Quiet at heat 0: the rings are fewer and grey. Hot: all of it at once.
    ctx.restore();
  },
};

export default cell;
