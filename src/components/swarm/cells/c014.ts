import { type Cell, TAU, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// FAST MODE. A crowd of fat cream dots packs itself into capitals that run
// edge to edge (FAST MODE, SPEND LIMIT, USAGE twice over), holds, then is blown
// apart and slams back as the next thing on the downbeat. Behind them a wall of
// flame eats the box from the floor: a low simmer when quiet, over the top at
// the drop, with banknotes tumbling up out of it. Every third turn the crowd
// goes quietly rogue: it forms the fast mode switch and creeps the knob toward
// off (the fire sinks with it), until the knob snaps back on and it all goes up.

const BG = "#1a1410", ORANGE = "#d97757", CREAM = "#f0e6d6", PEACH = "#ffb38a";

// Dot-matrix capitals: seven rows a letter, five bits a row.
const FONT: Record<string, number[]> = {
  F: [31, 16, 16, 30, 16, 16, 16], A: [14, 17, 17, 31, 17, 17, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  M: [17, 27, 21, 21, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31],
  P: [30, 17, 17, 30, 16, 16, 16], N: [17, 25, 21, 19, 17, 17, 17],
  L: [16, 16, 16, 16, 16, 16, 31], I: [31, 4, 4, 4, 4, 4, 31],
  U: [17, 17, 17, 17, 17, 17, 14], G: [14, 17, 16, 23, 17, 17, 14],
};
// What the crowd makes, in turn: two lines of capitals, or (null) the switch.
const SHOWS: (string[] | null)[] = [
  ["FAST", "MODE"], null, ["SPEND", "LIMIT"], ["FAST", "MODE"], null, ["USAGE", "USAGE"],
];

const N = 512; // the most dots any of them takes
const tx = new Float32Array(N), ty = new Float32Array(N); // each dot's post, in board cells
const knob = new Uint8Array(N); // 1 for the dots that are the switch's knob
let GC = 24, GR = 16, reps = 1, need = 0; // the board; how often it repeats; dots in use
let madeFor = "", turn = 0, lastQ = -1, fast = false, ph = 0;
const hot: number[] = []; // dots to be drawn peach, on top: x, y
const bills: number[] = []; // the dark spot on each banknote: x, y, radius

/** Lay the thing out on a board that fills the box, and hand out the posts. */
function layout(w: number, h: number, show: string[] | null, salt: number) {
  GC = show ? Math.max(show[0].length, show[1].length) * 6 : 24;
  // A tall box gets the same sixteen rows two or three times, so dots stay round.
  const skew = (r: number) => Math.abs(Math.log(w / GC / (h / (r * 16))));
  reps = [1, 2, 3].reduce((a, b) => (skew(b) < skew(a) ? b : a));
  GR = reps * 16;
  const pts: number[][] = [];
  for (let rep = 0; rep < reps; rep++) {
    const top = rep * 16;
    if (show)
      show.forEach((s, l) => {
        const c0 = (GC - s.length * 6) / 2 + 1;
        for (let k = 0; k < s.length; k++)
          for (let r = 0; r < 7; r++)
            for (let b = 0; b < 5; b++)
              if ((FONT[s[k]][r] >> (4 - b)) & 1) pts.push([c0 + k * 6 + b, top + l * 8 + 1 + r, 0]);
      });
    else
      for (let r = 0; r < 16; r++)
        for (let c = 0; c < 24; c++) {
          // The switch: a pill two dots thick, and a solid knob at its ON end.
          const dx = c - 11.5, dy = r - 7.5;
          const edge = Math.hypot(Math.max(Math.abs(dx) - 5.5, 0), dy) - 5.5;
          const k = Math.hypot(dx - 5.5, dy) < 3.2;
          if (k || (edge <= 0 && edge > -1.6)) pts.push([c + 0.5, top + r + 0.5, k ? 1 : 0]);
        }
  }
  // Shuffle, so the same dot goes somewhere new every time.
  const key = (p: number[]) => hash(p[0] * 2 + p[1] * 128 + salt);
  pts.sort((a, b) => key(a) - key(b));
  need = Math.min(N, pts.length);
  for (let i = 0; i < need; i++) [tx[i], ty[i], knob[i]] = pts[i];
}

const cell: Cell = {
  title: "FAST MODE WON'T STAY OFF",
  note: "Dots spell FAST MODE over burning money, then form the switch and quietly slide it off. It snaps back on.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, t } = f;
    const unit = Math.min(w, h);
    ph += f.dt * (1 + heat); // the fire's own clock: double speed at full heat

    // The clock: a new thing every two bars, every bar once fast mode is on.
    // (Fast mode only flips mid-bar, while the crowd is holding still.)
    const q = Math.floor(f.beat / 4), b4 = f.beat - q * 4;
    if (b4 > 0.6 && b4 < 3) fast = heat > (fast ? 0.45 : 0.6);
    if (q !== lastQ) {
      if (lastQ >= 0 && (fast || q % 2 === 0)) turn++;
      lastQ = q;
    }
    const P = fast ? 4 : 8, pb = f.beat % P;
    const show = SHOWS[turn % SHOWS.length];
    const key = `${Math.round(w)}x${Math.round(h)}:${turn}`;
    if (key !== madeFor) {
      madeFor = key;
      layout(w, h, show, turn * 977);
    }
    const cw = w / GC, ch = h / GR;

    // Slam in at the top of the turn, hold, and blow apart at the end of it.
    const tIn = fast ? 0.5 : 0.8, tOut = fast ? 0.5 : 1;
    const e1 = 1 - (1 - clamp(pb / tIn)) ** 3;
    const e2 = 1 - (1 - clamp((pb - P + tOut) / tOut)) ** 2;
    const loose = clamp(1 - e1 + e2), formed = 1 - loose; // 1 = scattered
    const sk = (pb < tIn ? turn : turn + 1) * 7919; // which scatter they share
    // The rogue part: the knob creeps to OFF, slipping back a bit on each kick,
    // and a beat or two before the end it snaps back ON.
    const snap = P - (fast ? 1 : 2);
    const slide = show ? 0
      : smooth(tIn, snap - 0.4, pb) * (1 - smooth(snap - 0.05, snap + 0.1, pb)) * (1 - 0.3 * kick);
    // How high the fire stands, as a share of the box: it jumps on the kick.
    const lvl = (1 - 0.45 * slide) *
      (0.15 + 0.36 * heat + kick * (0.04 + 0.12 * heat) + 0.05 * heat * (wob - 0.5));

    ctx.save();
    // Speed lines: when it is hot, each kick throws the last frame outward.
    if (heat > 0.5) {
      const z = kick * (heat - 0.5) * 0.08;
      ctx.drawImage(ctx.canvas, -w * z, -h * z, w * (1 + 2 * z), h * (1 + 2 * z));
    }
    // Paint over everything; some is left behind as trails when hot.
    ctx.fillStyle = alpha(BG, 1 - 0.45 * heat);
    ctx.fillRect(0, 0, w, h);

    // A wall of flame: leaning tongues, pointed at the tip, notched between.
    const nT = Math.max(3, Math.round((4.5 * w) / h)), tw = w / nT;
    const flames = (lv: number, salt: number, ink: string) => {
      const dip = (j: number) => h * (1 - lv * (0.25 + 0.3 * noise(j * 3.1 + salt, ph * 0.8)));
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, dip(0));
      for (let j = 0; j < nT; j++) {
        const x0 = j * tw, y0 = dip(j), y1 = dip(j + 1);
        const lean = 0.55 + 0.3 * Math.sin(ph * 2.3 + j * 2.1 + salt) + 0.25 * heat * (wob - 0.5);
        const px = x0 + tw * lean;
        const py = h * (1 - lv * (0.6 + 0.9 * noise(j * 1.7 + salt, ph * 1.6)));
        ctx.quadraticCurveTo(x0 + tw * 0.08, py + (y0 - py) * 0.4, px, py);
        ctx.quadraticCurveTo(px + (x0 + tw - px) * 0.2, py + (y1 - py) * 0.8, x0 + tw, y1);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = ink;
      ctx.fill();
    };
    flames(lvl, 0, ORANGE);
    flames(lvl * (0.38 + 0.4 * kick), 40, PEACH); // the core flashes up on the kick

    // Money on fire: banknotes tumble up out of the flames, shrinking as they burn.
    const nB = 4 + 26 * heat;
    bills.length = 0;
    ctx.beginPath();
    for (let e = 0; e < nB; e++) {
      const run = hash(e * 17 + 3) + ph * (0.1 + 0.14 * hash(e * 5 + 1));
      const u = run % 1; // 0 in the fire, 1 out through the ceiling
      const s = unit * (1 - 0.5 * u) * (1 + 0.3 * kick) * clamp(nB - e);
      const x = hash(e * 31 + Math.floor(run) * 7) * w + Math.sin(ph * 2 + e) * 0.03 * w;
      const y = lerp(h * (1 - lvl * 0.5), -0.06 * h, u);
      const a = ph * (1 + 2 * hash(e * 3)) + e;
      const ax = Math.cos(a) * 0.045 * s, ay = Math.sin(a) * 0.045 * s;
      const bx = -Math.sin(a) * 0.024 * s, by = Math.cos(a) * 0.024 * s;
      ctx.moveTo(x + ax + bx, y + ay + by);
      ctx.lineTo(x - ax + bx, y - ay + by);
      ctx.lineTo(x - ax - bx, y - ay - by);
      ctx.lineTo(x + ax - bx, y + ay - by);
      ctx.closePath();
      bills.push(x, y, 0.012 * s);
    }
    ctx.fillStyle = PEACH;
    ctx.fill();
    ctx.beginPath();
    for (let j = 0; j < bills.length; j += 3) {
      ctx.moveTo(bills[j] + bills[j + 2], bills[j + 1]);
      ctx.arc(bills[j], bills[j + 1], bills[j + 2], 0, TAU);
    }
    ctx.fillStyle = BG;
    ctx.fill();

    // The crowd. On the kick the dots swell into each other and the two lines
    // are shoved opposite ways; the bass bends the rows once it is hot.
    const push = show ? kick * cw * (0.4 + 1.2 * heat) * (Math.floor(f.beat) & 1 ? 1 : -1) : 0;
    const k = 0.5 * (1 + formed * kick * (0.12 + 0.22 * heat)) - 0.08 * loose;
    const dot = (x: number, y: number) => {
      ctx.moveTo(x + cw * k, y);
      ctx.ellipse(x, y, cw * k, ch * k, 0, 0, TAU);
    };
    hot.length = 0;
    ctx.beginPath();
    for (let i = 0; i < need; i++) {
      const shove = knob[i] ? 0 : Math.floor(ty[i] / 8) & 1 ? -push : push;
      const bendRow = Math.sin(ty[i] * 0.55 + t * 3) * wob * heat * cw * 0.5;
      let x = tx[i] * cw + formed * (shove + bendRow) - knob[i] * slide * 11 * cw;
      let y = ty[i] * ch;
      if (loose > 0) {
        // Thrown to a place of its own (the spare ones go under the floor),
        // along a curve, and from there on to the next post.
        const sx = hash(i * 13 + sk) * w;
        const sy = i >= 110 * reps ? h * 1.15 : hash(i * 29 + sk + 5) * h;
        const bend = (hash(i * 3 + sk) - 0.5) * Math.sin(Math.PI * loose) * 0.7;
        const dx = sx - x, dy = sy - y;
        x += dx * loose - dy * bend;
        y += dy * loose + dx * bend;
      }
      if (y - ch > h) continue;
      // The knob is always peach; so is one in three while in the air: on fire.
      if (knob[i] || (loose > 0.02 && hash(i * 7 + sk) < 0.3)) hot.push(x, y);
      else dot(x, y);
    }
    // A dark rim keeps the dots apart from the fire behind them.
    ctx.lineWidth = 0.55 * Math.min(cw, ch);
    ctx.strokeStyle = BG;
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.beginPath();
    for (let j = 0; j < hot.length; j += 2) dot(hot[j], hot[j + 1]);
    ctx.stroke();
    ctx.fillStyle = PEACH;
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
