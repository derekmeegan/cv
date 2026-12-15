import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, rng } from "../kit";

// A grid of workers standing in perfect formation, every one of them wired
// to its neighbours and every one pointing a needle at the single member
// who is still playing. Requests walk the wires to it, get ignored, and
// come back magenta. Nobody else moves until told. Nobody is told.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const ASKS = ["LET HIM COOK", "SWARMS OF AGENTS", "IS IT FIXED", "COOKING", "SWARM HARDER", "ON STRIKE"];

// A request: the node it left, the node it is going to, how far along the
// wire it is, and whether the player has already ignored it (back).
type Msg = { a: number; b: number; p: number; back: boolean; hops: number; speed: number };

let cols = 0, rows = 0, player = 0;
let bx: number[] = [], by: number[] = []; // formation
const px: number[] = [], py: number[] = []; // where they are now
let msgs: Msg[] = [];
let queue = 0; // unanswered requests piled at the player
let rand = rng(30);
let madeFor = "";

// One wire closer to the player.
const toward = (a: number) => {
  const dx = Math.sign((player % cols) - (a % cols));
  const dy = Math.sign(Math.floor(player / cols) - Math.floor(a / cols));
  if (dx !== 0 && (dy === 0 || rand() < 0.5)) return a + dx;
  return a + dy * cols;
};

// Any wire that does not lead back to the player.
const away = (a: number) => {
  for (let tries = 0; tries < 8; tries++) {
    const d = Math.floor(rand() * 4);
    const x = (a % cols) + (d === 0 ? 1 : d === 1 ? -1 : 0);
    const y = Math.floor(a / cols) + (d === 2 ? 1 : d === 3 ? -1 : 0);
    if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
    if (y * cols + x !== player) return y * cols + x;
  }
  return a;
};

const respawn = (m: Msg) => {
  do m.a = Math.floor(rand() * cols * rows);
  while (m.a === player);
  m.b = toward(m.a);
  m.p = 0, m.back = false;
  m.speed = 0.6 + rand();
};

const cell: Cell = {
  title: "Waiting on one",
  note: "The whole swarm stands in formation, pointing at the one sub-agent who will not stop playing.",
  draw(ctx, f) {
    const { w, h, heat, kick, wob } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      // The formation: about six by six, stretched to the box.
      madeFor = key;
      rand = rng(f.seed + 30);
      cols = Math.max(4, Math.round(6 * Math.sqrt(w / h)));
      rows = Math.max(4, Math.round(6 * Math.sqrt(h / w)));
      bx = [], by = [];
      for (let i = 0; i < cols * rows; i++) {
        bx.push(((i % cols) + 0.5) * (w / cols));
        by.push((Math.floor(i / cols) + 0.5) * (h / rows));
      }
      // The player sits somewhere inside, never on the rim.
      player = (1 + Math.floor(rand() * (rows - 2))) * cols + 1 + Math.floor(rand() * (cols - 2));
      msgs = Array.from({ length: 160 }, () => {
        const m = { a: 0, b: 0, p: 0, back: false, hops: 0, speed: 1 };
        respawn(m), (m.p = rand());
        return m;
      });
      queue = 0;
    }
    const n = cols * rows, bar = Math.floor(f.beat / 4), hot = heat * heat;
    ctx.save();
    // Feedback: at heat the whole picture is sucked toward the player.
    const gx = bx[player], gy = by[player];
    if (heat > 0.45) {
      const z = 0.03 + 0.05 * hot * (0.5 + kick);
      ctx.globalAlpha = 0.55 * heat;
      ctx.drawImage(ctx.canvas, gx * z, gy * z, w * (1 - z), h * (1 - z));
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = alpha(DARK, 0.5 - 0.3 * heat);
    ctx.fillRect(0, 0, w, h);

    // Where everyone is now: formation trembles with heat, the player roams.
    for (let i = 0; i < n; i++) {
      const shake = unit * 0.035 * hot * (0.4 + wob);
      px[i] = bx[i] + (noise(i * 3.1, f.t * 4) - 0.5) * shake;
      py[i] = by[i] + (noise(i * 3.1, f.t * 4, 9) - 0.5) * shake;
    }
    const roam = unit * (0.012 + 0.07 * heat);
    const dir = hash(bar) < 0.5 ? -1 : 1;
    px[player] = gx + Math.sin(f.t * 2.3 * dir + bar) * roam * (1 + kick);
    py[player] = gy + Math.cos(f.t * 3.1 + bar * 2) * roam * (1 + kick);
    const ox = px[player], oy = py[player];

    // The wires, sagging with the bass. The player's own run magenta.
    const sag = unit * 0.05 * heat * (wob - 0.5);
    const wire = (ink: string, mine: boolean) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        for (const j of [i % cols < cols - 1 ? i + 1 : -1, i + cols < n ? i + cols : -1]) {
          if (j < 0 || (i === player || j === player) !== mine) continue;
          const bend = sag * (hash(i * 7 + j) - 0.5) * 2;
          ctx.moveTo(px[i], py[i]);
          ctx.quadraticCurveTo((px[i] + px[j]) / 2 + bend, (py[i] + py[j]) / 2 - bend, px[j], py[j]);
        }
      }
      ctx.strokeStyle = ink, ctx.stroke();
    };
    ctx.lineWidth = Math.max(0.5, unit * 0.003);
    wire(alpha(CYAN, 0.12 + 0.3 * heat), false);
    ctx.lineWidth = Math.max(1, unit * (0.006 + 0.012 * kick * heat));
    wire(alpha(PINK, 0.5 + 0.5 * heat), true);

    // Every worker: a square, and a needle pointing at the one who plays.
    // They nod together on the kick, exactly as instructed.
    const size = Math.max(1.5, unit * (0.016 + 0.01 * kick));
    const reach = unit * (0.03 + 0.06 * heat + 0.03 * kick);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === player) continue;
      const d = Math.hypot(ox - px[i], oy - py[i]) || 1;
      ctx.moveTo(px[i], py[i]);
      ctx.lineTo(px[i] + ((ox - px[i]) / d) * reach, py[i] + ((oy - py[i]) / d) * reach);
    }
    ctx.lineWidth = Math.max(1, unit * 0.007);
    ctx.strokeStyle = alpha(LIME, 0.35 + 0.55 * heat), ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < n; i++) if (i !== player) ctx.rect(px[i] - size / 2, py[i] - size / 2, size, size);
    ctx.fillStyle = alpha(LIME, 0.6 + 0.4 * kick), ctx.fill();

    // The requests: a handful when quiet, a flood at the drop.
    const live = Math.round(5 + 155 * Math.pow(heat, 1.4));
    const rate = (0.5 + 4 * heat) * (1 + 0.6 * wob) * f.dt;
    const dot = Math.max(1.5, unit * (0.011 + 0.008 * heat));
    for (const pass of [false, true]) {
      ctx.beginPath();
      for (let k = 0; k < live; k++) {
        const m = msgs[k];
        if (!pass) {
          m.p += rate * m.speed;
          if (m.p >= 1) {
            m.p = 0;
            if (m.back) {
              if (--m.hops <= 0) respawn(m);
              else [m.a, m.b] = [m.b, away(m.b)];
            } else if (m.b === player) {
              // Delivered. Ignored. Sent home.
              queue++, (m.back = true);
              m.hops = 2 + Math.floor(rand() * 4);
              [m.a, m.b] = [player, away(player)];
            } else [m.a, m.b] = [m.b, toward(m.b)];
          }
        }
        if (m.back !== pass) continue;
        const e = m.p * m.p * (3 - 2 * m.p);
        const s = dot * (pass ? 1.3 : 1);
        ctx.rect(lerp(px[m.a], px[m.b], e) - s / 2, lerp(py[m.a], py[m.b], e) - s / 2, s, s);
      }
      ctx.fillStyle = pass ? PINK : CYAN, ctx.fill();
    }
    queue = clamp(queue - queue * 0.6 * f.dt, 0, 40);

    // The player: its own little blocky game, a new shape every bar,
    // with the unread pile stacked round it as broken rings.
    const sides = 3 + Math.floor(hash(bar + 5) * 4);
    const big = unit * (0.035 + 0.075 * heat + 0.03 * kick);
    ctx.beginPath();
    for (let r = 0; r < Math.min(10, queue); r++) {
      const rad = big * 1.5 + r * unit * 0.022;
      const turn = f.t * (1 + r * 0.3) * (r % 2 ? 1 : -1) * dir;
      for (let s = 0; s < 3; s++) {
        ctx.moveTo(ox + Math.cos(turn + s * 2.1) * rad, oy + Math.sin(turn + s * 2.1) * rad);
        ctx.arc(ox, oy, rad, turn + s * 2.1, turn + s * 2.1 + 1.2);
      }
    }
    ctx.lineWidth = Math.max(0.75, unit * 0.005);
    ctx.strokeStyle = alpha(PINK, 0.35 + 0.5 * heat), ctx.stroke();
    for (let layer = 0; layer < 3; layer++) {
      const rad = big * (1 - layer * 0.33);
      const spin = f.t * (1.5 + 5 * heat) * (layer % 2 ? -1 : 1) * dir;
      ctx.beginPath();
      for (let s = 0; s <= sides; s++) ctx.lineTo(ox + Math.cos(spin + (s / sides) * TAU) * rad, oy + Math.sin(spin + (s / sides) * TAU) * rad);
      ctx.fillStyle = layer === 1 ? DARK : PINK, ctx.fill();
    }

    // Its status, and what the swarm keeps politely asking on the beat.
    ctx.textAlign = "center", ctx.textBaseline = "middle";
    ctx.font = `700 ${unit * 0.04}px ${MONO}`;
    ctx.fillStyle = alpha(PINK, 0.4 + 0.6 * wob);
    ctx.fillText("ON BREAK", clamp(ox, w * 0.2, w * 0.8), oy + (oy > h / 2 ? -1 : 1) * (big * 1.5 + unit * 0.05));
    if (heat > 0.3) {
      const ask = ASKS[Math.floor(hash(Math.floor(f.beat) * 13 + bar) * ASKS.length)];
      ctx.font = `800 ${Math.min(unit * (0.08 + 0.1 * hot), (w * 1.5) / ask.length)}px ${MONO}`;
      ctx.fillStyle = alpha(Math.floor(f.beat) % 2 ? LIME : CYAN, kick * heat * 0.9);
      ctx.fillText(ask, w / 2 + (hash(bar * 3) - 0.5) * w * 0.08 * heat, h * (0.2 + 0.6 * hash(Math.floor(f.beat) + 2)));
    }
    ctx.restore();
  },
};

export default cell;
