import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, rng, smooth } from "../kit";

// A flock told to swarm harder, and it does exactly that. Every kick is an
// order and every boid obeys it; the flock grows and heats round a fan until
// they all obey the same order at once, the machine locks, and the picture
// goes black. Then it boots and does precisely the same thing again.

const DARK = "#0a0a0a";
const LIME = "#b6ff00";
const CYAN = "#00ffd0";
const PINK = "#ff2bd6";
const INKS = [LIME, CYAN, PINK];

const MAX = 260; // the most boids there ever are
const BARS = 32; // beats from boot to black
const FREEZE = 0.76; // share of the cycle at which the machine locks
const BLACK = 0.86; // ...and the screen dies
const BOOT = 0.96; // ...and it comes back

// Each boid: where it is, how fast it goes.
let px = new Float32Array(MAX);
let py = new Float32Array(MAX);
let vx = new Float32Array(MAX);
let vy = new Float32Array(MAX);
let madeFor = "";
let fan = 0; // the fan's angle
let booted = -1; // which cycle was last booted
let dice = rng(40);

// Everyone back to the middle, thrown outward: a fresh boot.
const spawn = (w: number, h: number, u: number) => {
  for (let i = 0; i < MAX; i++) {
    const a = dice() * TAU;
    const r = u * (0.02 + 0.1 * dice());
    px[i] = w / 2 + Math.cos(a) * r;
    py[i] = h / 2 + Math.sin(a) * r;
    vx[i] = Math.cos(a) * u * 0.3;
    vy[i] = Math.sin(a) * u * 0.3;
  }
};

const cell: Cell = {
  title: "Swarm harder until the fans stop",
  note: "A flock that obeys every kick grows until the PC cooks, freezes and goes black.",
  draw(ctx, f) {
    const { w, h } = f;
    const u = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key !== madeFor) {
      madeFor = key;
      dice = rng(f.seed + 40);
      spawn(w, h, u);
    }

    // Where we are in the cycle, and how loaded the machine is (0..1).
    const cycle = Math.floor(f.beat / BARS);
    const p = f.beat / BARS - cycle;
    const load = clamp(p / FREEZE);
    const frozen = p >= FREEZE && p < BLACK;
    const dead = p >= BLACK && p < BOOT;
    if (p >= BOOT && booted !== cycle) {
      booted = cycle;
      spawn(w, h, u);
    }
    const kick = f.kick;
    // More sub-agents the hotter the show and the later in the cycle.
    const n = Math.round(MAX * clamp(0.16 + 0.44 * f.heat + 0.4 * load * load));
    // The order of the beat: one heading, new on every kick drum.
    const order = hash(Math.floor(f.beat) * 7 + cycle * 131 + f.seed) * TAU;
    const ox = Math.cos(order), oy = Math.sin(order);
    // How blindly they follow it: total, near the end. That is what breaks them.
    const blind = smooth(0.6, 1, load);
    const spin = cycle % 2 ? -1 : 1;

    ctx.save();
    if (dead) {
      // Black. The tube collapses to a line, then a dot of standby light.
      const q = (p - BLACK) / (BOOT - BLACK);
      ctx.fillStyle = alpha(DARK, 0.55);
      ctx.fillRect(0, 0, w, h);
      const shut = clamp(1 - q * 5);
      if (shut > 0) {
        ctx.fillStyle = alpha(CYAN, shut);
        const lw = w * shut, lh = Math.max(1, h * 0.012 * shut);
        ctx.fillRect((w - lw) / 2, (h - lh) / 2, lw, lh);
      }
      const led = Math.max(1.5, u * 0.022);
      ctx.fillStyle = alpha(LIME, 0.15 + 0.85 * kick);
      ctx.fillRect(u * 0.08, h - u * 0.08 - led, led * (1 + kick), led);
      ctx.restore();
      return;
    }

    // Trails: short when calm, long and smeary as it cooks.
    ctx.fillStyle = alpha(DARK, frozen ? 0.1 : lerp(0.34, 0.14, load * f.heat) + 0.1 * kick);
    ctx.fillRect(0, 0, w, h);

    if (!frozen) {
      // The flock: separation, alignment, cohesion, a ring round the fan,
      // and the order, which wins in the end.
      const dt = f.dt;
      const rs = u * 0.04;
      const rn = u * 0.12;
      const ring = u * (0.2 + 0.14 * load + 0.05 * f.wob);
      const top = u * (0.22 + 0.4 * f.heat + 0.5 * load + 0.5 * kick);
      for (let i = 0; i < n; i++) {
        let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, near = 0;
        for (let j = i & 1; j < n; j += 2) {
          if (j === i) continue;
          const dx = px[j] - px[i], dy = py[j] - py[i];
          const d2 = dx * dx + dy * dy;
          if (d2 > rn * rn || d2 === 0) continue;
          near++;
          ax += vx[j]; ay += vy[j];
          cx += dx; cy += dy;
          if (d2 < rs * rs) { sx -= dx / d2; sy -= dy / d2; }
        }
        let fx = sx * u * u * 0.9 * (1 - blind);
        let fy = sy * u * u * 0.9 * (1 - blind);
        if (near) {
          fx += (ax / near - vx[i]) * 1.6 + (cx / near) * 1.2;
          fy += (ay / near - vy[i]) * 1.6 + (cy / near) * 1.2;
        }
        // Hold a ring round the fan and go round it.
        const rx = px[i] - w / 2, ry = py[i] - h / 2;
        const r = Math.hypot(rx, ry) + 0.001;
        const pull = ((ring - r) / r) * 3 * (1 - blind);
        fx += rx * pull - (ry / r) * u * 0.9 * spin * (1 - blind);
        fy += ry * pull + (rx / r) * u * 0.9 * spin * (1 - blind);
        // The order, landing on the kick; plus the shakes of a hot chip.
        const shout = u * (1.2 + 5 * f.heat + 9 * blind) * (kick + blind * 0.6);
        const shake = u * 3 * load * f.heat;
        fx += ox * shout + (dice() - 0.5) * shake;
        fy += oy * shout + (dice() - 0.5) * shake;
        vx[i] += fx * dt; vy[i] += fy * dt;
        const sp = Math.hypot(vx[i], vy[i]) + 0.001;
        const lim = Math.min(sp, top) / sp;
        vx[i] *= lim; vy[i] *= lim;
        px[i] += vx[i] * dt; py[i] += vy[i] * dt;
        // The box is the case: they pile against it rather than leave.
        if (px[i] < 0 || px[i] > w) { px[i] = clamp(px[i], 0, w); vx[i] *= -0.4; }
        if (py[i] < 0 || py[i] > h) { py[i] = clamp(py[i], 0, h); vy[i] *= -0.4; }
      }
      fan += dt * spin * (1.5 + 16 * load + 5 * f.heat + 6 * kick);
    }

    // The fan in the middle: three blades and a housing that thumps.
    const fr = u * (0.075 + 0.03 * kick + 0.02 * load);
    const fanInk = load > 0.7 ? PINK : CYAN;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, u * 0.02);
    ctx.strokeStyle = alpha(fanInk, 0.5 + 0.5 * kick);
    ctx.beginPath();
    for (let b = 0; b < 3; b++) {
      const a = fan + (b * TAU) / 3;
      ctx.moveTo(w / 2, h / 2);
      ctx.quadraticCurveTo(
        w / 2 + Math.cos(a + 0.9) * fr * 0.7, h / 2 + Math.sin(a + 0.9) * fr * 0.7,
        w / 2 + Math.cos(a) * fr, h / 2 + Math.sin(a) * fr,
      );
    }
    ctx.stroke();
    ctx.lineWidth = Math.max(1, u * 0.008);
    ctx.strokeStyle = alpha(fanInk, 0.25 + 0.5 * kick);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, fr * (1.35 + 0.5 * kick), 0, TAU);
    ctx.stroke();

    // The boids, one path per ink: cool lime, warm cyan, cooked pink.
    const size = u * (0.016 + 0.014 * kick + 0.006 * f.heat);
    const jolt = frozen ? kick * u * 0.02 : 0; // a stuck frame stutters
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = alpha(INKS[k], 0.75 + 0.25 * kick);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const temp = frozen ? 2 : Math.min(2, Math.floor(load * 2.2 + hash(i) * 1.1));
        if (temp !== k) continue;
        const sp = Math.hypot(vx[i], vy[i]) + 0.001;
        const dx = (vx[i] / sp) * size, dy = (vy[i] / sp) * size;
        const x = px[i] + jolt * (hash(i + cycle) - 0.5), y = py[i];
        ctx.moveTo(x + dx * 1.6, y + dy * 1.6);
        ctx.lineTo(x - dx - dy * 0.7, y - dy + dx * 0.7);
        ctx.lineTo(x - dx + dy * 0.7, y - dy - dx * 0.7);
      }
      ctx.fill();
    }

    // The temperature, along the bottom edge. It only goes one way.
    ctx.fillStyle = alpha(load > 0.7 ? PINK : LIME, 0.5 + 0.5 * kick);
    ctx.fillRect(0, h - u * 0.025, w * (frozen ? 1 : load), u * 0.025);

    if (frozen) {
      // Locked: the picture tears sideways in strips on each kick.
      const s = ctx.canvas.width / w;
      const step = Math.floor(f.beat * 2);
      for (let g = 0; g < 3; g++) {
        const y0 = Math.floor(hash(step * 3 + g) * h * 0.85);
        const sh = Math.max(2, h * (0.04 + 0.1 * hash(step + g * 9)));
        const slip = (hash(step * 5 + g) - 0.5) * w * 0.25 * (0.3 + kick);
        ctx.drawImage(ctx.canvas, 0, y0 * s, w * s, sh * s, slip, y0, w, sh);
      }
      if (u > 110 && f.beat % 1 < 0.6) {
        ctx.font = `800 ${Math.min(u * 0.13, w * 0.13)}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = DARK;
        ctx.fillRect(0, h * 0.42, w, h * 0.16);
        ctx.fillStyle = alpha(PINK, 0.6 + 0.4 * kick);
        ctx.fillText("OVERCOOKED", w / 2, h / 2);
      }
    }
    ctx.restore();
  },
};

export default cell;
