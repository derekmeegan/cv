import { type Cell, MONO, TAU, alpha, clamp, hash, noise, rng, smooth } from "../kit";

// USE GIT, ignored. Everyone writes into the same file, nothing is saved, so
// the edits just smear over each other as trails in a flow field. The music
// bends the field. Overeager: the more heat, the more edits, and a chain of
// PCs (MULTI-PC) grows across the box, one machine more every few beats.

const BG = "#10021a";
const INKS = ["#ff71ce", "#01cdfe", "#fffb96"];
const MAX = 900; // most edits ever in flight

interface Edit {
  // Position as a share of the box, so a resize does not lose them.
  x: number;
  y: number;
  age: number;
  life: number;
}

let edits: Edit[] = [];
let madeFor = "";
let clock = 0;

// Put an edit somewhere new in the box.
const place = (e: Edit, next: () => number) => {
  e.x = next();
  e.y = next();
  e.age = 0;
  e.life = 1.5 + next() * 3;
};

const cell: Cell = {
  title: "Everyone edits the same file",
  note: "USE GIT ignored: edits smear through a flow field while MULTI-PC chains machines together.",
  draw(ctx, f) {
    const { w, h, heat } = f;
    const unit = Math.min(w, h);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const next = rng(f.seed + Math.floor(f.t * 60));
    if (key !== madeFor) {
      madeFor = key;
      const first = rng(f.seed);
      edits = Array.from({ length: MAX }, () => {
        const e = { x: 0, y: 0, age: 0, life: 1 };
        place(e, first);
        e.age = first() * e.life;
        return e;
      });
    }
    // The field runs on its own clock, which speeds up with heat.
    clock += f.dt * (0.15 + 0.9 * heat);

    ctx.save();
    // Trails: older edits fade slowly, so the same file gets written over.
    ctx.fillStyle = alpha(BG, 0.2 - 0.12 * heat);
    ctx.fillRect(0, 0, w, h);

    const count = Math.round(40 + (MAX - 40) * heat * heat);
    const scale = 1.6 + 3.4 * heat; // finer, angrier field when hot
    const bend = 0.6 + 2.2 * heat * (0.5 + f.wob); // the bass bends it
    const speed = unit * (0.05 + 0.35 * heat) * (1 + 0.8 * f.kick);
    const step = Math.max(0.5, speed * f.dt);
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(0.6, unit * (0.003 + 0.004 * heat));

    // One path per ink keeps the stroke count tiny.
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      for (let i = c; i < count; i += 3) {
        const e = edits[i];
        e.age += f.dt;
        const px = e.x * w;
        const py = e.y * h;
        const n = noise(e.x * scale, e.y * scale * (h / w), clock + c * 7);
        // Swirl round the middle on the kick, like everyone grabbing the file.
        const dx = e.x - 0.5;
        const dy = e.y - 0.5;
        const swirl = Math.atan2(dy, dx) + Math.PI / 2;
        const a = n * TAU * bend + swirl * f.kick * heat * 0.8 + c * 0.4;
        const nx = px + Math.cos(a) * step;
        const ny = py + Math.sin(a) * step;
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        e.x = nx / w;
        e.y = ny / h;
        if (e.age > e.life || e.x < 0 || e.x > 1 || e.y < 0 || e.y > 1) place(e, next);
      }
      ctx.strokeStyle = alpha(INKS[c], 0.35 + 0.5 * heat);
      ctx.stroke();
    }

    // The MULTI-PC chain: a line of machines wandering across the box.
    const pcs = 2 + Math.floor(heat * 12);
    const side = unit * (0.03 + 0.02 * f.kick);
    const at = (k: number) => {
      const u = k / (pcs - 1);
      return [
        w * (0.08 + 0.84 * u) + Math.sin(f.t * 0.7 + k * 1.3) * w * 0.03 * (1 + heat),
        h * (0.5 + 0.34 * Math.sin(u * TAU * (1 + heat) + f.t * 0.5)),
      ];
    };
    if (heat > 0.08) {
      ctx.beginPath();
      for (let k = 0; k < pcs; k++) {
        const [x, y] = at(k);
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = alpha(INKS[2], 0.5 * smooth(0.08, 0.4, heat));
      ctx.lineWidth = Math.max(1, unit * 0.004);
      ctx.stroke();
    }
    for (let k = 0; k < pcs; k++) {
      if (heat < 0.15) break;
      const [x, y] = at(k);
      ctx.fillStyle = alpha(BG, 0.9);
      ctx.fillRect(x - side, y - side * 0.7, side * 2, side * 1.4);
      ctx.strokeStyle = INKS[k % 3];
      ctx.lineWidth = Math.max(1, unit * 0.004);
      ctx.strokeRect(x - side, y - side * 0.7, side * 2, side * 1.4);
      ctx.fillStyle = INKS[(k + 1) % 3];
      // A little screen light on each machine, pulsing on its own beat.
      ctx.fillRect(x - side * 0.6, y - side * 0.4, side * 1.2 * (0.3 + 0.7 * hash(k + Math.floor(f.beat))), side * 0.5);
    }

    // The same words written over each other: nothing was ever saved.
    const words = heat > 0.55 ? "MULTI-PC" : "USE GIT";
    const layers = 1 + Math.floor(heat * 6);
    ctx.font = `bold ${Math.round(unit * (0.12 + 0.06 * f.kick))}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let l = 0; l < layers; l++) {
      const j = unit * 0.02 * heat * (hash(l + Math.floor(f.beat)) - 0.5) * 4;
      ctx.fillStyle = alpha(INKS[l % 3], clamp(0.18 + 0.1 * heat - l * 0.01));
      ctx.fillText(words, w / 2 + j, h * 0.5 + j * 0.7 + (l - layers / 2) * unit * 0.01);
    }
    ctx.restore();
  },
};

export default cell;
