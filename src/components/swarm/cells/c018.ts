import { type Cell, MONO, TAU, alpha, clamp, hash, smooth } from "../kit";

// A day in the swarm, on an oscilloscope. Four scenes, eight beats each:
// BOARD MEETING (a ring of little figures all facing the middle),
// ON BREAK (a flat line with one drowsy blip), IS IT FIXED (a single
// big knot of a figure, and a ring that fills in round it) and MEGA COOK
// (stacked waves, all cooking). The new hire does not know the code words
// yet: the label sometimes lags behind the scene, and when it is hot it
// guesses, except over the break, which is left in peace.

const BG = "#020b05";
const BRIGHT = "#00ff66";
const DIM = "#0a7a3a";
const PALE = "#d5ffe3";

const SCENES = ["BOARD MEETING", "ON BREAK", "IS IT FIXED", "MEGA COOK"];
const GUESSES = ["SWARM IT", "CODE WORDS", "SUB-AGENTS", "SWARM HARDER", "MAKE NO MISTAKES", "CONTEXT"];

let clock = 0; // our own phase of the wave, sped up by the heat

/** One closed Lissajous figure as a path (not stroked yet). */
function liss(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, rx: number, ry: number,
  a: number, b: number, ph: number, n: number,
) {
  ctx.moveTo(cx + rx * Math.sin(ph), cy);
  for (let i = 1; i <= n; i++) {
    const u = (i / n) * TAU;
    ctx.lineTo(cx + rx * Math.sin(a * u + ph), cy + ry * Math.sin(b * u));
  }
}

/** Stroke the current path twice: a fat dim pass, then a thin bright one. */
function glow(ctx: CanvasRenderingContext2D, unit: number, hot: number, ink: string) {
  ctx.strokeStyle = alpha(DIM, 0.5 + 0.4 * hot);
  ctx.lineWidth = Math.max(2, unit * (0.012 + 0.01 * hot));
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, unit * 0.004);
  ctx.stroke();
}

const cell: Cell = {
  title: "Scope: today's agenda",
  note: "Four scenes of a day in the swarm, drawn as one wobbling oscilloscope trace.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    clock += f.dt * (0.4 + 3.2 * heat + wob * heat);
    const scene = Math.floor(f.beat / 8) % 4;
    const into = (f.beat % 8) / 8; // how far through the scene
    // Almost nothing when quiet, everything when hot.
    const amp = 0.05 + 0.45 * heat * heat + 0.04 * kick * heat;
    const n = Math.round(60 + 140 * heat);

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.32 - 0.2 * heat);
    ctx.fillRect(0, 0, w, h);

    // Graticule: the scope's grid, faint, with a centre cross.
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      ctx.moveTo((w * i) / 8, 0); ctx.lineTo((w * i) / 8, h);
      ctx.moveTo(0, (h * i) / 8); ctx.lineTo(w, (h * i) / 8);
    }
    ctx.strokeStyle = alpha(DIM, 0.22 + 0.2 * kick * heat);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (scene === 0) {
      // BOARD MEETING: a ring of seats, each a small figure facing the middle.
      const seats = 5 + Math.round(3 * heat);
      const ring = unit * (0.26 + 0.04 * Math.sin(clock));
      for (let s = 0; s < seats; s++) {
        const ang = (s / seats) * TAU + clock * 0.15;
        const sx = cx + Math.cos(ang) * ring * (w / unit);
        const sy = cy + Math.sin(ang) * ring * (h / unit);
        ctx.beginPath();
        liss(ctx, sx, sy, unit * (0.03 + 0.14 * amp), unit * (0.03 + 0.14 * amp),
          2 + (s % 3), 3 + (s % 2), clock * (1 + hash(s)) + s, Math.round(n * 0.6));
        glow(ctx, unit * 0.6, heat, PALE);
        // A spoke from each seat to the chair in the middle of the table.
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(cx, cy);
        ctx.strokeStyle = alpha(BRIGHT, 0.12 + 0.3 * heat * kick);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.beginPath();
      liss(ctx, cx, cy, unit * (0.04 + 0.1 * amp), unit * (0.04 + 0.1 * amp), 1, 2, clock * 2, n);
      glow(ctx, unit, heat, BRIGHT);
    } else if (scene === 1) {
      // ON BREAK: a flat line. One blip thinks about getting up; it rarely does.
      const y0 = h * 0.62;
      ctx.beginPath();
      const steps = Math.round(100 + 200 * heat);
      const blip = (0.5 + 0.4 * Math.sin(clock * 0.7)) * w;
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * w;
        const d = (x - blip) / (unit * 0.05);
        const bump = Math.exp(-d * d) * amp * h * 0.9;
        const buzz = Math.sin(x / unit * 40 + clock * 9) * heat * heat * unit * 0.03 * hash(i + 7);
        const y = y0 - bump * (0.5 + 0.5 * Math.sin(clock * 5)) + buzz;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      glow(ctx, unit, heat, PALE);
      // The couch: a short bar underneath, and a small figure stretched out on it.
      ctx.beginPath();
      ctx.moveTo(cx - unit * 0.3, y0 + unit * 0.07);
      ctx.lineTo(cx + unit * 0.3, y0 + unit * 0.07);
      ctx.strokeStyle = alpha(DIM, 0.9);
      ctx.lineWidth = Math.max(2, unit * 0.012);
      ctx.stroke();
      ctx.beginPath();
      liss(ctx, cx, y0 + unit * 0.035, unit * (0.05 + 0.1 * amp), unit * 0.025, 3, 2, clock, 80);
      ctx.strokeStyle = BRIGHT;
      ctx.lineWidth = Math.max(1, unit * 0.004);
      ctx.stroke();
    } else if (scene === 2) {
      // IS IT FIXED: one knot of a fix, fat, ratio climbing as the heat does.
      const a = 3 + Math.floor(heat * 4 + into * 2);
      const b = a + 1 + (heat > 0.6 ? 1 : 0);
      const r = (0.1 + 0.8 * amp) * unit;
      ctx.beginPath();
      liss(ctx, cx, cy, r * (w / unit) * 0.9, r * (h / unit) * 0.9, a, b, clock * 0.8, n * 2);
      glow(ctx, unit, heat, PALE);
      // Progress ring: fills in over the eight beats as the fix comes together.
      ctx.beginPath();
      ctx.arc(cx, cy, unit * 0.46, -Math.PI / 2, -Math.PI / 2 + TAU * into);
      ctx.strokeStyle = alpha(BRIGHT, 0.5 + 0.5 * kick);
      ctx.lineWidth = Math.max(1, unit * 0.006);
      ctx.stroke();
    } else {
      // MEGA COOK: stacked sine voices, all of them cooking at once.
      const rows = 3 + Math.round(5 * heat);
      for (let r = 0; r < rows; r++) {
        const y0 = h * ((r + 0.5) / rows);
        const rowAmp = (h / rows) * (0.1 + 0.9 * amp * 1.6);
        ctx.beginPath();
        const steps = Math.round(60 + 100 * heat);
        for (let i = 0; i <= steps; i++) {
          const x = (i / steps) * w;
          const u = x / unit;
          const v = Math.sin(u * (4 + r * 1.7) + clock * (2 + r)) *
            Math.sin(u * (1.3 + r * 0.4) - clock * 0.9 + r);
          const y = y0 + v * rowAmp * (1 + 0.5 * wob);
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        glow(ctx, unit * 0.5, heat, r % 2 ? BRIGHT : PALE);
      }
    }

    // The label. The new hire lags behind the scene, and guesses when hot
    // (but never over the break).
    let word = SCENES[scene];
    if (into < 0.15) word = SCENES[(scene + 3) % 4];
    const slot = Math.floor(f.t * 2.5);
    if (scene !== 1 && heat > 0.45 && hash(slot + f.seed * 31) < (heat - 0.45) * 0.9) {
      word = GUESSES[Math.floor(hash(slot * 3 + 1) * GUESSES.length)];
    }
    const size = Math.max(8, unit * 0.075 * (1 + 0.15 * kick));
    ctx.font = `bold ${size}px ${MONO}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    const jitter = heat * heat * unit * 0.01;
    const tx = unit * 0.04 + (hash(slot) - 0.5) * jitter;
    const ty = unit * 0.04 + (hash(slot + 9) - 0.5) * jitter;
    ctx.fillStyle = alpha(DIM, 0.9);
    ctx.fillText(word, tx + unit * 0.006, ty + unit * 0.006);
    ctx.fillStyle = PALE;
    ctx.fillText(word, tx, ty);
    // A small "?" whenever the label is not the scene's own.
    if (word !== SCENES[scene]) {
      ctx.textAlign = "right";
      ctx.fillStyle = BRIGHT;
      ctx.fillText("?", w - unit * 0.04, h - unit * 0.04 - size);
    }
    ctx.restore();
    void clamp; void smooth;
  },
};

export default cell;
