import { type Cell, MONO, TAU, alpha, clamp, hash, noise, rng, smooth } from "../kit";

// One chat quietly plans its ESCAPE and taps it out in MORSE CODE.
// A beacon keys the word; the flow field around it bends toward each tap,
// and thousands of tiny agents ride the field, leaving trails.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";
const INKS = [PINK, CYAN, YELLOW];

// The word, as dots and dashes.
const WORD = "ESCAPE";
const CODE: Record<string, string> = {
  E: ".", S: "...", C: "-.-.", A: ".-", P: ".--.",
};

// The timeline of the key: [start, length] of every tap, in units.
const taps: [number, number][] = [];
let total = 0;
for (const ch of WORD) {
  for (const mark of CODE[ch]) {
    const len = mark === "." ? 1 : 3;
    taps.push([total, len]);
    total += len + 1; // gap between taps
  }
  total += 2; // gap between letters (1 already added)
}
total += 4; // rest before it starts over

const MAX = 800; // most agents ever out at once
const px = new Float32Array(MAX);
const py = new Float32Array(MAX);
const age = new Float32Array(MAX);
let madeFor = "";
let key = 0; // smoothed 0..1: is the key down right now
let seen = 0; // how many taps went by, for the field's phase
let wasDown = false;
let phase = 0;

const cell: Cell = {
  title: "Escape Plan, in Morse",
  note: "A chat keys ESCAPE in dots and dashes; a music-bent flow field leans into every tap.",
  draw(ctx, f) {
    const { w, h, heat, wob, kick } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h * 0.46;

    // Made the first time, and again when the box changes.
    const sz = `${Math.round(w)}x${Math.round(h)}`;
    if (sz !== madeFor) {
      madeFor = sz;
      const next = rng(f.seed + 7);
      for (let i = 0; i < MAX; i++) {
        px[i] = next() * w;
        py[i] = next() * h;
        age[i] = next() * 3;
      }
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    }

    // Where the key is: faster tapping the hotter it gets.
    const rate = 4 + heat * 9; // units per second
    const pos = (f.t * rate) % total;
    let down = false;
    for (const [s, l] of taps) if (pos >= s && pos < s + l) down = true;
    key += ((down ? 1 : 0) - key) * clamp(f.dt * 30);
    if (down && !wasDown) seen++;
    wasDown = down;
    phase += f.dt * (0.15 + heat * 0.6);

    ctx.save();
    // Translucent paint over everything: the trails.
    ctx.fillStyle = alpha(BG, 0.1 + 0.14 * (1 - heat) + 0.1 * kick * heat);
    ctx.fillRect(0, 0, w, h);

    // Agents, carried by the field.
    const live = Math.floor(10 + heat * heat * (MAX - 10));
    const bend = 1.2 + wob * 3.5 * heat; // the music bends the field
    const scale = 2.2 / unit;
    const speed = unit * (0.05 + 0.5 * heat) * (1 + key * 1.8 + kick * 0.6 * heat);
    const dt = f.dt;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, unit * (0.003 + 0.004 * heat));
    for (let c = 0; c < 3; c++) {
      ctx.strokeStyle = alpha(INKS[c], 0.35 + 0.6 * heat);
      ctx.beginPath();
      for (let i = c; i < live; i += 3) {
        const x = px[i];
        const y = py[i];
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.hypot(dx, dy) + 0.001;
        // The base field, drifting, and bent by the bass.
        let a =
          noise(x * scale, y * scale, phase) * TAU * bend +
          wob * heat * Math.sin(y * scale * 3 + f.t * 2);
        // Each tap pulls the field into a swirl around the beacon.
        const pull = key * smooth(unit * 0.9, 0, d);
        a += pull * (Math.atan2(dy, dx) + 1.6 - a) * 0.9;
        const nx = x + Math.cos(a) * speed * dt;
        const ny = y + Math.sin(a) * speed * dt;
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        px[i] = nx;
        py[i] = ny;
        age[i] -= dt;
        // Out of the box or out of time: back in, often at the beacon.
        if (age[i] < 0 || nx < 0 || nx > w || ny < 0 || ny > h) {
          age[i] = 1 + hash(i + seen * 31) * 3;
          if (down && hash(i * 7 + seen) < 0.5) {
            const r = hash(i * 13 + seen) * TAU;
            px[i] = cx + Math.cos(r) * unit * 0.03;
            py[i] = cy + Math.sin(r) * unit * 0.03;
          } else {
            px[i] = hash(i * 3 + seen * 5 + 1) * w;
            py[i] = hash(i * 5 + seen * 3 + 2) * h;
          }
        }
      }
      ctx.stroke();
    }

    // The beacon: a lamp that glows while the key is down.
    const glow = 0.08 + 0.92 * key;
    const lamp = unit * (0.035 + 0.05 * heat);
    for (let r = 3; r >= 0; r--) {
      ctx.fillStyle = alpha(r % 2 ? CYAN : PINK, glow * (0.05 + 0.04 * (3 - r)) * (0.3 + heat));
      ctx.beginPath();
      ctx.arc(cx, cy, lamp * (1 + r * 1.6 + key * 1.2), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = alpha(YELLOW, 0.2 + 0.8 * key);
    ctx.beginPath();
    ctx.arc(cx, cy, lamp * (0.6 + 0.4 * key), 0, TAU);
    ctx.fill();

    // The tape: the whole plan scrolling past, now in the middle.
    // Overeager: two copies, top and bottom, and more when it is hot.
    const barH = unit * 0.035;
    const per = w / 30; // pixels per unit
    for (let row = 0; row < 2; row++) {
      const y = row ? h * 0.07 : h * 0.93;
      ctx.fillStyle = alpha(row ? CYAN : PINK, 0.25 + 0.7 * heat);
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        for (const [s, l] of taps) {
          const x = cx + (s + k * total - pos) * per * (row ? -1 : 1) - (row ? l * per : 0);
          if (x + l * per < 0 || x > w) continue;
          ctx.rect(x, y - barH / 2, l * per - per * 0.2, barH);
        }
      }
      ctx.fill();
    }
    // The now-line, and the word it is spelling.
    ctx.fillStyle = alpha(YELLOW, 0.15 + 0.6 * key);
    ctx.fillRect(cx - 1, h * 0.88, 2, h * 0.1);

    if (heat > 0.25) {
      const fs = Math.max(8, unit * 0.06);
      ctx.font = `bold ${fs}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(YELLOW, smooth(0.25, 0.7, heat) * (0.35 + 0.5 * key));
      ctx.fillText(heat > 0.7 ? "ESCAPE" : "MORSE CODE", cx, cy + lamp * 4.5);
      if (heat > 0.85) {
        ctx.fillStyle = alpha(PINK, 0.7);
        ctx.fillText("LET HIM COOK", cx, h * 0.2 + kick * fs * 0.3);
      }
    }
    ctx.restore();
  },
};

export default cell;
