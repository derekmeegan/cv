import { type Cell, MONO, alpha, clamp, hash, lerp, noise, rng, smooth } from "../kit";

// The conductor and the hundred. One baton at the bottom, five rows of
// players fanned above it, wired row to row. Every player copies the baton
// exactly, mistakes included, only each a little late: so every cue goes
// through the pit as a ripple, and at full heat the ripple is all there is.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";

const ROWS = [10, 15, 20, 25, 30]; // a hundred players
const ORDERS = ["SWARM HARDER", "MAKE NO MISTAKES", "LET HIM COOK", "MEGA COOK", "SWARM IT HARD", "IS IT FIXED"];

// A player: its seat (shares of the box), who it takes orders from (-1 is
// the conductor), how many beats behind the baton it is, and its glow.
interface Player { u: number; v: number; parent: number; kids: number[]; lag: number; lit: number }
// A message part-way (p, 0..1) along an edge; `back` is a reply going home.
interface Msg { from: number; to: number; p: number; back: boolean; speed: number }

let players: Player[] = [];
let msgs: Msg[] = [];
let lastStep = -1;
const dice = rng(70);
const px: number[] = [];
const py: number[] = [];

// Seat the orchestra: arcs fanning up and out from the podium.
function seat() {
  let first = 0;
  ROWS.forEach((n, r) => {
    const prevN = r ? ROWS[r - 1] : 0;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * lerp(1.07, 1.93, (i + 0.5) / n);
      const far = 0.25 + r * 0.155;
      const parent = r ? first - prevN + Math.min(prevN - 1, Math.floor((i / n) * prevN)) : -1;
      const id = players.length;
      const lag = 0.12 + r * 0.16 + hash(id * 7 + 1) * 0.5;
      players.push({ u: 0.5 + Math.cos(a) * far * 0.56, v: 0.9 + Math.sin(a) * far * 0.93, parent, kids: [], lag, lit: 0 });
      if (parent >= 0) players[parent].kids.push(id);
    }
    first += n;
  });
}

// Where the baton points at a given beat. Each bar gets its own figure.
function baton(beat: number, heat: number) {
  const bar = Math.floor(beat / 4);
  const swing = 0.35 + 0.5 * hash(bar * 13 + 70) + 0.5 * heat;
  const figure = Math.sin(beat * Math.PI) * swing + Math.sin(beat * Math.PI * 0.5 + bar) * 0.25;
  const fit = (noise(beat * 3.1, bar * 0.37) - 0.5) * 4.2 * heat * heat;
  return -Math.PI / 2 + figure + fit;
}

const cell: Cell = {
  title: "A Hundred Players, One Baton",
  note: "The CONDUCTOR cues an orchestra of sub-agents; all obey exactly, each a little late.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat, dt } = f;
    const unit = Math.min(w, h);
    if (!players.length) seat();
    const bar = Math.floor(beat / 4);
    const cx = w * 0.5;
    const cy = h * 0.9;

    ctx.save();
    // At full heat the whole pit smears outward from the podium.
    if (heat > 0.6) {
      const z = 1 + 0.03 * smooth(0.6, 1, heat) * (0.4 + kick);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(ctx.canvas, cx - cx * z, cy - cy * z, w * z, h * z);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = alpha(DARK, lerp(0.6, 0.2, heat));
    ctx.fillRect(0, 0, w, h);

    // Seats in pixels: steady when quiet, swaying and shaking when not.
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const shake = heat * heat * unit * 0.03;
      const sway = Math.sin(beat * 0.5 * Math.PI - p.lag * 3) * wob * heat * w * 0.012;
      px[i] = p.u * w + sway + (noise(i * 0.7, f.t * 3) - 0.5) * shake;
      py[i] = p.v * h + (noise(i * 0.7 + 40, f.t * 3) - 0.5) * shake - p.lit * kick * unit * 0.01;
      p.lit = Math.max(0, p.lit - dt * 2.5);
    }
    const ex = (i: number) => (i < 0 ? cx : px[i]);
    const ey = (i: number) => (i < 0 ? cy : py[i]);

    // The baton gives a cue: once a beat when calm, four times when not.
    const div = heat < 0.3 ? 1 : heat < 0.7 ? 2 : 4;
    const step = Math.floor(beat * div);
    const room = Math.round(20 + 200 * heat);
    if (step !== lastStep) {
      lastStep = step;
      const cues = 1 + Math.round(heat * 9);
      const section = Math.floor(hash(bar * 31 + step) * ROWS[0]);
      for (let k = 0; k < cues && msgs.length < room; k++)
        msgs.push({ from: -1, to: (section + k) % ROWS[0], p: 0, back: false, speed: 0.7 + dice() * 0.6 });
    }

    // Orders travel outward; at heat everyone passes them on and reports back.
    const next: Msg[] = [];
    for (const m of msgs) {
      m.p += dt * m.speed * (1.5 + 3.5 * heat);
      if (m.p < 1) {
        next.push(m);
        continue;
      }
      if (m.back) {
        if (m.to >= 0 && next.length < room)
          next.push({ from: m.to, to: players[m.to].parent, p: 0, back: true, speed: m.speed });
        continue;
      }
      const got = players[m.to];
      got.lit = 1;
      for (const kid of got.kids)
        if (dice() < 0.3 + 0.7 * heat && next.length < room)
          next.push({ from: m.to, to: kid, p: 0, back: false, speed: 0.7 + dice() * 0.6 });
      if (dice() < heat * 0.35 && next.length < room)
        next.push({ from: m.to, to: got.parent, p: 0, back: true, speed: 1 });
    }
    msgs = next;

    // The wiring: podium to front row, row to row, and along each desk.
    ctx.lineWidth = Math.max(0.5, unit * 0.0022);
    ctx.strokeStyle = alpha(LIME, 0.07 + 0.2 * heat + 0.08 * kick * heat);
    ctx.beginPath();
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      ctx.moveTo(ex(p.parent), ey(p.parent));
      ctx.lineTo(px[i], py[i]);
      if (i && players[i - 1].lag - p.lag < 0.4 && Math.abs(players[i - 1].v - p.v) < 0.2 && p.u > players[i - 1].u) {
        ctx.moveTo(px[i - 1], py[i - 1]);
        ctx.lineTo(px[i], py[i]);
      }
    }
    ctx.stroke();

    // Messages: orders out in cyan, replies home in pink, as short streaks.
    for (const back of [false, true]) {
      ctx.strokeStyle = back ? PINK : CYAN;
      ctx.lineWidth = Math.max(1, unit * (0.006 + 0.006 * heat));
      ctx.beginPath();
      for (const m of msgs) {
        if (m.back !== back) continue;
        const a = clamp(m.p - 0.22);
        const x0 = ex(m.from), y0 = ey(m.from), x1 = ex(m.to), y1 = ey(m.to);
        ctx.moveTo(lerp(x0, x1, a), lerp(y0, y1, a));
        ctx.lineTo(lerp(x0, x1, m.p), lerp(y0, y1, m.p));
      }
      ctx.stroke();
    }

    // Every player's bow copies the baton, late by its own lag.
    const bow = unit * (0.022 + 0.04 * heat);
    ctx.strokeStyle = alpha(LIME, 0.35 + 0.5 * heat);
    ctx.lineWidth = Math.max(0.6, unit * 0.003);
    ctx.beginPath();
    for (let i = 0; i < players.length; i++) {
      const a = baton(beat - players[i].lag, heat);
      ctx.moveTo(px[i], py[i]);
      ctx.lineTo(px[i] + Math.cos(a) * bow, py[i] + Math.sin(a) * bow);
    }
    ctx.stroke();

    // The players: small blocks at rest, big bright ones when an order lands.
    const s = Math.max(1.2, unit * 0.011);
    ctx.fillStyle = alpha(LIME, 0.45 + 0.4 * heat);
    ctx.beginPath();
    for (let i = 0; i < players.length; i++) ctx.rect(px[i] - s / 2, py[i] - s / 2, s, s);
    ctx.fill();
    ctx.fillStyle = heat > 0.85 && kick > 0.6 ? PINK : CYAN;
    ctx.beginPath();
    for (let i = 0; i < players.length; i++) {
      const g = s * (1 + 2.2 * heat) * players[i].lit;
      if (g > 0.3) ctx.rect(px[i] - g / 2, py[i] - g / 2, g, g);
    }
    ctx.fill();

    // The order of the bar, stamped across the pit once things get loud.
    if (unit > 110 && heat > 0.45) {
      const word = ORDERS[Math.floor(hash(bar * 5 + 3) * ORDERS.length)];
      const size = Math.min(h * 0.16, (w * 0.9) / (word.length * 0.62));
      ctx.font = `800 ${size * (1 + 0.05 * kick)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(hash(bar) > 0.5 ? PINK : CYAN, smooth(0.45, 1, heat) * (0.12 + 0.3 * kick));
      ctx.fillText(word, cx + (wob - 0.5) * heat * w * 0.03, h * 0.14);
    }

    // The conductor: a wedge on a podium, and the one baton.
    const a = baton(beat, heat);
    const len = unit * (0.2 + 0.1 * heat + 0.05 * kick);
    const body = unit * 0.05;
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.moveTo(cx - body, h);
    ctx.lineTo(cx, cy - body * 0.6);
    ctx.lineTo(cx + body, h);
    ctx.fill();
    ctx.strokeStyle = LIME;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.5, unit * (0.012 + 0.012 * kick));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
    ctx.fillStyle = CYAN;
    const tip = unit * (0.014 + 0.02 * kick);
    ctx.fillRect(cx + Math.cos(a) * len - tip / 2, cy + Math.sin(a) * len - tip / 2, tip, tip);
    ctx.restore();
  },
};

export default cell;
