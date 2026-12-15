import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, rng } from "../kit";

// A jeep, drawn as a little graph of its own, is wedged in a wall. Every message
// in the network does as it is told and reports to it. It stays stuck. Nodes blow up.
const DARK = "#0a0a0a", LIME = "#b6ff00", CYAN = "#00ffd0", PINK = "#ff2bd6";
const INKS = [CYAN, LIME, PINK];
interface Msg { a: number; b: number; k: number; speed: number; ink: number }
interface Boom { x: number; y: number; born: number; size: number; n: number }
// Nodes (0 is the jeep), their rest places as shares of the box, and the edges.
let rest: number[][] = [], edges: number[][] = [];
let next: number[] = []; // the next hop on the way to the jeep
let msgs: Msg[] = [];
let booms: Boom[] = [];
let roll = rng(10);
let madeFor = "", lastTick = -1;
let shove = 0; // how hard the arriving messages are pushing the jeep
// The jeep's outline, in jeep units.
const BODY = [[-1.6, 0.1], [1.6, 0.1], [1.6, -0.5], [0.5, -0.5], [0.2, -1.1], [-0.9, -1.1], [-1.1, -0.5], [-1.6, -0.5]];

function build(seed: number) {
  const r = rng(seed + 10);
  rest = [[0.58, 0.52]];
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 6; j++) {
      const x = (i + 0.2 + r() * 0.6) / 7;
      const y = (j + 0.2 + r() * 0.6) / 6;
      if (Math.hypot(x - 0.58, y - 0.52) > 0.17) rest.push([x, y]);
    }
  // Each node holds hands with its nearest three; the jeep with its nearest six.
  edges = [];
  const seen = new Set<number>();
  rest.forEach((p, i) => {
    const near = rest.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).sort((u, v) => u[0] - v[0]);
    for (let n = 1; n <= (i === 0 ? 6 : 3); n++) {
      const j = near[n][1];
      const id = Math.min(i, j) * 100 + Math.max(i, j);
      if (!seen.has(id)) { seen.add(id); edges.push([i, j]); }
    }
  });
  // Breadth first from the jeep, so every node knows which way to report.
  next = rest.map((_, i) => (i ? -1 : 0));
  const queue = [0];
  while (queue.length) {
    const at = queue.shift() as number;
    for (const [a, b] of edges) {
      const other = a === at ? b : b === at ? a : -1;
      if (other >= 0 && next[other] < 0) { next[other] = at; queue.push(other); }
    }
  }
  msgs = Array.from({ length: 110 }, (_, i) => spawn(r, i));
  booms = [];
}

// A fresh message at some node that has a way in.
function spawn(r: () => number, i: number): Msg {
  let a = 1;
  for (let n = 0; n < 8 && (n === 0 || next[a] < 0); n++) a = 1 + Math.floor(r() * (rest.length - 1));
  return { a, b: Math.max(0, next[a]), k: r(), speed: 0.5 + r(), ink: i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0 };
}

const cell: Cell = {
  title: "Jeep In Wall, Minute Fifteen",
  note: "Every message reports to the jeep stuck in the wall. It stays stuck. Things explode; nobody knows why.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob, t } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) { madeFor = key; roll = rng(f.seed + 77); build(f.seed); lastTick = -1; }
    ctx.save();
    // At the drop the whole picture leans into its own last frame.
    if (heat > 0.5) {
      const z = 1 + 0.05 * (heat - 0.5) * (0.4 + kick);
      ctx.globalAlpha = 0.5 * heat;
      ctx.drawImage(ctx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height, (w - w * z) * 0.58, (h - h * z) * 0.52, w * z, h * z);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = alpha(DARK, lerp(0.55, 0.2, heat));
    ctx.fillRect(0, 0, w, h);
    // Unexplained explosions: on the beat, more often and bigger with the heat.
    const tick = Math.floor(f.beat * (heat > 0.7 ? 2 : 1));
    if (tick !== lastTick && hash(tick * 31 + f.seed) < 0.06 + heat * 0.95) {
      const n = 1 + Math.floor(hash(tick * 17 + 3) * (rest.length - 1));
      booms.push({ x: rest[n][0] * w, y: rest[n][1] * h, born: t, size: unit * (0.08 + 0.3 * heat * hash(tick)), n });
      if (booms.length > 9) booms.shift();
    }
    lastTick = tick;
    booms = booms.filter((b) => t - b.born < 1.1);
    // Where every node is now: drifting, and thrown about by the blasts.
    const px: number[] = [], py: number[] = [];
    rest.forEach((p, i) => {
      let x = p[0] * w + (noise(i, t * 0.3) - 0.5) * unit * (0.02 + 0.09 * heat);
      let y = p[1] * h + (noise(i + 50, t * 0.3) - 0.5) * unit * (0.02 + 0.09 * heat);
      for (const b of booms) {
        const d = Math.hypot(x - b.x, y - b.y) + 1e-3;
        const push = b.size * 0.5 * Math.exp(-(t - b.born) * 4) * Math.exp(-d / b.size);
        x += ((x - b.x) / d) * push; y += ((y - b.y) / d) * push;
      }
      px.push(x); py.push(y);
    });
    // The jeep revs against the wall on the wobble and gets exactly nowhere.
    shove *= Math.exp(-f.dt * 6);
    const u = unit * 0.085;
    const rev = (0.2 + heat) * (wob * 0.5 + kick * 0.5) + clamp(shove, 0, 1) * 0.4;
    px[0] = 0.58 * w + rev * u * 0.45 + (hash(Math.floor(t * 30)) - 0.5) * u * 0.3 * heat;
    py[0] = 0.52 * h + (hash(Math.floor(t * 30) + 9) - 0.5) * u * 0.3 * heat;
    // The web of edges: one faint stroke.
    ctx.lineWidth = Math.max(0.6, unit * 0.003);
    ctx.strokeStyle = alpha(LIME, 0.12 + 0.3 * heat + 0.1 * kick * heat); ctx.beginPath();
    for (const [a, b] of edges) { ctx.moveTo(px[a], py[a]); ctx.lineTo(px[b], py[b]); }
    ctx.stroke();
    // The wall: a chain of nodes from top to bottom, bulging where the jeep is in it.
    ctx.strokeStyle = alpha(PINK, 0.4 + 0.25 * kick);
    ctx.lineWidth = unit * (0.05 + 0.02 * kick * heat); ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const y = (i / 14) * h * 1.02;
      const bulge = Math.exp(-(((y - py[0]) / (u * 1.4)) ** 2)) * u * (0.25 + rev * 0.5);
      ctx.lineTo(0.66 * w + bulge + (noise(i * 0.7, t * 2) - 0.5) * unit * 0.06 * heat, y);
    }
    ctx.stroke();
    // Messages: all of them, in line, heading for the jeep. More and faster when hot.
    const live = Math.round(lerp(5, msgs.length, heat * heat));
    const dot = Math.max(1.5, unit * (0.011 + 0.006 * kick));
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = INKS[c];
      ctx.strokeStyle = alpha(INKS[c], 0.5); ctx.beginPath();
      for (let i = 0; i < live; i++) {
        const m = msgs[i];
        if (m.ink !== c) continue;
        m.k += m.speed * f.dt * (0.5 + 3.5 * heat + wob * heat);
        while (m.k >= 1) {
          m.k -= 1; m.a = m.b;
          if (m.a === 0) { shove += 0.15; msgs[i] = spawn(roll, i); break; }
          m.b = next[m.a];
        }
        const n = msgs[i];
        const x = lerp(px[n.a], px[n.b], n.k), y = lerp(py[n.a], py[n.b], n.k);
        ctx.rect(x - dot / 2, y - dot / 2, dot, dot);
        ctx.moveTo(x, y);
        ctx.lineTo(lerp(x, px[n.a], 0.35 * heat), lerp(y, py[n.a], 0.35 * heat));
      }
      ctx.fill(); ctx.stroke();
    }
    // The fifteen-minute clock around the jeep: one tick a bar, then it starts over.
    const lit = Math.floor(f.beat / 4) % 16;
    ctx.lineWidth = Math.max(1, unit * 0.008);
    ctx.strokeStyle = PINK; ctx.beginPath();
    for (let i = 0; i < Math.min(lit, 15); i++) {
      const a = (i / 15) * TAU - TAU / 4, r0 = u * 2.25, r1 = u * (2.5 + 0.25 * kick);
      ctx.moveTo(px[0] + Math.cos(a) * r0, py[0] + Math.sin(a) * r0);
      ctx.lineTo(px[0] + Math.cos(a) * r1, py[0] + Math.sin(a) * r1);
    }
    ctx.stroke();
    // The jeep itself: eight body nodes and two wheels, nose down in the wall.
    ctx.save();
    ctx.translate(px[0], py[0]);
    ctx.rotate(-0.14 + 0.12 * rev);
    ctx.fillStyle = alpha(DARK, 0.85); ctx.strokeStyle = CYAN;
    ctx.lineWidth = Math.max(1, unit * 0.012); ctx.beginPath();
    BODY.forEach((p, i) => (i ? ctx.lineTo(p[0] * u, p[1] * u) : ctx.moveTo(p[0] * u, p[1] * u)));
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = LIME; ctx.beginPath();
    for (const wx of [-0.95, 0.95]) // wheels spin as ordered
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * TAU + t * (2 + 22 * heat);
        const x = wx * u + Math.cos(a) * u * 0.42, y = u * 0.35 + Math.sin(a) * u * 0.42;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        if (i < 3) { ctx.lineTo(wx * u, u * 0.35); ctx.moveTo(x, y); }
      }
    ctx.stroke();
    ctx.restore();
    // The blasts: a jagged ring, spokes, and a question mark where the cause should be.
    ctx.font = `700 ${Math.max(6, unit * 0.05)}px ${MONO}`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const b of booms) {
      const age = (t - b.born) / 1.1, r = b.size * (1 - (1 - age) ** 3);
      const ink = alpha(INKS[b.n % 3], 1 - age);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, unit * 0.014 * (1 - age)); ctx.beginPath();
      for (let i = 0; i <= 18; i++) {
        const a = (i / 18) * TAU, rr = r * (0.75 + 0.5 * hash(i + b.n * 7 + Math.floor(t * 12)));
        const x = b.x + Math.cos(a) * rr, y = b.y + Math.sin(a) * rr;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        if (i % 3 === 0) { ctx.lineTo(b.x + Math.cos(a) * rr * 1.5, b.y + Math.sin(a) * rr * 1.5); ctx.moveTo(x, y); }
      }
      ctx.stroke();
      if (unit > 150) { ctx.fillStyle = ink; ctx.fillText("?", b.x, b.y); }
    }
    // The question, asked obediently every bar, louder when hot.
    if (unit > 150) {
      ctx.fillStyle = alpha(LIME, (0.25 + 0.75 * heat) * (0.4 + 0.6 * kick));
      ctx.font = `700 ${unit * (0.035 + 0.03 * heat)}px ${MONO}`;
      ctx.fillText(lit === 15 ? "SWARMS OF AGENTS" : "IS IT FIXED", px[0], py[0] + u * 3.3);
    }
    ctx.restore();
  },
};

export default cell;
