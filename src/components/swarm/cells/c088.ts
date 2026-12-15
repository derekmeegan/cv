import { type Cell, MONO, TAU, alpha, clamp, hash } from "../kit";

// The usage meter, watched by a new hire who does not know the code words.
// The canvas feeds on itself: each frame is the last one zoomed in, so a
// gauge of tick marks, a rectangle and a token count pour outward as a
// tunnel. The count climbs, hits the SPEND LIMIT, AUTO-RELOADs, and the
// limit goes up again. The label keeps guessing at what the number is.

const BG = "#020b05";
const HOT = "#00ff66";
const MID = "#0a7a3a";
const PALE = "#d5ffe3";

// The words the new hire tries on the number, one after another.
const GUESSES = ["TOKENS", "CREDITS", "USAGE", "CONTEXT", "CODE WORDS", "SCOPE"];
const ALERTS = ["AUTO-RELOAD", "SPEND LIMIT", "COMPANY CARD", "SWARMS OF AGENTS"];

let tokens = 0;
let limit = 1000;
let raised = 0; // how many times the limit has gone up
let flash = 0; // 1 right after a reload, fading
let spin = 0;
let lastKick = 0;
let guess = 0;
let guessAt = 0;
let alertWord = 0;
let madeFor = "";

// A number with commas in it.
const commas = (n: number) =>
  Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const cell: Cell = {
  title: "Raise It Again",
  note: "The usage meter climbs, the spend limit goes up yet again, and the numbers pour down a tunnel.",
  draw(ctx, f) {
    const { w, h, dt, kick, heat, wob } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;

    // Start over when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    ctx.save();
    if (key !== madeFor) {
      madeFor = key;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
      tokens = 0;
      limit = 1000;
    }

    // The meter: a kick sends a lump of tokens, heat makes it all faster.
    const hit = kick > 0.9 && lastKick <= 0.9;
    lastKick = kick;
    tokens += dt * limit * (0.05 + 0.25 * heat) * (1 + wob);
    if (hit) tokens += limit * (0.03 + 0.08 * heat);
    if (tokens >= limit) {
      // Auto-reload: the limit is raised yet again, a little more each time.
      raised++;
      limit *= 1.4 + hash(raised + f.seed) * 0.6;
      flash = 1;
      alertWord = (alertWord + 1) % ALERTS.length;
    }
    flash = Math.max(0, flash - dt * 1.4);
    const fill = clamp(tokens / limit);
    spin += dt * (0.15 + 0.5 * heat) * (raised % 2 ? 1 : -1);
    if (f.t > guessAt) {
      // The label changes its mind every so often.
      guess = (guess + 1 + Math.floor(hash(guess + raised) * 3)) % GUESSES.length;
      guessAt = f.t + 1.2 - 0.8 * heat;
    }

    // Feedback: the last frame, a little bigger and a little turned, then
    // dimmed. The zoom centre wanders when the bass wobbles.
    const zoom = 1.012 + 0.03 * heat + 0.07 * kick + 0.02 * flash;
    const turn = Math.sin(f.t * 0.7) * 0.004 * (1 + heat * 3) + (hit ? 0.02 : 0);
    const ox = cx + Math.sin(f.t * 1.3) * unit * 0.03 * wob;
    const oy = cy + Math.cos(f.t * 1.1) * unit * 0.03 * wob;
    ctx.translate(ox, oy);
    ctx.rotate(turn);
    ctx.scale(zoom, zoom);
    ctx.translate(-ox, -oy);
    ctx.globalAlpha = 0.9 - 0.04 * heat;
    ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, 0, 0, w, h);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.1 + 0.1 * (1 - heat));
    ctx.fillRect(0, 0, w, h);

    // The tunnel's mouth: a turning rectangle, thicker on the kick.
    ctx.translate(cx, cy);
    ctx.rotate(spin);
    const half = unit * (0.2 + 0.04 * kick + 0.05 * flash);
    ctx.lineWidth = Math.max(1, unit * (0.006 + 0.014 * kick));
    ctx.strokeStyle = raised % 2 ? HOT : MID;
    ctx.strokeRect(-half, -half * 0.6, half * 2, half * 1.2);

    // The gauge: a ring of ticks, lit up to how full the meter is.
    const ticks = 36;
    ctx.lineWidth = Math.max(1, unit * 0.008);
    for (let lit = 0; lit < 2; lit++) {
      ctx.strokeStyle = lit ? PALE : MID;
      ctx.beginPath();
      for (let i = 0; i < ticks; i++) {
        if (i / ticks < fill !== !!lit) continue;
        const a = (i / ticks) * TAU - Math.PI / 2;
        const r0 = unit * 0.3;
        const r1 = r0 + unit * (0.05 + 0.05 * kick * (lit ? 1 : 0.3) + 0.06 * flash);
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // The token count, as wide as the box allows.
    const num = commas(tokens);
    const big = Math.min(unit * 0.11, (w * 0.8) / (num.length * 0.62)) * (1 + 0.15 * kick);
    ctx.font = `700 ${big}px ${MONO}`;
    ctx.fillStyle = flash > 0.5 ? PALE : HOT;
    ctx.fillText(num, 0, 0);

    // The label, guessing, with a question mark that shakes.
    const small = Math.min(unit * 0.05, w * 0.07);
    ctx.font = `700 ${small}px ${MONO}`;
    ctx.fillStyle = PALE;
    const shake = Math.sin(f.t * 30) * small * 0.1 * heat;
    ctx.fillText(`${GUESSES[guess]}?`, shake, -big * 0.9);

    // Under it, the limit it is racing, and what just happened to it.
    ctx.fillStyle = MID;
    ctx.fillText(`/ ${commas(limit)}`, 0, big * 0.85);
    if (flash > 0.05) {
      ctx.fillStyle = alpha(PALE, flash);
      ctx.font = `700 ${small * (1 + flash)}px ${MONO}`;
      ctx.fillText(`${ALERTS[alertWord]} +`, 0, big * 1.7);
    }
    ctx.restore();

    // A white flash in the middle on every kick.
    ctx.fillStyle = alpha(PALE, 0.12 * kick);
    ctx.fillRect(0, 0, w, h);
  },
};

export default cell;
