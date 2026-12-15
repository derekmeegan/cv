import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, rng } from "../kit";

// The conductor's pit. One baton swings from the top; a hundred little
// players fall into the pit, pile up, and jump on every beat, exactly as
// told, each a little late. The walls squeeze in with the wobble, and the
// baton stirs whoever it passes.

const BG = "#020812";
const BLUE = "#49b6ff";
const ICE = "#b4f1ff";
const WHITE = "#ffffff";
const WORDS = ["LET HIM COOK", "SWARM IT HARD", "MAKE NO MISTAKES", "CONDUCTOR", "MEGA COOK", "SUB-AGENTS"];

interface Player {
  x: number; y: number; vx: number; vy: number;
  /** How late it is to every cue, in seconds. */
  lag: number;
  /** When it has been told to jump next (-1: not told). */
  jumpAt: number;
  ink: string;
}

let players: Player[] = [];
let madeFor = "";
let lastBeat = -1;
let flash = 0;

const cell: Cell = {
  title: "Nobody Quite Together",
  note: "One baton, a hundred obedient sub-agents: all jump on the cue, each a little late, and pile up anyway.",
  draw(ctx, f) {
    const { w, h, t, dt } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const r = rng(f.seed + 45);
      players = Array.from({ length: 100 }, (_, i) => ({
        x: r() * w, y: -r() * h, vx: 0, vy: 0,
        lag: r() * r() * 0.35,
        jumpAt: -1,
        ink: i % 7 === 0 ? WHITE : i % 3 === 0 ? ICE : BLUE,
      }));
    }
    const heat = f.heat;
    const bar = Math.floor(f.beat / 4);
    const size = u * 0.045;

    // Walls of the pit: open and close with the wobble.
    const squeeze = 0.04 + 0.26 * f.wob * (0.4 + 0.6 * heat);
    const left = w * squeeze;
    const right = w * (1 - squeeze);
    const floor = h * 0.97;

    // The baton: a pattern that changes every bar.
    const style = hash(bar * 31 + 7);
    const swing = Math.sin(f.beat * Math.PI * (style < 0.5 ? 1 : 0.5)) * (0.6 + 0.6 * f.wob + heat * 0.5);
    const ang = Math.PI / 2 + swing + Math.sin(t * 7 * heat) * 0.2 * heat;
    const px = w * (0.5 + (style - 0.5) * 0.4);
    const py = h * 0.06;
    const len = h * (0.45 + 0.35 * f.wob);
    const tx = px + Math.cos(ang) * len;
    const ty = py + Math.sin(ang) * len;

    // A new beat: tell everyone to jump (they comply, eventually).
    const beatNow = Math.floor(f.beat);
    if (beatNow !== lastBeat) {
      lastBeat = beatNow;
      flash = 1;
      for (const p of players) p.jumpAt = t + p.lag * (1 + heat * 2);
    }
    flash = Math.max(0, flash - dt * 3);

    // Physics: gravity, leaning a little differently every bar.
    const g = h * (2.2 + heat * 2.5);
    const lean = (hash(bar) - 0.5) * heat * g * 0.5;
    const count = Math.round(lerp(40, 100, heat));
    for (let i = 0; i < count; i++) {
      const p = players[i];
      if (p.jumpAt >= 0 && t >= p.jumpAt) {
        p.jumpAt = -1;
        p.vy -= h * (0.7 + 0.9 * heat + 0.4 * f.kick) * (0.8 + hash(i + bar) * 0.4);
        p.vx += (hash(i * 3 + beatNow) - 0.5) * w * heat;
      }
      p.vy += g * dt;
      p.vx += lean * dt;
      // The baton stirs anyone near its shaft.
      const bx = tx - px, by = ty - py;
      const k = clamp(((p.x - px) * bx + (p.y - py) * by) / (bx * bx + by * by));
      const dx = p.x - (px + bx * k), dy = p.y - (py + by * k);
      const d = Math.hypot(dx, dy);
      if (d < size * 1.5 && d > 0) {
        const push = (size * 1.5 - d) / d;
        p.x += dx * push; p.y += dy * push;
        p.vx += dx / d * w * (0.6 + heat); p.vy += dy / d * h * 0.4;
      }
      p.vx *= Math.pow(0.4, dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
      // Floor and walls: bounce, losing heart each time.
      if (p.y > floor - size) { p.y = floor - size; p.vy *= -0.35; }
      if (p.x < left) { p.x = left; p.vx = Math.abs(p.vx) * 0.6; }
      if (p.x > right - size) { p.x = right - size; p.vx = -Math.abs(p.vx) * 0.6; }
    }
    // Piling: players push apart so they stack instead of overlap.
    for (let i = 0; i < count; i++) {
      const a = players[i];
      for (let j = i + 1; j < count; j++) {
        const b = players[j];
        const ox = size - Math.abs(a.x - b.x);
        const oy = size - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        if (oy < ox) {
          const s = a.y < b.y ? -1 : 1;
          a.y += s * oy / 2; b.y -= s * oy / 2;
          const v = (a.vy + b.vy) / 2; a.vy = v; b.vy = v;
        } else {
          const s = a.x < b.x ? -1 : 1;
          a.x += s * ox / 2; b.x -= s * ox / 2;
        }
      }
    }

    ctx.save();
    // Trails: lighter when hot, so it smears.
    ctx.fillStyle = alpha(BG, lerp(0.9, 0.35, heat));
    ctx.fillRect(0, 0, w, h);

    // The cue word, huge and faint, a new one each bar.
    ctx.fillStyle = alpha(BLUE, 0.08 + 0.18 * flash * heat);
    ctx.font = `bold ${Math.round(u * 0.16)}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const word = WORDS[Math.floor(hash(bar + 99) * WORDS.length)];
    ctx.save();
    ctx.translate(w / 2, h * 0.42);
    const fit = Math.min(1, (w * 0.95) / ctx.measureText(word).width);
    ctx.scale(fit, fit * (1 + f.wob * 0.8));
    ctx.fillText(word, 0, 0);
    ctx.restore();

    // The pit walls.
    ctx.strokeStyle = alpha(ICE, 0.35 + 0.4 * f.wob);
    ctx.lineWidth = Math.max(1, u * 0.008);
    ctx.beginPath();
    ctx.moveTo(left, h * 0.3); ctx.lineTo(left, floor); ctx.lineTo(right, floor); ctx.lineTo(right, h * 0.3);
    ctx.stroke();

    // The players: little bodies with a head; they stretch when they jump.
    for (let i = 0; i < count; i++) {
      const p = players[i];
      const stretch = clamp(1 + Math.abs(p.vy) / h * 0.5, 1, 1.8);
      const bw = size / Math.sqrt(stretch), bh = size * stretch;
      const late = p.jumpAt >= 0 ? 0.5 : 1;
      ctx.fillStyle = alpha(p.ink, late);
      ctx.fillRect(p.x + (size - bw) / 2, p.y + size - bh, bw, bh * 0.72);
      ctx.fillRect(p.x + size * 0.3, p.y + size - bh - size * 0.05, size * 0.4, size * 0.3);
    }

    // The baton, and its tip flaring on the kick.
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = Math.max(1.5, u * (0.012 + 0.01 * f.kick));
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = alpha(ICE, 0.5 + 0.5 * f.kick);
    ctx.beginPath(); ctx.arc(tx, ty, u * (0.02 + 0.05 * f.kick * (0.5 + heat)), 0, TAU); ctx.fill();
    ctx.fillStyle = WHITE;
    ctx.beginPath(); ctx.arc(px, py, u * 0.03, 0, TAU); ctx.fill();
    ctx.restore();
  },
};

export default cell;
