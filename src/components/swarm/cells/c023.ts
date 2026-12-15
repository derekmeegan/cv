import { type Cell, SANS, alpha, clamp, hash, smooth } from "../kit";

// SUB-AGENTS OUT THE WAZOO: agents that die spawn sub-agents, with no floor.
// The grid steps on the beat, and the rule changes each bar.

const PAPER = "#f4f1ea"; // the background
const INK = "#111111"; // mature agents
const RED = "#e4002b"; // newborn sub-agents, popping in on the beat
const BLUE = "#0038ff"; // deep recursion: agents that spawned agents
const MAX_DEPTH = 7; // how many sub-agents deep it goes

// Life-like rules as [births, survivals]: live-neighbour counts that count.
const RULES: [number[], number[]][] = [
  [[3], [2, 3]], // plain, polite
  [[3, 6], [2, 3]], // one extra way to be born
  [[3, 6, 8], [2, 4, 5]], // overstaffed
  [[2, 3, 8], [1, 3, 5, 7]], // unhinged
];

let cols = 0; // grid width in agents
let rows = 0; // grid height in agents
let alive = new Uint8Array(0); // 1 where an agent is working
let age = new Uint8Array(0); // beats working; 0 = just spawned
let depth = new Uint8Array(0); // how many spawns deep it is
let madeKey = ""; // the box size the grid was made for
let seed = 0; // this cell's number
let lastBeat = -1; // the last beat we stepped on
let lastBar = -1; // the last bar we picked a rule for
let rule = RULES[0]; // the rule in force this bar
let tick = 0; // steps taken: feeds the randomness

// A fresh grid for this box. About 22 agents across the short side.
function make(w: number, h: number, s: number) {
  const cell = Math.max(Math.min(w, h) / 22, 6);
  cols = clamp(Math.round(w / cell), 8, 40);
  rows = clamp(Math.round(h / cell), 8, 40);
  alive = new Uint8Array(cols * rows);
  age = new Uint8Array(cols * rows);
  depth = new Uint8Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    if (hash(i * 31 + s * 977) < 0.3) {
      alive[i] = 1; // about three in ten start working
      depth[i] = 1;
    }
  }
  seed = s;
  lastBar = -1;
}

// Pick this bar's rule. Hotter shows reach for the wilder ones.
function pickRule(bar: number, heat: number) {
  const k = hash(bar * 7 + seed * 131) * RULES.length + heat * 1.5;
  rule = RULES[Math.min(RULES.length - 1, Math.floor(k))];
}

// Every eighth bar the board is rearranged: two bands of fresh agents.
function boardMeeting(bar: number) {
  const y0 = Math.floor(hash(bar * 3 + seed) * rows);
  for (let k = 0; k < 2; k++) {
    const y = (y0 + k) % rows;
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (hash(i + bar) < 0.6) {
        alive[i] = 1;
        age[i] = 0;
        depth[i] = 2;
      }
    }
  }
}

// One step: births and survivals follow the rule. A dying agent may spawn
// sub-agents into its neighbours, one generation deeper than itself.
function step(heat: number) {
  const nA = new Uint8Array(cols * rows);
  const nAge = new Uint8Array(cols * rows);
  const nDepth = new Uint8Array(cols * rows);
  const [born, keep] = rule;
  const cap = Math.min(MAX_DEPTH, 2 + Math.floor(heat * 6));
  const chance = 0.3 + 0.6 * heat; // odds a dying agent spawns sub-agents
  const dying: number[] = [];

  // Count neighbours. The board wraps, so nothing falls off the edge.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      let count = 0;
      let deepest = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const j = ((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols);
          if (alive[j]) {
            count++;
            if (depth[j] > deepest) deepest = depth[j];
          }
        }
      }
      if (alive[i] ? keep.includes(count) : born.includes(count)) {
        nA[i] = 1;
        nAge[i] = alive[i] ? Math.min(255, age[i] + 1) : 0;
        nDepth[i] = alive[i] ? depth[i] : Math.min(cap, deepest + 1);
      } else if (alive[i]) {
        dying.push(i);
      }
    }
  }

  // The dying spawn sub-agents: three tries at a random neighbour each.
  for (const i of dying) {
    if (hash(i * 13 + tick * 7 + seed) > chance) continue;
    const x = i % cols;
    const y = (i - x) / cols;
    for (let k = 0; k < 3; k++) {
      const r = i * 7 + k * 101 + tick * 5 + seed * 3;
      const dx = Math.floor(hash(r) * 3) - 1;
      const dy = Math.floor(hash(r + 1) * 3) - 1;
      const j = ((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols);
      if (j === i) continue;
      nA[j] = 1;
      nAge[j] = 0;
      nDepth[j] = Math.min(cap, depth[i] + 1);
    }
  }

  alive = nA;
  age = nAge;
  depth = nDepth;
  tick++;
}

const cell: Cell = {
  title: "Sub-agents out the wazoo",
  note: "A life-like grid where each dying agent spawns sub-agents, which spawn sub-agents, on the beat.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);

    // Remake the grid when the box changes size.
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeKey) {
      madeKey = key;
      make(w, h, f.seed);
    }

    // Sequencer: step once a beat, new rule each bar. Quiet shows step per bar.
    const beatI = Math.floor(f.beat);
    if (beatI !== lastBeat) {
      lastBeat = beatI;
      const bar = Math.floor(beatI / 4);
      if (bar !== lastBar) {
        lastBar = bar;
        pickRule(bar, f.heat);
        if (bar % 8 === 0) boardMeeting(bar);
      }
      if (f.heat > 0.15 || beatI % 4 === 0) step(f.heat);
    }

    const cw = w / cols, ch = h / rows;
    const pop = smooth(0, 0.35, f.beat - beatI); // newborns grow through the beat
    const strip = Math.max(2, unit * 0.012); // the sequencer strip's thickness

    ctx.save();
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);

    // Grid lines flash on the kick.
    ctx.strokeStyle = alpha(INK, 0.06 + 0.12 * f.kick);
    ctx.beginPath();
    for (let x = 0; x <= cols; x++) {
      ctx.moveTo(x * cw, 0);
      ctx.lineTo(x * cw, h);
    }
    for (let y = 0; y <= rows; y++) {
      ctx.moveTo(0, y * ch);
      ctx.lineTo(w, y * ch);
    }
    ctx.stroke();

    // Three passes, one colour each: mature ink, red newborns, blue deep ones.
    let count = 0;
    for (let pass = 0; pass < 3; pass++) {
      ctx.fillStyle = pass === 0 ? INK : pass === 1 ? RED : BLUE;
      ctx.beginPath();
      for (let i = 0; i < cols * rows; i++) {
        if (!alive[i]) continue;
        const group = age[i] === 0 ? 1 : depth[i] >= 4 ? 2 : 0;
        if (group !== pass) continue;
        if (pass === 0) count++;
        // Deeper agents are smaller, like dolls inside dolls; newborns pop.
        const sc = (1 - 0.07 * Math.min(depth[i], 6)) * (pass === 1 ? 0.35 + 0.65 * pop : 1);
        const bw = cw * 0.84 * sc;
        const bh = ch * 0.84 * sc;
        ctx.rect((i % cols) * cw + (cw - bw) / 2, Math.floor(i / cols) * ch + (ch - bh) / 2, bw, bh);
      }
      ctx.fill();
    }

    // Words in the swarm's own terms, once the box can hold them.
    if (unit > 140) {
      const m = unit * 0.04;
      ctx.font = `700 ${Math.round(unit * 0.045)}px ${SANS}`;
      ctx.fillStyle = INK;
      ctx.fillText(`${count} SUB-AGENTS`, m, m);
      if (f.heat > 0.5) ctx.fillText("OUT THE WAZOO", w - m, m);
      ctx.fillStyle = BLUE;
      if (f.heat > 0.8) ctx.fillText("MEGA COOK", m, h - m);
    }

    // A strip that fills across each bar, like a sequencer's run.
    ctx.fillStyle = alpha(BLUE, 0.7);
    ctx.fillRect(0, h - strip, w * ((f.beat % 4) / 4), strip);

    ctx.restore();
  },
};

export default cell;
