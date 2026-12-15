import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// MEGA COOK: one pot, and out of it a tree that never stops forking, every
// twig ending in a cook. Quiet, it is a tidy yellow sapling. Hot, it is a
// pink thicket in a boil-over: OVERCOOKED. Every kick shoves the whole tree.

const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YELLOW = "#fffb96";

const MAX_LEVELS = 9; // 2^8 = 256 cooks at the very most
// Breadth-first work lists: x, y, angle, length for each branch of a level.
let cur = new Float64Array(4 * 256);
let nxt = new Float64Array(4 * 256);
const seg = new Float64Array(4 * 256); // this level's branches, start and end

const cell: Cell = {
  title: "MEGA COOK: one pot, a thousand twigs",
  note: "A tree forks out of one pot, every twig a cook. Cooking, then OVERCOOKED.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, wob, heat } = f;
    const unit = Math.min(w, h);
    // Doneness: heat decides, a slow 8-bar tide nudges it, so no two bars match.
    const bar = Math.floor(beat / 4);
    const cook = clamp(0.1 + heat * 0.8 + 0.18 * Math.sin((beat / 32) * TAU) + 0.04 * (hash(bar + f.seed) - 0.5));
    const over = smooth(0.62, 0.92, cook);

    ctx.save();
    // Translucent paint: trails get longer as it overcooks.
    ctx.fillStyle = alpha(BG, 0.42 - 0.2 * over);
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";

    // The pot sits low in the middle and jumps on the kick.
    const px = w / 2;
    const potW = unit * 0.3;
    const potH = unit * 0.15;
    const py = h * 0.86 - kick * unit * 0.02;
    const top = py - potH;

    // How many forks deep it has grown; the last level fades in.
    const depthF = 3.2 + cook * (MAX_LEVELS - 3.2) + 0.3 * Math.sin(t * 0.7);
    const levels = Math.min(MAX_LEVELS, Math.ceil(depthF));
    // Each bar the fork angle and lean change; the wobble breathes it.
    const spread = 0.38 + 0.22 * hash(bar * 7 + f.seed) + 0.25 * kick + 0.12 * wob + 0.3 * over;
    const lean = (hash(bar * 3 + 1) - 0.5) * 0.5;
    const shrink = 0.7 + 0.06 * hash(bar + 9) + 0.04 * kick;
    const trunk = Math.min(unit * 0.19, (top - h * 0.05) * 0.3) * (1 + 0.28 * kick);

    // Start: one trunk from the pot's mouth, pointing up.
    cur[0] = px;
    cur[1] = top;
    cur[2] = -Math.PI / 2 + lean * 0.3;
    cur[3] = trunk;
    let count = 1;

    for (let d = 0; d < levels; d++) {
      const fade = d === levels - 1 ? clamp(depthF - d) : 1;
      // Colour by depth while cooking; all pink-and-cyan when overcooked.
      const band = Math.min(2, Math.floor((d / levels) * 3));
      const hue = over > 0.5 ? [PINK, CYAN, PINK][d % 3] : [YELLOW, CYAN, PINK][band];
      const widthBase = Math.max(0.6, unit * 0.022 * Math.pow(0.72, d)) * (1 + 0.8 * kick);
      let m = 0;
      for (let i = 0; i < count; i++) {
        const x = cur[i * 4];
        const y = cur[i * 4 + 1];
        const len = cur[i * 4 + 3];
        // Twigs sway in noise; overcooked they twitch.
        const sway = (noise(x * 0.01, y * 0.01, t * 0.5 + d) - 0.5) * (0.25 + 0.7 * over);
        const aa = cur[i * 4 + 2] + sway + over * 0.12 * Math.sin(t * 9 + i);
        const x2 = x + Math.cos(aa) * len;
        const y2 = y + Math.sin(aa) * len;
        seg[i * 4] = x; seg[i * 4 + 1] = y; seg[i * 4 + 2] = x2; seg[i * 4 + 3] = y2;
        if (d < levels - 1 && m < 254) {
          const k = i % 2 ? -1 : 1;
          const nl = len * shrink * (0.9 + 0.2 * hash(i * 31 + d));
          // Two children, fork left and right of the branch.
          nxt[m * 4] = x2; nxt[m * 4 + 1] = y2; nxt[m * 4 + 2] = aa - spread * (0.7 + 0.5 * hash(i + d)); nxt[m * 4 + 3] = nl; m++;
          nxt[m * 4] = x2; nxt[m * 4 + 1] = y2; nxt[m * 4 + 2] = aa + spread * (0.7 + 0.5 * hash(i + d + 5)) + k * lean * 0.1; nxt[m * 4 + 3] = nl; m++;
        }
      }
      // A fat soft pass under a thin bright one.
      ctx.strokeStyle = alpha(hue, 0.18 * fade);
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          ctx.moveTo(seg[i * 4], seg[i * 4 + 1]);
          ctx.lineTo(seg[i * 4 + 2], seg[i * 4 + 3]);
        }
        ctx.lineWidth = pass ? widthBase : widthBase * 3;
        if (pass) ctx.strokeStyle = alpha(hue, 0.95 * fade);
        ctx.stroke();
      }
      if (d === levels - 1) {
        // A cook at the end of every twig: yellow, then flickering pink.
        ctx.fillStyle = alpha(over > 0.5 && Math.sin(t * 20) > 0 ? YELLOW : over > 0.5 ? PINK : YELLOW, 0.95 * fade);
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const s = unit * 0.011 * (1 + kick * 1.2) * (0.6 + hash(i + d * 99));
          ctx.rect(seg[i * 4 + 2] - s, seg[i * 4 + 3] - s, s * 2, s * 2);
        }
        ctx.fill();
      }
      const swap = cur; cur = nxt; nxt = swap;
      count = m;
    }

    // Steam: rings rising from the pot, wider and more of them when overcooked.
    ctx.beginPath();
    const n = Math.round(10 + 22 * cook);
    for (let i = 0; i < n; i++) {
      const life = (t * (0.15 + 0.2 * hash(i)) + hash(i + 50)) % 1;
      const sx = px + (hash(i + 7) - 0.5) * potW * (0.9 + 2 * over) + Math.sin(t * 2 + i) * unit * 0.02;
      const sy = top - life * h * (0.2 + 0.4 * over);
      const r = unit * (0.008 + 0.014 * hash(i + 3)) * (1 + life);
      ctx.moveTo(sx + r, sy);
      ctx.arc(sx, sy, r, 0, TAU);
    }
    ctx.strokeStyle = alpha(CYAN, 0.55 * (1 - 0.3 * over));
    ctx.lineWidth = Math.max(1, unit * 0.004);
    ctx.stroke();

    // The pot: a trapezoid body, a rim, two handles, a glowing broth.
    const hot = over > 0.5 ? PINK : YELLOW;
    ctx.beginPath();
    ctx.moveTo(px - potW / 2, top);
    ctx.lineTo(px - potW * 0.4, py);
    ctx.lineTo(px + potW * 0.4, py);
    ctx.lineTo(px + potW / 2, top);
    ctx.closePath();
    ctx.fillStyle = alpha(BG, 0.92);
    ctx.fill();
    ctx.fillStyle = alpha(hot, 0.2 + 0.3 * kick + 0.3 * over);
    ctx.fill();
    ctx.strokeStyle = hot;
    ctx.lineWidth = Math.max(1.5, unit * 0.01);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - potW * 0.58, top);
    ctx.lineTo(px + potW * 0.58, top);
    ctx.moveTo(px - potW / 2, top + potH * 0.2);
    ctx.lineTo(px - potW * 0.68, top + potH * 0.1);
    ctx.moveTo(px + potW / 2, top + potH * 0.2);
    ctx.lineTo(px + potW * 0.68, top + potH * 0.1);
    ctx.stroke();

    // Boil-over: drips slide down the pot's sides once it is overcooked.
    if (over > 0.1) {
      ctx.fillStyle = alpha(PINK, 0.8 * over);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const life = (t * 0.4 + hash(i)) % 1;
        const dx = px + side * potW * lerp(0.5, 0.42, life) + side * unit * 0.01 * i;
        ctx.moveTo(dx + unit * 0.008 * (1 + kick), top + life * (potH + unit * 0.06));
        ctx.arc(dx, top + life * (potH + unit * 0.06), unit * 0.008 * (1 + kick), 0, TAU);
      }
      ctx.fill();
    }

    // Words, only where there is room to read them.
    if (unit > 120) {
      ctx.font = `700 ${Math.round(unit * 0.05)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(over > 0.5 ? PINK : YELLOW, 0.85);
      const word = over > 0.5 ? "OVERCOOKED" : cook > 0.35 ? "MEGA COOKING" : "COOKING";
      ctx.fillText(word, px + (over > 0.5 ? (hash(Math.floor(t * 14)) - 0.5) * unit * 0.02 : 0), h * 0.94);
    }
    ctx.restore();
  },
};

export default cell;
