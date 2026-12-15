import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// VIBESLOP, day four. A spirograph made of gears riding gears riding gears,
// drawn by a pen that only updates three times a second because that is all
// it has left. The bass wobble opens and closes the arms; every two bars the
// gear ratios get reshuffled; the verdict circles it: ABSOLUTE GARBANZO.

const BG = "#0b0614";
const VIO = "#9b5cff";
const PNK = "#ff4fd8";
const WHT = "#f2f2f2";
const INKS = [VIO, PNK, WHT];

const VERDICT = "ABSOLUTE GARBANZO · ";
const STEPS = 540; // path segments in the full trace
const ARMS = 4; // epicycles in the chain

/** Arm lengths (share of unit) and integer speeds for one two-bar stretch. */
function gearsFor(era: number, seed: number) {
  const lens: number[] = [];
  const spd: number[] = [];
  for (let i = 0; i < ARMS; i++) {
    const r = hash(era * 31 + i * 7 + seed * 101);
    lens.push((0.2 / (i + 1)) * (0.6 + r * 0.9));
    // integer ratios keep the curve closed; signs flip for loops
    const k = 1 + Math.floor(hash(era * 17 + i * 3 + seed) * (3 + i * 3));
    spd.push(i === 0 ? 1 : (hash(era + i * 91) < 0.5 ? -k : k));
  }
  return { lens, spd };
}

/** Where the chain's pen is at parameter u, with arms bent by `bend`. */
function pen(u: number, g: { lens: number[]; spd: number[] }, open: number, bend: number) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < ARMS; i++) {
    const L = g.lens[i] * (i === 0 ? 1 : open);
    const a = u * g.spd[i] + bend * i * Math.sin(u * (i + 1));
    x += Math.cos(a) * L;
    y += Math.sin(a) * L;
  }
  return [x, y];
}

const cell: Cell = {
  title: "ABSOLUTE GARBANZO at 3 FPS",
  note: "Vibe coding in VIBESLOP: gears on gears, a pen too tired for more than three frames a second.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const heat = clamp(f.heat);

    // the tired clock: snaps to thirds of a second, smoother when hot
    const snapped = Math.floor(f.t * 3) / 3;
    const clock = lerp(snapped, f.t, heat * 0.6);
    // how tired right now: slow noise, worse when the show is quiet
    const tired = smooth(0.45, 0.85, noise(f.t * 0.2, f.seed)) * (1 - heat * 0.7);

    // two-bar eras, crossfaded over the last beat
    const era = Math.floor(f.beat / 8);
    const mix = smooth(7, 8, f.beat - era * 8);
    const ga = gearsFor(era, f.seed);
    const gb = gearsFor(era + 1, f.seed);
    const g = {
      lens: ga.lens.map((l, i) => lerp(l, gb.lens[i], mix)),
      spd: ga.spd.map((s, i) => lerp(s, gb.spd[i], mix)),
    };

    const open = 0.35 + 1.1 * f.wob + 0.25 * f.kick; // wobble opens the flower
    const bend = (0.05 + f.wob * 0.9) * (0.3 + heat); // and twists the arms
    const scale = unit * (1.05 + 0.08 * f.kick) / (1 + open * 0.4);
    const sag = tired * unit * 0.08; // drooping toward the floor
    const spin = clock * (0.15 + heat * 0.6);

    ctx.save();
    // trails: lighter wipe when unhinged
    ctx.fillStyle = alpha(BG, lerp(0.55, 0.22, heat));
    ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // the whole spirograph, split into three inks
    const drawn = Math.floor(STEPS * lerp(0.35, 1, smooth(0, 1, (f.beat % 8) / 8 + heat)));
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let s = k; s <= drawn; s += 3) {
        for (let q = 0; q < 2; q++) {
          const u = ((s + q) / STEPS) * TAU + spin;
          const [px, py] = pen(u, g, open, bend);
          const droop = sag * (0.5 + 0.5 * Math.sin(u * 2 + f.t));
          const x = cx + px * scale * (w / unit) * 0.9;
          const y = cy + py * scale + droop;
          if (q === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = alpha(INKS[k], 0.35 + 0.5 * heat + 0.15 * f.kick);
      ctx.lineWidth = Math.max(0.6, unit * (0.004 + 0.006 * f.wob));
      ctx.stroke();
    }

    // the gear chain at the current (stuttering) moment
    const now = clock * (0.8 + heat * 2.4);
    let gx = cx;
    let gy = cy;
    for (let i = 0; i < ARMS; i++) {
      const L = g.lens[i] * (i === 0 ? 1 : open) * scale;
      // the last gear sometimes just stops (it is on break)
      const stall = i === ARMS - 1 && tired > 0.5 ? 0.1 : 1;
      const a = now * g.spd[i] * stall + bend * i;
      const teeth = 8 + i * 4;
      ctx.beginPath();
      for (let s = 0; s <= teeth * 2; s++) {
        const ta = (s / (teeth * 2)) * TAU + a;
        const rr = L * (s % 2 ? 0.86 : 1);
        const x = gx + Math.cos(ta) * rr;
        const y = gy + Math.sin(ta) * rr;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = alpha(INKS[i % 3], 0.25 + 0.35 * heat);
      ctx.lineWidth = Math.max(0.5, unit * 0.003);
      ctx.stroke();
      // the arm out to the next gear's hub
      const nx = gx + Math.cos(a) * L;
      const ny = gy + Math.sin(a) * L + sag * 0.3 * i;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = alpha(WHT, 0.6);
      ctx.stroke();
      gx = nx;
      gy = ny;
    }
    // the pen tip: a blob that pulses on the kick
    ctx.fillStyle = PNK;
    ctx.beginPath();
    ctx.arc(gx, gy, unit * (0.012 + 0.02 * f.kick), 0, TAU);
    ctx.fill();

    // the verdict orbits outside, letters jittering more as it heats
    if (unit > 70) {
      const ring = unit * (0.44 + 0.03 * f.wob);
      const n = VERDICT.length;
      const size = Math.max(6, unit * 0.045);
      ctx.font = `700 ${size}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - snapped * 0.4; // only moves at 3 fps
        const j = heat * unit * 0.02 * (hash(i + Math.floor(f.t * 3) * 7) - 0.5);
        const drop = tired * size * hash(i * 13) * 1.5; // letters slumping
        ctx.save();
        ctx.translate(cx + Math.cos(a) * ring * (w / unit) * 0.95 + j, cy + Math.sin(a) * ring + j + drop);
        ctx.rotate(a + Math.PI / 2 + f.wob * 0.4 * Math.sin(i));
        ctx.fillStyle = alpha(i % 2 ? VIO : WHT, 0.55 + 0.45 * f.kick);
        ctx.fillText(VERDICT[i], 0, 0);
        ctx.restore();
      }
      // the folder it all lives in, and the frame rate it is stuck at
      const small = Math.max(6, unit * 0.032);
      ctx.font = `${small}px ${MONO}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(PNK, 0.8);
      ctx.fillText("~/VIBESLOP/", small * 0.8, small * 0.8);
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = alpha(WHT, 0.5 + 0.5 * (Math.floor(f.t * 3) % 2));
      const tag = tired > 0.5 ? "ON BREAK" : heat > 0.7 ? "MEGA COOKING" : "VIBE CODING";
      ctx.fillText(`${tag} 3FPS`, w - small * 0.8, h - small * 0.8);
    }
    ctx.restore();
  },
};

export default cell;
