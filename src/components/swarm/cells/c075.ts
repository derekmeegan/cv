import { type Cell, TAU, alpha, clamp, hash, lerp, MONO, rng } from "../kit";

// MASS SWARMING: a wall of fake terminals. Every pane is one agent's shell,
// printing its job, ticking a progress bar, blinking a cursor. Each beat a
// few more SUB-AGENTS are spawned; each bar the whole wall is reshuffled.

const BG = "#020812";    // the background
const BLUE = "#49b6ff";  // main ink
const ICE = "#b4f1ff";   // pale ink
const WHITE = "#ffffff"; // highlight ink

const MAX = 80;      // most panes ever drawn (keeps us under the draw budget)
const SLOTS = 128;   // room to shuffle grid slots into
const DETAIL = 20;   // with this many panes or fewer, each gets a full readout

// Terms the agents print, in the swarm's own words.
const TERMS = [
  "SUB-AGENTS", "MEGA COOK", "SWARM IT", "SWARM IT HARD", "OUT THE WAZOO",
  "COOKING", "OVERCOOKED", "LET HIM COOK", "ON BREAK", "SWARMS",
  "USE GIT", "CODE WORDS", "MAKE NO MISTAKES", "IS IT FIXED", "MEGA COOKING",
  "SWARMS OF AGENTS", "TOKENS", "SPEND LIMIT", "AUTO-RELOAD", "CONTEXT",
];
// Headers for the top bar, one per bar of music.
const HEADERS = ["MASS SWARMING", "MEGA SWARM", "AGENT SWARM", "SWARM HARDER"];

interface Pane {
  /** Where its progress bar starts, 0..1. */
  phase: number;
  /** How many progress steps it takes on each beat. */
  speed: number;
  /** Which term its title strip prints. */
  term: number;
}

let panes: Pane[] = [];
let order: number[] = [];  // shuffled grid slots, redone every bar
let orderBar = -1;         // the bar `order` was shuffled for
let madeFor = "";          // the box size the panes were made for

/** A shuffle of the grid slots for one bar: the same for the same bar. */
const shuffle = (bar: number) =>
  Array.from({ length: SLOTS }, (_, i) => i).sort(
    (a, b) => hash(bar * 131 + a) - hash(bar * 131 + b),
  );

const cell: Cell = {
  title: "Mass swarming: a wall of terminals",
  note: "Fake terminals multiply on the beat: SWARM, MEGA COOK, too many agents.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);

    // Made the first time, and again when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      const next = rng(f.seed);
      panes = Array.from({ length: MAX }, () => ({
        phase: next(),
        speed: 0.5 + next() * 1.5,
        term: Math.floor(next() * TERMS.length),
      }));
      orderBar = -1;
    }

    // A bar is four beats. Each bar the grid is reshuffled; each beat within
    // it, more agents are spawned, so the wall grows and resets like a sequencer.
    const beat = f.beat;
    const bar = Math.floor(beat / 4);
    const inBar = Math.floor(beat) % 4;
    if (bar !== orderBar) {
      orderBar = bar;
      order = shuffle(bar);
    }
    const heat = clamp(f.heat);
    const n = Math.min(MAX, Math.round(lerp(3, 60, heat) + inBar * 6 * (0.3 + heat)));

    // Grid: as many columns as the box's shape asks for.
    const headH = Math.max(12, unit * 0.12); // the header bar
    const footH = Math.max(8, unit * 0.06);  // the footer bar
    const ah = h - headH - footH;            // height left for panes
    const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * w) / Math.max(1, ah)))));
    const rows = Math.ceil(n / cols);
    const slots = cols * rows;
    const free = order.filter((s) => s < slots); // this bar's slot order
    const pw = w / cols;
    const ph = ah / rows;
    const g = Math.max(1, unit * 0.006);   // gap between panes
    const pad = Math.max(2, unit * 0.02);
    const fs = Math.max(6, headH * 0.5);   // text size in the bars
    const detail = n <= DETAIL;

    ctx.save();
    // Opaque: every frame starts from the same dark blue.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // Header: the wall's name and how many SUB-AGENTS are up.
    ctx.fillStyle = alpha(BLUE, 0.35);
    ctx.fillRect(0, 0, w, headH);
    ctx.fillStyle = alpha(WHITE, 0.25 * f.kick); // flashes on each kick
    ctx.fillRect(0, 0, w, headH);
    ctx.fillStyle = WHITE;
    ctx.font = `bold ${fs}px ${MONO}`;
    ctx.textBaseline = "middle";
    ctx.fillText(
      `${HEADERS[bar % HEADERS.length]} // ${n} SUB-AGENTS`,
      pad,
      headH / 2,
    );

    // Each pane: one agent's terminal.
    for (let i = 0; i < n; i++) {
      const p = panes[i];
      const s = free[i];
      const x = (s % cols) * pw + g;
      const y = headH + Math.floor(s / cols) * ph + g;
      const iw = pw - 2 * g;
      const ih = ph - 2 * g;
      const th = ih * 0.2;                // title strip
      const bh = Math.max(1, ih * 0.1);   // progress bar
      const by = y + ih - bh;

      // Progress steps on the beat, and wobbles a little with the bass.
      const prog = (p.phase + Math.floor(beat * p.speed) * 0.09) % 1;
      const done = prog > 0.92;
      const fillW = Math.min(iw, prog * iw * (1 + heat * f.wob * 0.15));

      // Title strip: lit up once the job is done.
      ctx.fillStyle = alpha(BLUE, done ? 0.6 : 0.28);
      ctx.fillRect(x, y, iw, th);
      // Progress track, then the bar on top of it.
      ctx.fillStyle = alpha(ICE, 0.12 + 0.2 * heat);
      ctx.fillRect(x, by, iw, bh);
      ctx.fillStyle = alpha(ICE, 0.9);
      ctx.fillRect(x, by, fillW, bh);
      // Cursor: blinks twice a beat, at the end of the title strip.
      if (Math.floor(beat * 2 + i) % 2 === 0) {
        ctx.fillStyle = WHITE;
        ctx.fillRect(x + iw - th * 0.7, y + th * 0.2, th * 0.5, th * 0.6);
      }

      // Full readout, only while there are few enough panes to afford it.
      if (detail && ih > 4 * th) {
        // The term this agent prints.
        ctx.fillStyle = WHITE;
        ctx.font = `${Math.max(6, th * 0.7)}px ${MONO}`;
        ctx.fillText(TERMS[p.term], x + th * 1.2, y + th / 2);

        // A spinner that steps round, or a check mark once the job is done.
        const r = th * 0.3;
        const cx = x + th * 0.6;
        const cy = y + th / 2;
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = Math.max(1, th * 0.14);
        ctx.beginPath();
        if (done) {
          ctx.moveTo(cx - r, cy);
          ctx.lineTo(cx - r * 0.3, cy + r * 0.7);
          ctx.lineTo(cx + r, cy - r * 0.8);
        } else {
          const a = Math.floor(beat * 4) * (TAU / 8);
          ctx.arc(cx, cy, r, a, a + TAU * 0.7);
        }
        ctx.stroke();

        // Log: four lines of output scroll up the pane, a half beat at a time.
        const st = Math.floor(beat * 2);
        const frac = beat * 2 - st;
        const top = y + th;
        const lh = Math.max(1, th * 0.8);
        ctx.fillStyle = alpha(ICE, 0.5);
        for (let k = 0; k < 4; k++) {
          const ly = top + (k + 1 - frac) * lh;
          if (ly < top || ly > by - lh * 0.5) continue;
          const width = lerp(0.2, 0.9, hash(p.term * 97 + i * 13 + st + k * 7)) * iw;
          ctx.fillRect(x + pad, ly, width, Math.max(1, lh * 0.35));
        }
      }
    }

    // Footer: the spend bar, how full the wall is, and the cry of the moment.
    const fy = h - footH;
    ctx.fillStyle = alpha(BLUE, 0.22);
    ctx.fillRect(0, fy, w, footH);
    ctx.fillStyle = alpha(BLUE, 0.7);
    ctx.fillRect(0, fy, w * (n / MAX), footH);
    ctx.fillStyle = WHITE;
    ctx.font = `${fs}px ${MONO}`;
    ctx.fillText(
      n >= MAX ? "OUT THE WAZOO" : heat > 0.75 ? "SWARM IT HARD" : `AUTO-RELOAD ${n}/${MAX}`,
      pad,
      fy + footH / 2,
    );
    ctx.restore();
  },
};

export default cell;
