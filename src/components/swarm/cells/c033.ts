import { type Cell, TAU, MONO, SANS, alpha, clamp, hash, lerp, smooth } from "../kit";

// A dashboard for the CARS department. The boss keeps asking IS IT FIXED, in
// red across the chart; then the meter is read properly (three quarters done
// all along) and everything tips forward in blue, left to cook. Bars and the
// counter only climb and the axis keeps giving up, while the dial and the
// meter sit at three quarters throughout. The bass rattles the lot.

const PAPER = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

// The new hire never learned which label goes where.
const LABELS = ["CARS", "CARS?", "MAIN", "ISLAND", "GRAPHICS", "SCOPE", "TOKENS", "USAGE", "CONTEXT", "FAST MODE", "CREDITS", "AURA"];
const ASKS = ["IS IT FIXED", "IS IT FIXED?", "IS CARS FIXED", "IS IT FIXED", "FIXED?", "IS CARS FIXED?"];

const N = 18;
let vals: number[] = [];
let tokens = 0;
let madeFor = "";

const cell: Cell = {
  title: "CARS Was 75% The Whole Time",
  note: "The boss asks IS IT FIXED over and over, reads the meter, and lets CARS cook.",
  draw(ctx, f) {
    const { w, h } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      vals = Array.from({ length: N }, (_, i) => 1 + hash(i + f.seed * 31) * 3);
    }
    const heat = f.heat;
    const wob = f.wob;
    const bar = Math.floor(f.beat / 16); // a 16-beat episode
    const p = (f.beat % 16) / 16;
    // ask 0..0.45, read the meter 0.45..0.6, let it cook after
    const ask = 1 - smooth(0.38, 0.5, p);
    const cook = smooth(0.55, 0.68, p);
    // One accent per phase: red for the question, blue for the cook.
    const tint = ask > 0.5 ? RED : cook > 0.5 ? BLUE : INK;

    // Bars and the counter only go up, quicker while the question is on the board.
    const push = f.dt * (0.4 + 2.5 * heat * ask + 0.3 * f.kick);
    for (let i = 0; i < N; i++) vals[i] += push * (0.5 + hash(i * 7 + bar));
    tokens += f.dt * (40 + 9000 * heat * heat) * (1 + wob);
    let top = 0;
    for (const v of vals) top = Math.max(top, v);
    // The axis rescales in jumps so the tallest bar keeps hitting the ceiling.
    const scale = Math.pow(2, Math.ceil(Math.log2(top)));

    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // The bass rattles the whole board, question or no question.
    const shake = u * 0.01 * (0.2 + heat) * (f.kick + wob);
    ctx.translate((hash(Math.floor(f.t * 30)) - 0.5) * shake * 2, (hash(Math.floor(f.t * 30) + 9) - 0.5) * shake * 2);

    // Bar chart: fills the top two thirds, bars bend and open with the wobble.
    const cx0 = w * 0.06, cx1 = w * 0.94, base = h * 0.66, ceil = h * 0.08;
    const n = Math.round(lerp(8, N, heat));
    const slot = (cx1 - cx0) / n;
    const gap = slot * lerp(0.08, 0.45, wob);
    for (let i = 0; i < n; i++) {
      const x = cx0 + i * slot + gap / 2;
      const bw = slot - gap;
      const hh = ((vals[i] / scale) * (base - ceil));
      // bend: tops lean with the bass, and tip forward once left to cook
      const lean = (wob - 0.5) * u * 0.18 * Math.sin(i * 0.9 + f.beat * 0.5) + cook * hh * 0.35;
      const cars = i === (bar * 5) % n; // the one called CARS this time
      ctx.fillStyle = cars ? (ask > 0.5 ? RED : BLUE) : alpha(INK, 0.85 - 0.5 * hash(i + bar));
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x + bw, base);
      ctx.quadraticCurveTo(x + bw + lean * 0.3, base - hh * 0.5, x + bw + lean, base - hh);
      ctx.lineTo(x + lean, base - hh);
      ctx.quadraticCurveTo(x + lean * 0.3, base - hh * 0.5, x, base);
      ctx.fill();
    }
    // Axis and the ceiling line that gave up
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, u * 0.006);
    ctx.beginPath();
    ctx.moveTo(cx0, ceil);
    ctx.lineTo(cx0, base);
    ctx.lineTo(cx1, base);
    ctx.stroke();
    ctx.setLineDash([u * 0.02, u * 0.015]);
    ctx.strokeStyle = alpha(RED, 0.7);
    ctx.beginPath();
    ctx.moveTo(cx0, ceil);
    ctx.lineTo(cx1, ceil);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dial, bottom left: the needle sits at three quarters and bobs with the bass.
    const dx = w * 0.22, dy = h * 0.95, dr = Math.min(w * 0.18, h * 0.26);
    ctx.lineWidth = Math.max(1, dr * 0.12);
    ctx.strokeStyle = alpha(INK, 0.15);
    ctx.beginPath();
    ctx.arc(dx, dy, dr, Math.PI, TAU);
    ctx.stroke();
    const needle = clamp(0.75 + (wob - 0.5) * 0.5 * (0.3 + heat) + ask * 0.2 * f.kick, 0, 1.05);
    ctx.strokeStyle = tint;
    ctx.beginPath();
    ctx.arc(dx, dy, dr, Math.PI, Math.PI + Math.PI * Math.min(needle, 1));
    ctx.stroke();
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      ctx.lineWidth = Math.max(1, u * 0.004);
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * dr * 0.78, dy + Math.sin(a) * dr * 0.78);
      ctx.lineTo(dx + Math.cos(a) * dr * 0.9, dy + Math.sin(a) * dr * 0.9);
      ctx.stroke();
    }
    const na = Math.PI + Math.PI * needle;
    ctx.lineWidth = Math.max(1.5, u * 0.012);
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(na) * dr * 1.05, dy + Math.sin(na) * dr * 1.05);
    ctx.stroke();

    // The CARS meter, bottom right: 75%, which was fine. Swells when read.
    const reading = smooth(0.4, 0.55, p) * (1 - smooth(0.85, 1, p));
    const mx = w * 0.46, mw = w * 0.48 * (1 + reading * 0.05), my = h * lerp(0.74, 0.72, reading);
    const mh = h * lerp(0.1, 0.16, reading) * (1 + wob * 0.3);
    ctx.fillStyle = alpha(INK, 0.1);
    ctx.fillRect(mx, my, mw, mh);
    ctx.fillStyle = tint;
    ctx.fillRect(mx, my, mw * 0.75, mh);
    // hatch the missing quarter, wobble-spaced
    ctx.strokeStyle = alpha(INK, 0.5);
    ctx.lineWidth = Math.max(1, u * 0.003);
    ctx.beginPath();
    const step = mh * lerp(0.15, 0.6, wob);
    for (let s = mx + mw * 0.75; s < mx + mw; s += step) {
      ctx.moveTo(s, my + mh);
      ctx.lineTo(Math.min(s + mh, mx + mw), my + Math.max(0, mh - (mx + mw - s)));
    }
    ctx.stroke();

    // Words: only if there is room to read them.
    if (u > 90) {
      const lab = LABELS[Math.floor(f.beat / 4 + f.seed) % LABELS.length];
      ctx.textBaseline = "top";
      ctx.fillStyle = INK;
      ctx.font = `700 ${Math.round(mh * 0.5)}px ${SANS}`;
      ctx.fillText(reading > 0.5 ? "CARS 75%" : `${lab} 75%`, mx, my + mh * 1.1);
      // The counter, top left: TOKENS, only climbing.
      ctx.font = `${Math.round(u * 0.04)}px ${MONO}`;
      ctx.fillText(`TOKENS ${Math.floor(tokens).toLocaleString("en-US")}`, cx0 + u * 0.02, ceil + u * 0.01);
      // The question, then the reading, then the cook, stamped across the chart:
      // the question leans one way, the answer the other, by the same amount.
      const word = ask > 0.5 ? ASKS[(bar + Math.floor(f.beat / 2)) % ASKS.length] : cook > 0.5 ? "LET CARS COOK" : "OH. 75%";
      const big = u * lerp(0.1, 0.16, heat) * (1 + 0.15 * f.kick);
      ctx.save();
      ctx.translate(w * 0.5, h * 0.38);
      ctx.rotate((ask > 0.5 ? -0.12 : 0.12) + (wob - 0.5) * 0.2 * heat);
      ctx.font = `900 ${Math.round(big)}px ${SANS}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const fit = Math.min(1, (w * 0.9) / Math.max(1, ctx.measureText(word).width));
      ctx.scale(fit, fit);
      ctx.fillStyle = alpha(tint, 0.25 + 0.65 * Math.max(heat, 0.3));
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  },
};

export default cell;
