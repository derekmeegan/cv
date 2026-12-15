import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// Five departments share one editor window, and each is a voice on an
// oscilloscope: a Lissajous curve. Quiet, they trace a polite knot. Hot, the
// frequencies fight, the amplitudes outgrow the window, and every 32 beats
// the whole window tips over, then AUTO-RELOADs upright. A new hire watches
// and keeps asking for the code words.

const BG = "#020b05";
const GREEN = "#00ff66";
const DIM = "#0a7a3a";
const PALE = "#d5ffe3";

// The five departments: name, ink, and how loud each is.
const DEPTS = [
  { name: "MAIN", ink: PALE, gain: 1.0 },
  { name: "GRAPHICS", ink: GREEN, gain: 0.9 },
  { name: "CARS", ink: DIM, gain: 1.1 },
  { name: "ISLAND", ink: GREEN, gain: 0.8 },
  { name: "FUNCTIONALITY", ink: PALE, gain: 0.7 },
];

// Frequency pair a department wants during a given bar: changes every bar.
const want = (bar: number, i: number, axis: number) =>
  1 + Math.floor(hash(bar * 31 + i * 7 + axis * 101) * 6);

let spin = 0; // running phase, moved by dt so it never jumps
let fall = 0; // how far the window has tipped, in radians

const cell: Cell = {
  title: "Five voices, one editor",
  note: "Five departments as Lissajous voices fighting over one window until it tips over; the new hire asks for code words.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const heat = f.heat;
    ctx.save();

    // Phosphor trail: longer when quiet, shorter when frantic.
    ctx.fillStyle = alpha(BG, 0.3 + 0.35 * heat);
    ctx.fillRect(0, 0, w, h);

    spin += f.dt * (0.4 + 3.5 * heat + 1.5 * f.wob);

    // The window tips over late in each 32-beat cycle, then snaps back.
    const cyc = (f.beat / 32) % 1;
    const target = smooth(0.72, 0.86, cyc) * (1 - smooth(0.94, 0.96, cyc));
    const aim = target * (0.25 + 1.2 * heat);
    fall = lerp(fall, aim, clamp(f.dt * (aim < fall ? 20 : 3)));
    const shake = Math.sin(f.t * 40) * 0.01 * heat * (1 + 3 * target);

    // Everything is drawn in the window's own space, hinged at bottom left.
    const half = unit * 0.36;
    ctx.translate(w / 2 - half, h / 2 + half);
    ctx.rotate(fall + shake);
    ctx.translate(half, -half);

    // The window: frame, title bar with three lights, faint grid.
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.strokeStyle = alpha(DIM, 0.9);
    ctx.strokeRect(-half, -half, half * 2, half * 2);
    ctx.fillStyle = alpha(DIM, 0.35);
    ctx.fillRect(-half, -half, half * 2, unit * 0.045);
    ctx.fillStyle = PALE;
    for (let k = 0; k < 3; k++) {
      const on = hash(k + Math.floor(f.beat * 2)) < 0.3 + 0.6 * heat;
      ctx.globalAlpha = on ? 0.9 : 0.2;
      ctx.fillRect(-half + unit * (0.02 + 0.02 * k), -half + unit * 0.017, unit * 0.012, unit * 0.012);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = alpha(DIM, 0.25);
    ctx.beginPath();
    for (let k = 1; k < 4; k++) {
      const g = -half + (half * 2 * k) / 4;
      ctx.moveTo(g, -half + unit * 0.045);
      ctx.lineTo(g, half);
      ctx.moveTo(-half, g);
      ctx.lineTo(half, g);
    }
    ctx.stroke();

    // Clip so the curves are inside the window until it gets loud.
    ctx.beginPath();
    ctx.rect(-half, -half + unit * 0.045, half * 2, half * 2 - unit * 0.045);
    if (heat < 0.6) ctx.clip();

    // Each department draws one curve; the bar decides what it wants.
    const bar = Math.floor(f.beat / 4);
    const mix = smooth(0.0, 0.5, (f.beat / 4) % 1); // glide to the new pair
    const steps = Math.round(60 + 90 * (0.3 + heat));
    for (let i = 0; i < DEPTS.length; i++) {
      const d = DEPTS[i];
      // Quiet: all five agree on 1:2 and 2:3. Hot: each wants its own.
      const ax = lerp(1 + (i % 2), lerp(want(bar - 1, i, 0), want(bar, i, 0), mix), heat);
      const ay = lerp(2 + (i % 3), lerp(want(bar - 1, i, 1), want(bar, i, 1), mix), heat);
      const amp = half * (0.3 + 0.55 * heat + 0.35 * heat * heat * d.gain) * (0.85 + 0.3 * f.kick * heat);
      const ph = spin * (0.3 + 0.2 * i) + i * 1.3;
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = (s / steps) * TAU;
        // Detune a little on the wobble so the line breathes.
        const x = Math.sin(ax * u + ph) * amp;
        const y = Math.sin(ay * u + ph * 0.7 + f.wob * heat) * amp * (0.9 + 0.1 * Math.sin(u * 7 + spin));
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = alpha(d.ink, 0.4 + 0.5 * heat);
      ctx.lineWidth = Math.max(1, unit * (0.003 + 0.004 * f.kick * (i === bar % 5 ? 1 : 0.3)));
      ctx.stroke();
    }
    ctx.restore();

    // Labels live in screen space: departments shout their names when loud.
    ctx.save();
    ctx.font = `${Math.max(7, unit * 0.04)}px ${MONO}`;
    ctx.textBaseline = "top";
    const shown = Math.ceil(DEPTS.length * clamp(heat * 1.4 + 0.2));
    for (let i = 0; i < shown; i++) {
      ctx.fillStyle = alpha(DEPTS[i].ink, 0.35 + 0.5 * heat);
      const jig = heat * unit * 0.01 * Math.sin(f.t * 13 + i * 2);
      ctx.fillText(DEPTS[i].name, w * 0.03 + jig, h * (0.04 + 0.05 * i));
    }
    // The new hire, unsure what to say.
    ctx.textBaseline = "bottom";
    ctx.textAlign = "right";
    const asks = ["CODE WORDS?", "IS IT FIXED?", "SCOPE?", "ON BREAK?"];
    const ask = asks[Math.floor(f.beat / 2) % asks.length];
    ctx.fillStyle = alpha(PALE, 0.35 + 0.4 * (1 - heat) + 0.2 * f.kick);
    ctx.fillText(target > 0.5 ? "OVERCOOKED" : ask, w * 0.97, h * 0.97);
    ctx.restore();
  },
};

export default cell;
