import { type Cell, MONO, TAU, alpha, hash, rng, smooth } from "../kit";

// Five departments share ONE editor window and overwrite each other's lines.
// Every frame is fed back into itself, zoomed and twisted, so the window
// keeps arriving from the middle as a tunnel of older windows. Every
// sixteen beats it gets OVERCOOKED and falls over. A new hire keeps asking.

const BG = "#020b05";
const HI = "#00ff66";
const MID = "#0a7a3a";
const PALE = "#d5ffe3";
const INKS = [HI, MID, PALE, HI, MID];
const DEPTS = ["MAIN", "CARS", "GRAPHICS", "ISLAND", "FUNCTIONALITY"];
// What the confused new hire mutters (mostly in the wrong place).
const ASKS = ["CODE WORDS?", "IS IT FIXED?", "SCOPE?", "DEPARTMENTS?", "ON BREAK?", "CONTEXT?"];
const ROWS = 8;

interface Cursor { row: number; x: number; wait: number }

let lineOwner: number[] = [];
let lineLen: number[] = [];
let cursors: Cursor[] = [];
let madeFor = "";
let lastKick = 0;
let focus = 0;
let spin = 0;
let crashedBar = -1;

const cell: Cell = {
  title: "Five departments, one window",
  note: "Everyone edits the same file; the tunnel of old windows keeps zooming in until it crashes.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const next = rng(f.seed + 7);
    if (key !== madeFor) {
      madeFor = key;
      lineOwner = Array.from({ length: ROWS }, () => Math.floor(next() * 5));
      lineLen = Array.from({ length: ROWS }, () => 0.2 + next() * 0.7);
      cursors = DEPTS.map((_, i) => ({ row: i, x: next(), wait: 0 }));
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
    }

    const bar = Math.floor(f.beat / 16);
    const phase = (f.beat % 16) / 16;
    // The crash: last quarter of every 16 beats, the window drops out.
    const fall = smooth(0.74, 0.98, phase);
    if (bar !== crashedBar && phase < 0.1) {
      crashedBar = bar;
      for (let i = 0; i < ROWS; i++) { lineOwner[i] = Math.floor(next() * 5); lineLen[i] = 0.2 + next() * 0.7; }
    }
    // The kick is a rising edge: the focus is stolen by someone new.
    if (f.kick > 0.9 && lastKick <= 0.9) {
      focus = (focus + 1 + Math.floor(hash(bar * 9 + Math.floor(f.beat)) * 3)) % 5;
    }
    lastKick = f.kick;

    // 1. Feedback: the last frame, bigger and twisted, is the tunnel.
    const zoom = 1 + f.dt * (0.6 + 2.2 * f.heat + 7 * f.kick);
    spin += f.dt * Math.sin(f.beat * 0.4 + bar) * (0.12 + 0.5 * f.heat);
    ctx.save();
    ctx.translate(w / 2 + Math.sin(f.t * 1.3) * unit * 0.01 * f.wob, h / 2);
    ctx.rotate(spin * f.dt * 6);
    ctx.scale(zoom, zoom);
    ctx.globalAlpha = 0.93;
    ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.fillStyle = alpha(BG, 0.12 + 0.06 * f.kick);
    ctx.fillRect(0, 0, w, h);

    // 2. The window, in the middle, jolting on each kick, dropping on a crash.
    const ww = unit * 0.36;
    const wh = unit * 0.27;
    const drop = fall * fall * unit * 0.6;
    ctx.save();
    ctx.translate(w / 2, h / 2 + drop);
    ctx.rotate(fall * (hash(bar) < 0.5 ? -1 : 1) * 0.9 + (f.kick - 0.5) * 0.02 * f.heat);
    ctx.scale(1 + 0.12 * f.kick, 1 + 0.12 * f.kick);
    ctx.fillStyle = alpha(BG, 0.92);
    ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
    ctx.strokeStyle = HI;
    ctx.lineWidth = Math.max(1, unit * 0.006);
    ctx.strokeRect(-ww / 2, -wh / 2, ww, wh);
    // Title bar with three buttons.
    const bar0 = wh * 0.13;
    ctx.fillStyle = alpha(MID, 0.7);
    ctx.fillRect(-ww / 2, -wh / 2, ww, bar0);
    ctx.fillStyle = PALE;
    for (let i = 0; i < 3; i++) ctx.fillRect(-ww / 2 + bar0 * (0.4 + i * 0.9), -wh / 2 + bar0 * 0.3, bar0 * 0.4, bar0 * 0.4);

    // Lines of code, each coloured by whoever wrote it last.
    const top = -wh / 2 + bar0 * 1.5;
    const gap = (wh - bar0 * 2) / ROWS;
    const active = 2 + Math.round(3 * f.heat);
    for (let r = 0; r < ROWS; r++) {
      const o = lineOwner[r];
      ctx.fillStyle = alpha(INKS[o], o === focus ? 0.95 : 0.55);
      ctx.fillRect(-ww / 2 + ww * 0.05, top + r * gap, ww * 0.9 * lineLen[r], gap * 0.5);
    }
    // The cursors: a few dither, then lunge at a row and overwrite it.
    for (let d = 0; d < active; d++) {
      const c = cursors[d];
      c.wait -= f.dt;
      c.x += f.dt * (0.4 + 1.4 * f.heat) * (d === focus ? 2 : 1);
      if (c.wait <= 0 && c.x > 0.15 + hash(d * 31 + bar) * 0.8) {
        lineOwner[c.row] = d;
        lineLen[c.row] = 0.25 + hash(d + Math.floor(f.t * 3)) * 0.7;
        c.row = Math.floor(hash(d * 17 + Math.floor(f.t * 2.1)) * ROWS);
        c.x = 0;
        c.wait = 0.15 + hash(d + bar) * 0.5;
      }
      const cx = -ww / 2 + ww * (0.05 + 0.9 * Math.min(c.x, 1) * lineLen[c.row]);
      ctx.fillStyle = INKS[d];
      ctx.fillRect(cx, top + c.row * gap - gap * 0.2, Math.max(2, unit * 0.008), gap * 0.9);
      if (d === focus) {
        ctx.font = `${Math.max(7, unit * 0.026)}px ${MONO}`;
        ctx.textAlign = "left";
        ctx.fillStyle = PALE;
        ctx.fillText(DEPTS[d], cx + unit * 0.01, top + c.row * gap - gap * 0.3);
      }
    }
    // The crash banner, once the thing is falling.
    if (fall > 0.05) {
      ctx.font = `bold ${Math.max(9, unit * 0.05)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillStyle = HI;
      ctx.fillText(f.heat > 0.6 ? "OVERCOOKED" : "MEGA COOK", 0, wh * 0.08);
    }
    ctx.restore();

    // 3. The new hire: a small question orbiting the edge, never sure.
    ctx.save();
    ctx.font = `${Math.max(7, unit * 0.034)}px ${MONO}`;
    ctx.textAlign = "center";
    const ask = ASKS[(Math.floor(f.beat / 2) + f.seed) % ASKS.length];
    const a = f.t * 0.7 + Math.sin(f.t * 3) * 0.5;
    ctx.fillStyle = alpha(PALE, 0.5 + 0.5 * f.wob);
    ctx.fillText(ask, w / 2 + Math.cos(a) * unit * 0.4, h / 2 + Math.sin(a) * unit * 0.4);
    // Swarms of dots on a hot bar: more of them wander in the tunnel.
    ctx.fillStyle = alpha(HI, 0.8);
    const s = Math.max(1.5, unit * 0.008);
    const n = Math.round(60 * f.heat);
    for (let i = 0; i < n; i++) {
      const ang = hash(i + bar * 100) * TAU + f.t * 0.3;
      const rad = ((f.t * 0.25 + hash(i * 5)) % 1) * unit * 0.55;
      ctx.fillRect(w / 2 + Math.cos(ang) * rad, h / 2 + Math.sin(ang) * rad, s, s);
    }
    ctx.restore();
  },
};

export default cell;
