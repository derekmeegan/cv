import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, rng, smooth } from "../kit";

// MAIN sits in the middle with a fan on it. Told to swarm, it swarms: orders go
// out along the edges, every sub-agent answers, nobody says no. The graph grows
// through each four-bar phrase until the PC freezes, goes black, and comes back.

const [DARK, LIME, CYAN, PINK] = ["#0a0a0a", "#b6ff00", "#00ffd0", "#ff2bd6"];

// How many sub-agents sit on each ring round MAIN, and how far out the ring is.
const RINGS = [1, 6, 18, 36, 60];
const FAR = [0, 0.27, 0.5, 0.74, 0.97];

// A sub-agent: its ring and place on it, its boss, and one colleague it gossips with.
type Agent = { ring: number; angle: number; drift: number; boss: number; peer: number };

let agents: Agent[] = [];
let [px, py]: number[][] = [[], []];
let madeFor = "";
// The swarm's own clock (it stops when the PC does), and the fan's angle and speed.
let [clock, fan, fanSpeed] = [0, 0, 0];
// Dashes waiting to be stroked, one list an ink: x0, y0, x1, y1, ...
const dashes: number[][] = [[], [], []];

const build = (seed: number) => {
  const next = rng(seed + 90);
  agents = [];
  const first: number[] = [];
  RINGS.forEach((count, ring) => {
    first.push(agents.length);
    for (let j = 0; j < count; j++) {
      const below = ring ? RINGS[ring - 1] : 1;
      const boss = ring ? first[ring - 1] + Math.floor((j * below) / count) : 0;
      const peer = first[ring] + ((j + 1 + Math.floor(next() * 3)) % count);
      agents.push({ ring, angle: ((j + 0.5 * (ring % 2)) / count) * TAU, drift: next(), boss, peer });
    }
  });
  [px, py] = [agents.map(() => 0), agents.map(() => 0)];
};

const cell: Cell = {
  title: "Swarm until the fans give out",
  note: "MAIN obeys every order to swarm harder, until the PC freezes, goes black, and comes back asking what is next.",
  draw(ctx, f) {
    const { w, h, heat } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) build(f.seed); // made the first time, and when the box changes
    madeFor = key;

    // Where we are in the four-bar phrase, and how much of its end is a crash.
    const bar = Math.floor(f.beat / 4);
    const at = ((f.beat % 16) + 16) % 16;
    const crash = smooth(0.42, 0.72, heat);
    const [freezeAt, blackAt, wakeAt] = [16 - 3.6 * crash, 16 - 1.9 * crash, 16 - 0.8 * crash];
    const can = crash > 0.02;
    const [frozen, black, waking] = [can && at >= freezeAt && at < blackAt, can && at >= blackAt && at < wakeAt, can && at >= wakeAt];
    const stopped = frozen || black;

    // Time only passes for the swarm while the machine is alive.
    if (!stopped) clock += f.dt * (0.35 + 2.4 * heat) * (1 + 0.5 * f.kick);
    // The fan chases the load, screams through the freeze, coasts in the dark.
    const want = black ? 0 : 1.5 + heat * heat * 46 + (frozen ? 30 : 0) + f.kick * 3;
    fanSpeed = lerp(fanSpeed, want, clamp(f.dt * (black ? 2.2 : 5)));
    fan += fanSpeed * f.dt;

    // How many are in the swarm: more with heat, more as the phrase goes on.
    const build01 = can ? clamp(at / freezeAt) : 0.6 + 0.4 * noise(f.beat * 0.2, 9);
    let staff = Math.round(3 + (agents.length - 3) * Math.pow(heat, 1.25) * (0.55 + 0.45 * build01) + 4 * build01);
    if (waking) staff = Math.round(staff * smooth(wakeAt, 16, at));
    staff = clamp(staff, 1, agents.length);

    // Everyone's position: rings that turn against each other, a different way each bar.
    const shake = stopped ? 0 : heat * heat * unit * 0.028;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const turn = (a.ring % 2 ? 1 : -1) * (hash(bar * 5 + a.ring) > 0.5 ? 1 : -0.6);
      const ang = a.angle + clock * 0.09 * turn + hash(bar * 31 + a.ring) * TAU;
      const far = FAR[a.ring] * (0.93 + 0.1 * a.drift) + (a.ring ? 0.03 * f.kick * a.drift * (stopped ? 0 : 1) : 0);
      px[i] = w / 2 + Math.cos(ang) * far * w * 0.47 + (noise(i * 3.1, clock * 5) - 0.5) * shake;
      py[i] = h / 2 + Math.sin(ang) * far * h * 0.47 + (noise(clock * 5, i * 2.7) - 0.5) * shake;
    }

    ctx.save();
    const line = Math.max(0.6, unit * 0.004);

    if (black) {
      // The stream is over: a dead screen, a fan winding down, a cursor.
      ctx.fillStyle = DARK;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Hotter means the last frame hangs around longer.
      ctx.fillStyle = alpha(DARK, frozen || waking ? 1 : lerp(0.55, 0.2, heat));
      ctx.fillRect(0, 0, w, h);

      // Heat pooling under MAIN.
      ctx.fillStyle = alpha(PINK, heat * heat * (0.05 + 0.04 * f.wob) * (frozen ? 2 : 1));
      for (let k = 1; k < 4; k++) {
        const g = 0.16 * k * (0.4 + heat);
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2, w * g, h * g, 0, 0, TAU);
        ctx.fill();
      }

      // Edges: the chain of command in lime, gossip between colleagues in cyan.
      ctx.lineWidth = line;
      ctx.strokeStyle = alpha(LIME, 0.22 + 0.25 * heat);
      ctx.beginPath();
      for (let i = 1; i < staff; i++) (ctx.moveTo(px[agents[i].boss], py[agents[i].boss]), ctx.lineTo(px[i], py[i]));
      ctx.stroke();
      ctx.strokeStyle = alpha(CYAN, 0.1 + 0.3 * heat);
      ctx.beginPath();
      for (let i = 1; i < staff; i++) {
        const p = agents[i].peer;
        if (p < staff && hash(i * 17 + bar) < heat * 1.1) (ctx.moveTo(px[i], py[i]), ctx.lineTo(px[p], py[p]));
      }
      ctx.stroke();

      // Messages: orders out in lime, answers back in cyan, overdue ones in pink.
      dashes.forEach((d) => (d.length = 0));
      const busy = hash(bar * 3) * TAU; // this bar's favourite department
      for (let i = 1; i < staff; i++) {
        const a = agents[i];
        const favour = 0.5 + 0.5 * Math.cos(a.angle - busy);
        const n = 1 + Math.floor(heat * 3.4 * (0.4 + favour));
        for (let m = 0; m < n; m++) {
          const u = (clock * (0.5 + hash(i * 13 + m)) + hash(i * 7 + m * 3)) % 1;
          const back = hash(i * 5 + m + bar) < 0.15 + 0.7 * heat;
          const [q0, q1] = back ? [1 - u, Math.min(1, 1.16 - u)] : [u, Math.max(0, u - 0.16)];
          const ink = back ? (hash(i + m * 9) < heat * heat ? 2 : 1) : 0;
          const [bx, by] = [px[a.boss], py[a.boss]];
          dashes[ink].push(lerp(bx, px[i], q0), lerp(by, py[i], q0), lerp(bx, px[i], q1), lerp(by, py[i], q1));
        }
      }
      ctx.lineWidth = line * (2.2 + 1.6 * f.wob * heat);
      [LIME, CYAN, PINK].forEach((ink, k) => {
        const d = dashes[k];
        ctx.strokeStyle = ink;
        ctx.beginPath();
        for (let j = 0; j < d.length; j += 4) (ctx.moveTo(d[j], d[j + 1]), ctx.lineTo(d[j + 2], d[j + 3]));
        ctx.stroke();
      });

      // The sub-agents themselves: square, and pinker the more they are cooked.
      [LIME, CYAN, PINK].forEach((ink, k) => {
        ctx.fillStyle = ink;
        ctx.beginPath();
        for (let i = 1; i < staff; i++) {
          const cooked = hash(i * 29 + bar) < heat * heat * (frozen ? 1.6 : 0.9) ? 2 : agents[i].ring % 2;
          if (cooked !== k) continue;
          const s = unit * (0.034 - 0.005 * agents[i].ring) * (1 + 0.4 * f.kick * agents[i].drift);
          ctx.rect(px[i] - s / 2, py[i] - s / 2, s, s);
        }
        ctx.fill();
      });

      // Frozen: the window tears in pink bands, and nothing answers.
      if (frozen) {
        const tick = Math.floor(f.t * 14);
        for (let k = 0; k < 6; k++) {
          const y = hash(tick * 11 + k) * h;
          ctx.fillStyle = alpha(k % 2 ? PINK : CYAN, 0.1 + 0.25 * hash(tick + k * 5));
          ctx.fillRect(hash(tick + k) * w * 0.3 - w * 0.1, y, w * (0.5 + hash(k + tick * 3)), h * (0.01 + 0.07 * hash(k * 7 + tick)));
        }
      }
    }

    // MAIN's fan: a housing and five blades, the one thing that never stops.
    const r = unit * (0.085 + 0.02 * f.kick * (stopped ? 0 : 1) + 0.03 * heat);
    const hot = black ? LIME : heat > 0.66 || frozen ? PINK : heat > 0.33 ? CYAN : LIME;
    ctx.fillStyle = DARK;
    ctx.fillRect(w / 2 - r, h / 2 - r, r * 2, r * 2);
    ctx.fillStyle = alpha(hot, black ? 0.35 * clamp(fanSpeed / 8) + 0.08 : 0.95);
    ctx.beginPath();
    for (let b = 0; b < 5; b++) (ctx.moveTo(w / 2, h / 2), ctx.arc(w / 2, h / 2, r, fan + b * 0.2 * TAU, fan + b * 0.2 * TAU + 0.62));
    ctx.fill();
    ctx.lineWidth = line * 1.5;
    ctx.strokeStyle = alpha(hot, black ? 0.25 : 0.9);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r * 1.15, 0, TAU);
    ctx.stroke();

    // One word under the fan, when there is room to read it, and a cursor in the dark.
    const size = unit * 0.05;
    ctx.fillStyle = LIME;
    if (black && f.t % 0.5 < 0.25) ctx.fillRect(w * 0.08, h * 0.86, size * 0.6, size);
    if (unit >= 150) {
      const word = black ? "" : frozen ? "OVERCOOKED" : waking ? "LET HIM COOK" : heat > 0.75 ? "MEGA SWARM" : heat > 0.4 ? "MEGA COOK" : "SWARMS";
      ctx.font = `700 ${size}px ${MONO}`;
      [ctx.textAlign, ctx.textBaseline] = ["center", "top"];
      ctx.fillStyle = alpha(DARK, 0.8);
      ctx.fillRect(w / 2 - word.length * size * 0.34, h / 2 + r * 1.3, word.length * size * 0.68, size * 1.2);
      ctx.fillStyle = frozen ? PINK : LIME;
      ctx.fillText(word, w / 2, h / 2 + r * 1.3 + size * 0.12);
    }
    ctx.restore();
  },
};

export default cell;
