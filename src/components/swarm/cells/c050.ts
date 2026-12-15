import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// One orchestrator in the middle. It is told to spawn a wave, so it does.
// Then another, so it does. Nobody ever says stop, so it never does:
// five waves, the last one spilling off the edge of the box. Every order
// travels down an edge; every sub-agent sends a "yes" straight back.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";

/** How many sub-agents each wave has, and how far out it stands (0.5 = edge). */
const WAVE = [1, 6, 18, 54, 162, 240];
const RING = [0, 0.11, 0.2, 0.29, 0.38, 0.5];
const WORDS = ["SWARM IT", "SWARM HARDER", "MEGA SWARM", "MASS SWARMING", "OUT THE WAZOO"];

interface Agent {
  level: number;
  parent: number;
  /** Its place round the ring, and a little of its own character. */
  angle: number;
  quirk: number;
  /** 0 not spawned yet, 1 fully out at its post. */
  grown: number;
  x: number;
  y: number;
}

let agents: Agent[] = [];
let madeFor = -1;
// The formation the whole company is standing in, eased bar to bar.
let twist = 0;
let square = 0;
let spin = 0;

/** Build the org chart: each wave reports to the wave before it. */
const hire = (seed: number) => {
  agents = [{ level: 0, parent: -1, angle: 0, quirk: 0, grown: 1, x: 0, y: 0 }];
  let first = 0;
  for (let level = 1; level < WAVE.length; level++) {
    const bosses = WAVE[level - 1];
    const count = WAVE[level];
    const start = agents.length;
    for (let i = 0; i < count; i++) {
      const quirk = hash(seed * 977 + level * 131 + i);
      // The first four waves fan out evenly; the last is simply too many.
      const even = ((i + 0.5) / count) * TAU;
      const boss = level < 5 ? first + Math.floor((i * bosses) / count) : first + (i % bosses);
      const angle = level < 5 ? even : agents[boss].angle + (quirk - 0.5) * 0.3;
      agents.push({ level, parent: boss, angle, quirk, grown: 0, x: 0, y: 0 });
    }
    first = start;
  }
};

const cell: Cell = {
  title: "Yes. Spawning. Yes. Spawning.",
  note: "One orchestrator told to swarm, never told to stop: waves of sub-agents and their orders, out the wazoo.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, beat, dt } = f;
    const unit = Math.min(w, h);
    if (madeFor !== f.seed) {
      madeFor = f.seed;
      hire(f.seed);
    }
    const cx = w / 2;
    const cy = h / 2;
    const bar = Math.floor(beat / 4);

    // A new formation every bar: rings or ranks, twisted one way or the other.
    const ease = clamp(dt * 5);
    twist = lerp(twist, (hash(bar * 7 + f.seed) - 0.5) * (0.15 + 0.7 * heat), ease);
    square = lerp(square, hash(bar * 13 + f.seed) > 0.5 ? 1 : 0, ease);
    spin += dt * (0.04 + 0.5 * heat * heat) * (bar % 2 ? -1 : 1);

    ctx.save();
    // Hotter: longer trails, and the whole picture smears outward on the kick.
    ctx.fillStyle = alpha(DARK, lerp(0.5, 0.16, heat));
    ctx.fillRect(0, 0, w, h);
    if (heat > 0.45) {
      const grow = 1 + 0.05 * heat * (0.3 + kick);
      ctx.globalAlpha = 0.55 * heat;
      ctx.drawImage(ctx.canvas, cx - (w * grow) / 2, cy - (h * grow) / 2, w * grow, h * grow);
      ctx.globalAlpha = 1;
    }

    // Who exists yet: almost nobody at 0, every last one of them at 1.
    const staffed = 0.035 + heat * 1.02;
    const shake = unit * 0.012 * heat * heat * (0.4 + wob);
    agents[0].x = cx;
    agents[0].y = cy;
    for (let i = 1; i < agents.length; i++) {
      const a = agents[i];
      const boss = agents[a.parent];
      const due = (a.level - 1 + a.quirk * 0.9) / 5;
      const want = staffed > due && boss.grown > 0.5 ? 1 : 0;
      a.grown = clamp(a.grown + (want ? 1 : -1) * dt * (1.5 + 4 * heat));
      // Odd waves turn one way, even waves the other.
      const ang = a.angle + (spin * (a.level % 2 ? 1 : -1)) / a.level + twist * a.level;
      const co = Math.cos(ang);
      const si = Math.sin(ang);
      const rank = lerp(1, 1 / Math.max(Math.abs(co), Math.abs(si)), square * 0.8);
      // The kick is an order: each wave jumps to attention a little later.
      const jump = 1 + 0.12 * heat * clamp(kick - a.level * 0.08) + 0.02 * Math.sin(f.t * 0.7 + a.level);
      const far = (RING[a.level] + (a.level === 5 ? a.quirk * 0.2 * heat : 0)) * rank * jump;
      const px = cx + co * far * w + Math.sin(f.t * 31 + i) * shake;
      const py = cy + si * far * h + Math.cos(f.t * 27 + i * 1.7) * shake;
      const out = a.grown * a.grown * (3 - 2 * a.grown);
      a.x = lerp(boss.x, px, out);
      a.y = lerp(boss.y, py, out);
    }

    // Edges and nodes, one path per wave so it stays cheap.
    let at = 1;
    for (let level = 1; level < WAVE.length; level++) {
      const end = at + WAVE[level];
      const ink = level % 2 ? CYAN : LIME;
      const size = Math.max(1, unit * (0.03 - level * 0.0042) * (1 + 0.5 * kick * heat));
      ctx.beginPath();
      for (let i = at; i < end; i++) {
        const a = agents[i];
        if (a.grown <= 0.02) continue;
        ctx.moveTo(agents[a.parent].x, agents[a.parent].y);
        ctx.lineTo(a.x, a.y);
      }
      ctx.lineWidth = Math.max(0.5, unit * (0.007 - level * 0.001));
      ctx.strokeStyle = alpha(ink, (0.55 - level * 0.07) * (0.6 + 0.4 * heat));
      ctx.stroke();
      ctx.beginPath();
      for (let i = at; i < end; i++) {
        const a = agents[i];
        if (a.grown <= 0.02) continue;
        const s = size * a.grown;
        ctx.rect(a.x - s / 2, a.y - s / 2, s, s);
      }
      ctx.fillStyle = ink;
      ctx.fill();
      at = end;
    }

    // Orders going out (lime), in step when calm, a stampede when hot.
    const msg = Math.max(1.5, unit * 0.014);
    const rate = 0.5 + heat * 1.5;
    ctx.beginPath();
    for (let i = 1; i < agents.length; i++) {
      const a = agents[i];
      if (a.grown < 0.9 || (a.level === 5 && i % 2)) continue;
      const p = (beat * rate - a.level * 0.25 + a.quirk * heat + 100) % 1;
      const boss = agents[a.parent];
      ctx.rect(lerp(boss.x, a.x, p) - msg / 2, lerp(boss.y, a.y, p) - msg / 2, msg, msg);
    }
    ctx.fillStyle = alpha(LIME, 0.95);
    ctx.fill();

    // And the answer coming straight back (pink): yes, yes, yes.
    ctx.beginPath();
    for (let i = 1; i < 79; i++) {
      const a = agents[i];
      if (a.grown < 0.9) continue;
      const p = (beat * rate - a.level * 0.25 + a.quirk * heat + 100.5) % 1;
      const boss = agents[a.parent];
      ctx.rect(lerp(a.x, boss.x, p) - msg * 0.7, lerp(a.y, boss.y, p) - msg * 0.7, msg * 1.4, msg * 1.4);
    }
    ctx.fillStyle = PINK;
    ctx.fill();

    // The orchestrator: a square that nods on every kick.
    const core = unit * (0.05 + 0.035 * kick + 0.03 * heat * wob);
    ctx.fillStyle = PINK;
    ctx.fillRect(cx - core / 2, cy - core / 2, core, core);
    ctx.lineWidth = Math.max(1, unit * 0.006);
    ctx.strokeStyle = LIME;
    ctx.strokeRect(cx - core * 0.8, cy - core * 0.8, core * 1.6, core * 1.6);

    // Past the point of no return it says what it was told, as told.
    const loud = smooth(0.6, 0.95, heat) * (0.25 + 0.75 * kick);
    if (loud > 0.02) {
      const word = WORDS[Math.floor(hash(bar * 3 + f.seed) * WORDS.length)];
      const px = Math.min((w * 1.5) / word.length, h * 0.3);
      ctx.font = `900 ${px}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = Math.max(1, px * 0.035);
      ctx.strokeStyle = alpha(PINK, loud);
      ctx.strokeText(word, cx, cy + (bar % 2 ? -1 : 1) * h * 0.3, w * 0.96);
    }
    ctx.restore();
  },
};

export default cell;
