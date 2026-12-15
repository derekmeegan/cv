import { type Cell, type Frame, MONO, alpha, clamp, lerp } from "../kit";

// SUB-AGENTS OUT THE WAZOO, as a screen inside a screen inside a screen.
// Every frame the last picture is shrunk into an inner screen (feedback)
// and a fresh rim is painted round it: green frame, pale name plate, dark
// lane of runway lights. Each agent holds the next, with no floor, and
// every name plate shows one of the swarm's terms or the new hire's eyes.
// Coverage: the rim is half the box and about 55% of it is bright, and the
// picture repeats inward, so about half the box is bright at any heat.

const BG = "#020b05";
const HI = "#00ff66";
const MID = "#0a7a3a";
const PALE = "#d5ffe3";

// The plate's words, mostly questions: long ones for boxes 1.3:1 or wider, short ones otherwise.
const LONG = ["SUB-AGENTS?", "CODE WORDS?", "OUT THE WAZOO", "SWARM IT?", "IS IT FIXED?", "CONTEXT?", "USE GIT?", "ON BREAK?"];
const SHORT = ["MAIN?", "SWARM?", "SCOPE?", "USAGE?", "AURA?", "CARS?"];

/** One rim: where the inner screen sits, and how the rim round it is dressed. */
interface Rim {
  w: number;
  h: number;
  // The inner screen: its middle, its size as a share of the box, its tilt.
  ix: number;
  iy: number;
  s: number;
  rot: number;
  sides: [number, number, number, number]; // rim widths: left, top, right, bottom
  heavy: number; // 1: name plate on top, -1: underneath
  kS: number; // how far the bright frame reaches in, 0..1 of the rim
  flash: boolean; // at each kick drum the frame and the plate swap inks
  word: string;
  eyes: number; // 0: the plate carries the word instead
  march: number; // where the runway lights have got to
}

let madeFor = "";
let heavy = 1; // eased: which side the plate is on
let march = 0;

// A box between the outer edge (k = 0) and the inner screen (k = 1).
const layer = (ctx: CanvasRenderingContext2D, g: Rim, kx: number, kt: number, kb: number, turn: number, ink: string) => {
  const [L, T, R, B] = g.sides;
  const l = kx * L;
  const r = g.w - kx * R;
  const t = kt * T;
  const b = g.h - kb * B;
  ctx.save();
  ctx.translate((l + r) / 2, (t + b) / 2);
  ctx.rotate(g.rot * turn);
  ctx.fillStyle = ink;
  ctx.fillRect((l - r) / 2, (t - b) / 2, r - l, b - t);
  ctx.restore();
};

// Paint the rim, leaving the inner screen alone.
const rim = (ctx: CanvasRenderingContext2D, g: Rim, f: Frame) => {
  const { w, h } = g;
  const [L, T, R, B] = g.sides;
  const top = clamp(g.heavy);
  const bot = clamp(-g.heavy);
  const c = Math.cos(g.rot);
  const sn = Math.sin(g.rot);
  const hw = (g.s * w) / 2;
  const hh = (g.s * h) / 2;
  ctx.save();
  // Everything but the inner screen.
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.moveTo(g.ix - hw * c + hh * sn, g.iy - hw * sn - hh * c);
  ctx.lineTo(g.ix + hw * c + hh * sn, g.iy + hw * sn - hh * c);
  ctx.lineTo(g.ix + hw * c - hh * sn, g.iy + hw * sn + hh * c);
  ctx.lineTo(g.ix - hw * c - hh * sn, g.iy - hw * sn + hh * c);
  ctx.closePath();
  ctx.clip("evenodd");
  // From the edge inward: frame, name plate, dark lane, black gap.
  const frame = g.flash ? PALE : HI;
  const face = g.flash ? HI : PALE;
  ctx.fillStyle = frame;
  ctx.fillRect(0, 0, w, h);
  layer(ctx, g, g.kS, lerp(g.kS, 0.08, top), lerp(g.kS, 0.08, bot), 0.5, face);
  layer(ctx, g, g.kS, lerp(g.kS, 0.8, top), lerp(g.kS, 0.8, bot), 0.5, MID);
  layer(ctx, g, 0.78, lerp(0.78, 0.9, top), lerp(0.78, 0.9, bot), 0.85, BG);

  // Runway lights in the two side lanes: down the left, up the right.
  const y0 = lerp(g.kS, 0.8, top) * T;
  const y1 = h - lerp(g.kS, 0.8, bot) * B;
  ctx.fillStyle = PALE;
  for (let side = 0; side < 2; side++) {
    const lane = side ? R : L;
    const d = Math.max(0.022 * Math.min(w, h), 0.5 * (0.78 - g.kS) * lane) * (0.8 + 0.3 * f.wob);
    const mid = ((g.kS + 0.78) / 2) * lane;
    const x = side ? w - mid : mid;
    for (let j = 0; j < 5; j++) {
      const u = ((((j + (side ? -g.march : g.march)) / 5) % 1) + 1) % 1;
      ctx.fillRect(x - d / 2, y0 + u * (y1 - y0) - d / 2, d, d);
    }
  }

  // The name plate: one word, or the new hire's eyes.
  const a = Math.abs(g.heavy);
  const band = g.heavy > 0 ? T : B;
  const th = 0.72 * a * band;
  const kc = lerp(g.kS, 0.44, a) * band;
  const cy = g.heavy > 0 ? kc : h - kc;
  if (th > 0.1 * h) {
    if (g.eyes === 0) {
      const size = Math.min(th * 1.05, (0.9 * w) / (0.62 * g.word.length));
      ctx.font = `bold ${size.toFixed(2)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = BG;
      ctx.fillText(g.word, w / 2, cy + size * 0.05);
    } else {
      const es = Math.min(th * 0.8, 0.2 * w);
      const gap = g.eyes === 3 ? 0.24 * w : 0.34 * w;
      for (let j = 0; j < g.eyes; j++) {
        const x = w / 2 + (j - (g.eyes - 1) / 2) * gap;
        ctx.fillStyle = BG;
        ctx.fillRect(x - es / 2, cy - es / 2, es, es);
        // Each pupil wanders on its own and pulses bigger with the kick drum.
        const p = es * (0.45 + 0.25 * f.kick);
        const reach = (es - p) * 0.4;
        const px = x + Math.sin(f.t * 1.7 + j * 2.1) * reach;
        const py = cy + Math.cos(f.t * 1.3 + j * 1.7) * reach;
        ctx.fillStyle = frame;
        ctx.fillRect(px - p / 2, py - p / 2, p, p);
      }
    }
  }
  ctx.restore();
};

const cell: Cell = {
  title: "New hire, all the way down",
  note: "Sub-agents out the wazoo: every new hire's screen holds another new hire, asking about the code words.",
  draw(ctx, f) {
    const { w, h } = f;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const fresh = key !== madeFor;
    madeFor = key;

    // The slow changes: every bar the plate swaps between a word and eyes,
    // and every other bar it moves to the far side, swinging the tunnel.
    const bar = Math.floor(f.beat / 4);
    const want = Math.floor((bar + 1) / 2) % 2 ? -1 : 1;
    heavy = fresh ? want : heavy + (want - heavy) * (1 - Math.exp(-f.dt * 6));
    march = (march + f.dt * (0.5 + 1.6 * f.heat)) % 5;
    const list = w / h < 1.3 ? SHORT : LONG;
    const word = list[(Math.floor(bar / 2) + f.seed) % list.length];
    // Even bars show the word, odd bars the eyes: two, and three every fourth bar.
    const eyes = bar % 2 === 0 ? 0 : bar % 4 === 3 ? 3 : 2;

    // The inner screen shrinks with each kick drum (the rim swells and the
    // tunnel pulls away) and grows back as the kick drum fades.
    const s = 0.7 + 0.03 * (f.wob - 0.5) - lerp(0.05, 0.1, f.heat) * f.kick;
    const most = Math.min(0.055, (0.07 * h) / w);
    const rot = most * ((0.3 + 0.7 * f.heat) * Math.sin((f.beat * Math.PI) / 8 + f.seed) + 0.5 * f.heat * (f.wob - 0.5));
    const hw = (s * w) / 2;
    const hh = (s * h) / 2;
    // How far it may slide before a corner leaves the box.
    const ax = Math.max(0, w / 2 - hw * Math.cos(rot) - hh * Math.abs(Math.sin(rot)) - 0.05 * w);
    const ay = Math.max(0, h / 2 - hh * Math.cos(rot) - hw * Math.abs(Math.sin(rot)) - 0.04 * h);
    // It sways with the bars and the kick drum nudges it sideways: right on even beats, left on odd.
    const nudge = (Math.floor(f.beat) % 2 ? -1 : 1) * f.kick * (0.3 + 0.7 * f.heat);
    const sway = (0.4 + 0.6 * f.heat) * Math.sin((f.beat * Math.PI) / 4 + f.seed);
    const ix = w / 2 + clamp(w * (0.045 * sway + 0.03 * nudge), -ax, ax);
    const iy = h / 2 + heavy * Math.min(0.07 * h, ay);

    const g: Rim = {
      ...{ w, h, ix, iy, s, rot, heavy, word, eyes, march },
      sides: [ix - hw, iy - hh, w - ix - hw, h - iy - hh],
      kS: lerp(0.38, 0.48, f.heat) + 0.12 * f.kick,
      flash: f.kick > lerp(0.8, 0.5, f.heat),
    };
    // Each level down is a little dimmer: brightest at the rim.
    const dim = lerp(0.1, 0.05, f.heat);

    if (fresh) {
      // Nothing to feed back yet: build the first eight levels by hand.
      ctx.save();
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 8; k++) {
        ctx.globalAlpha = Math.pow(1 - dim, k);
        rim(ctx, g, f);
        ctx.translate(ix, iy);
        ctx.rotate(rot);
        ctx.scale(s, s);
        ctx.translate(-w / 2, -h / 2);
      }
      ctx.restore();
      return;
    }

    // Feedback: the whole last frame goes into the inner screen, so level
    // n is the picture from n frames ago and every beat ripples inward.
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(rot);
    ctx.drawImage(ctx.canvas, -hw, -hh, hw * 2, hh * 2);
    ctx.fillStyle = alpha(BG, dim);
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.restore();
    rim(ctx, g, f);
  },
};

export default cell;
