import { type Cell, TAU, alpha, clamp, hash, lerp, smooth, MONO } from "../kit";

// A scope trace that is also the usage meter. The Lissajous figure's
// frequency ratio is the number of credits spent: every time the meter
// hits the SPEND LIMIT the limit is raised, AUTO-RELOAD fires, and the
// figure gets one knot more tangled. The new hire keeps reading the dial
// wrong and the figure flinches to a ratio nobody asked for, then corrects.

const BG = "#020b05";
const HI = "#00ff66";
const MID = "#0a7a3a";
const PALE = "#d5ffe3";

let spent = 0; // total credits burned
let meter = 0; // 0..1 of the current limit
let limit = 1; // the spend limit, raised again and again
let reload = 0; // 1 right after auto-reload, falling to 0
let ra = 3; // smoothed x frequency
let rb = 2; // smoothed y frequency
let lastT = -1;

const cell: Cell = {
  title: "Spend limit, raised again",
  note: "A Lissajous figure whose knots are the credits spent; a new hire misreads the dial.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, t } = f;
    const unit = Math.min(w, h);
    // Restart state if time went backwards (cell shown afresh).
    if (t < lastT) {
      spent = 0;
      meter = 0;
      limit = 1;
    }
    lastT = t;

    // Meter ticks up faster with heat; spending jumps on the kick.
    const rate = 0.03 + 0.9 * heat * heat + 0.15 * heat * kick;
    meter += (rate * f.dt) / limit;
    spent += rate * f.dt * 100;
    if (meter >= 1) {
      meter = 0.12; // auto-reload tops it up, the limit grows
      limit *= 1.35;
      reload = 1;
    }
    reload = Math.max(0, reload - f.dt * 1.6);

    // Target ratio rises with spend; the new hire misreads the dial now and then.
    const step = Math.floor(spent / 40);
    const slip = hash(Math.floor(t / 2.3) + f.seed) < 0.3 + 0.2 * heat;
    const tgt = 2 + (step % 9) + (slip ? 1 + Math.floor(hash(step + 7) * 3) : 0);
    const ease = 1 - Math.exp(-f.dt * (slip ? 9 : 2.5));
    ra = lerp(ra, tgt, ease);
    rb = lerp(rb, tgt - 1 - (slip ? 1 : 0), ease);

    ctx.save();
    // Phosphor persistence: longer trails when quiet, snappier when hot.
    ctx.fillStyle = alpha(BG, 0.32 - 0.14 * heat + 0.1 * kick * heat);
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.46;
    const rx = w * 0.4;
    const ry = h * 0.36;

    // Graticule: the scope's grid, brighter on the kick.
    ctx.strokeStyle = alpha(MID, 0.35 + 0.3 * kick);
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const gx = cx - rx + (rx * 2 * i) / 8;
      const gy = cy - ry + (ry * 2 * i) / 8;
      ctx.moveTo(gx, cy - ry);
      ctx.lineTo(gx, cy + ry);
      ctx.moveTo(cx - rx, gy);
      ctx.lineTo(cx + rx, gy);
    }
    ctx.stroke();

    // The figure: several traces, more of them as heat rises.
    const traces = 1 + Math.floor(heat * 4.99);
    const N = 220;
    const amp = 0.35 + 0.65 * smooth(0, 0.3, heat) + 0.12 * kick;
    for (let k = 0; k < traces; k++) {
      const ph = t * (0.4 + heat * 1.6) + k * 0.7 + wob * 0.8;
      const sc = 1 - k * 0.14;
      ctx.strokeStyle = k === 0 ? alpha(PALE, 0.9) : alpha(k % 2 ? HI : MID, 0.85);
      ctx.lineWidth = Math.max(1, unit * (k === 0 ? 0.009 : 0.006)) * (1 + kick * 0.6);
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * TAU;
        // Wobble in the line itself, like a voice cracking at high heat.
        const crack = Math.sin(u * 17 + t * 9) * 0.04 * heat * wob;
        const x = Math.sin(ra * u + ph) * (1 + crack) * sc * amp;
        const y = Math.sin(rb * u) * (1 + crack) * sc * amp;
        if (i === 0) ctx.moveTo(cx + x * rx, cy + y * ry);
        else ctx.lineTo(cx + x * rx, cy + y * ry);
      }
      ctx.stroke();
    }

    // Voice line along the bottom: the instruction, as a waveform.
    const vy = h * 0.9;
    ctx.strokeStyle = alpha(HI, 0.8);
    ctx.lineWidth = Math.max(1, unit * 0.005);
    ctx.beginPath();
    const M = 90;
    for (let i = 0; i <= M; i++) {
      const u = i / M;
      const env = Math.sin(u * Math.PI);
      const v =
        Math.sin(u * 40 + t * 12) * Math.sin(u * 7 - t * 3) * (0.2 + 0.8 * heat);
      const y = vy + v * env * h * (0.03 + 0.07 * (wob + kick * 0.5));
      if (i === 0) ctx.moveTo(w * 0.06, y);
      else ctx.lineTo(w * 0.06 + u * w * 0.88, y);
    }
    ctx.stroke();

    // The usage meter: a bar on the left; the limit tick climbs each raise.
    const bx = w * 0.03;
    const bh = h * 0.7;
    const by = h * 0.1;
    ctx.strokeStyle = alpha(MID, 0.9);
    ctx.strokeRect(bx, by, w * 0.02, bh);
    ctx.fillStyle = reload > 0.2 ? PALE : HI;
    ctx.fillRect(bx, by + bh * (1 - meter), w * 0.02, bh * meter);
    ctx.fillStyle = alpha(PALE, 0.9);
    ctx.fillRect(bx - w * 0.01, by, w * 0.04, Math.max(1, unit * 0.006));

    // Words, only when the box is big enough to read them.
    if (unit > 130) {
      const fs = Math.max(8, unit * 0.045);
      ctx.font = `${fs}px ${MONO}`;
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(PALE, 0.85);
      ctx.fillText(`CREDITS ${Math.floor(spent)}`, w * 0.09, h * 0.03);
      ctx.fillStyle = alpha(HI, 0.7);
      ctx.fillText(`SPEND LIMIT x${limit.toFixed(1)}`, w * 0.09, h * 0.03 + fs * 1.3);
      if (reload > 0) {
        ctx.fillStyle = alpha(PALE, reload);
        ctx.font = `${fs * (1.4 + reload)}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillText("AUTO-RELOAD", cx, cy - fs);
        ctx.textAlign = "left";
      }
      if (slip && heat > 0.15) {
        ctx.font = `${fs}px ${MONO}`;
        ctx.fillStyle = alpha(PALE, 0.8);
        ctx.fillText("CODE WORDS?", w * 0.09, h * 0.97 - fs * 1.2);
      }
    }
    ctx.restore();
  },
};

export default cell;
