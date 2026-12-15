import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Five departments, five epicycle machines, one shared centre. Each one
// draws its own spirograph round the same middle and never checks what
// the others are drawing. The bass wobble opens and closes their arms.
// Day four: now and then a department slumps, slows and goes ON BREAK.

const BG = "#0b0614";
const VIO = "#9b5cff";
const PINK = "#ff4fd8";
const WHITE = "#f2f2f2";
const DEPTS = ["MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS"];
const INKS = [VIO, PINK, WHITE, PINK, VIO];

// Each department's own clock, so they drift apart and stay apart.
let clocks: number[] = [];
let sized = "";

// Three arm frequencies for a department in a given bar: integers, so the
// curve closes, and new ones every bar so no two bars look alike.
const freqs = (d: number, bar: number) => {
  const r = (k: number) => hash(d * 7919 + bar * 131 + k * 17);
  return [1, -(2 + Math.floor(r(1) * 6)), 3 + Math.floor(r(2) * 9)];
};

// How tired a department is right now: 0 working, 1 slumped on break.
const tired = (d: number, t: number) =>
  smooth(0.62, 0.8, noise(d * 3.1, t * 0.09, 4.2));

const cell: Cell = {
  title: "Departments, not talking",
  note: "MAIN, ISLAND, FUNCTIONALITY, CARS, GRAPHICS: five epicycle shops on one desk, none of them in the same meeting.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== sized) {
      sized = key;
      clocks = DEPTS.map((_, d) => hash(f.seed * 13 + d) * TAU);
    }
    const heat = clamp(f.heat);
    const wob = clamp(f.wob);
    const bar = Math.floor(f.beat / 4);
    const inBar = (f.beat / 4) % 1;
    const morph = smooth(0, 0.35, inBar); // slide from last bar's shape

    ctx.save();
    // Trails: thinner wash when it is hot, so it smears harder.
    ctx.fillStyle = alpha(BG, lerp(0.55, 0.22, heat));
    ctx.fillRect(0, 0, w, h);

    // The tab strip takes the top; the desk is everything under it.
    const tabH = unit * 0.075;
    const cx = w / 2;
    const cy = tabH + (h - tabH) / 2;
    const R = Math.min(w, h - tabH) * 0.46;

    const steps = Math.round(lerp(140, 300, heat));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    for (let d = 0; d < DEPTS.length; d++) {
      const slump = tired(d, f.t + f.seed);
      // Each runs at its own pace; tired ones barely turn.
      const pace = (0.25 + 0.5 * hash(d + 40)) * (1 + heat * 2.5) * (1 - 0.92 * slump);
      clocks[d] += f.dt * pace * (1 + 0.6 * f.kick);
      const ph = clocks[d];

      const a = freqs(d, bar - 1);
      const b = freqs(d, bar);
      // Arm lengths: the wobble swings length from the outer arm into the
      // inner ones, so the figure opens and closes with the bass.
      const open = 0.5 + 0.5 * Math.sin(ph * 0.7 + d) * 0.4 + wob * 0.6;
      const l1 = R * lerp(0.62, 0.34, open) * (1 - 0.35 * slump);
      const l2 = R * lerp(0.22, 0.42, open) * (1 - 0.2 * slump);
      const l3 = R * lerp(0.08, 0.2, wob) * (1 + heat * 0.6);
      const tilt = ph * 0.15 + d * (TAU / 5);
      // Slumped departments sag downward a bit, like a head on a desk.
      const sag = slump * R * 0.12;

      const point = (s: number) => {
        let x = cx;
        let y = cy + sag;
        const ls = [l1, l2, l3];
        for (let k = 0; k < 3; k++) {
          const fr = lerp(a[k], b[k], morph);
          const ang = fr * s + tilt + (k === 2 ? wob * Math.PI : 0);
          x += Math.cos(ang) * ls[k];
          y += Math.sin(ang) * ls[k] * (1 - 0.3 * slump);
        }
        return [x, y];
      };

      // The full traced curve: a department's whole output this bar.
      const ink = INKS[d];
      ctx.strokeStyle = alpha(ink, lerp(0.55, 0.85, heat) * (1 - 0.6 * slump));
      ctx.lineWidth = Math.max(0.6, unit * lerp(0.004, 0.007, wob));
      ctx.beginPath();
      // At heat the pen skips and stutters: an overcooked trace.
      const jit = heat * heat * unit * 0.012;
      for (let i = 0; i <= steps; i++) {
        const s = (i / steps) * TAU;
        const [x, y] = point(s);
        const jx = jit ? (hash(i * 31 + d + bar * 7) - 0.5) * jit : 0;
        if (i === 0) ctx.moveTo(x + jx, y);
        else ctx.lineTo(x + jx, y - jx);
      }
      ctx.stroke();

      // The machine itself: gears on arms, round the pen's current spot.
      let gx = cx;
      let gy = cy + sag;
      const ls = [l1, l2, l3];
      for (let k = 0; k < 3; k++) {
        const fr = lerp(a[k], b[k], morph);
        const ang = fr * ph + tilt + (k === 2 ? wob * Math.PI : 0);
        const nx = gx + Math.cos(ang) * ls[k];
        const ny = gy + Math.sin(ang) * ls[k] * (1 - 0.3 * slump);
        ctx.strokeStyle = alpha(ink, 0.25 + 0.2 * k);
        ctx.lineWidth = Math.max(0.5, unit * 0.002);
        ctx.beginPath();
        ctx.arc(gx, gy, ls[k], 0, TAU);
        ctx.moveTo(gx, gy);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        gx = nx;
        gy = ny;
      }
      // The pen tip, pulsing on the kick if anyone is still awake.
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(gx, gy, unit * (0.01 + 0.012 * f.kick * (1 - slump)), 0, TAU);
      ctx.fill();

      // The tab: its department name, or ON BREAK when it has given up.
      const tw = w / DEPTS.length;
      const tx = d * tw;
      ctx.fillStyle = alpha(ink, slump > 0.5 ? 0.12 : 0.22 + 0.4 * f.kick * hash(d + bar));
      ctx.fillRect(tx + tw * 0.04, 0, tw * 0.92, tabH);
      ctx.fillStyle = alpha(ink, 1 - 0.55 * slump);
      ctx.fillRect(tx + tw * 0.04, tabH - unit * 0.006, tw * 0.92 * (0.5 + 0.5 * Math.sin(ph)), unit * 0.006);
      if (unit > 90) {
        const label = slump > 0.5 ? "ON BREAK" : DEPTS[d];
        const size = Math.min(tabH * 0.5, (tw * 0.86) / (label.length * 0.62));
        ctx.font = `${size}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = alpha(WHITE, 0.9 - 0.5 * slump);
        ctx.fillText(label, tx + tw / 2, tabH * 0.48);
      }
    }

    // When it is fully cooking, the middle says so, faintly and sideways.
    if (heat > 0.6 && unit > 120) {
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(f.beat * 0.25) * 0.3);
      ctx.font = `bold ${unit * 0.06}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(PINK, (heat - 0.6) * 1.5 * (0.4 + 0.6 * wob));
      ctx.fillText(bar % 2 ? "MEGA COOKING" : "DEPARTMENTS", 0, 0);
    }
    ctx.restore();
  },
};

export default cell;
