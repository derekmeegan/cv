import { type Cell, TAU, MONO, alpha, clamp, hash, lerp, noise, smooth } from "../kit";

// Five departments each grab a corner of one shared editor window and pull.
// Every chart on the dashboard only goes up, the window leans, bends with the
// wobble, and every four bars it falls over. Then the meters reset and
// they start fighting again, in a different order. The new hire who built the
// dashboard keeps getting the labels wrong.

const BG = "#f4f1ea";
const INK = "#111111";
const RED = "#e4002b";
const BLUE = "#0038ff";

const DEPTS = ["MAIN", "ISLAND", "FUNCTIONALITY", "CARS", "GRAPHICS"];
// The new hire's guesses at what the code words mean.
const WRONG = ["SCOPE?", "TOKENS?", "CONTEXT?", "???", "SWARM?", "ON BREAK"];

const cell: Cell = {
  title: "Five departments, one editor window",
  note: "Dashboard of the department war over a single editor: every meter only goes up until the window falls over.",
  draw(ctx, f) {
    const { w, h, wob, kick, heat } = f;
    const u = Math.min(w, h);
    const cycleLen = 16; // four bars per fight
    const cycle = Math.floor(f.beat / cycleLen);
    const ph = (f.beat % cycleLen) / cycleLen; // 0..1 through the fight
    const fall = smooth(0.82, 0.97, ph); // the window topples near the end
    const hot = 0.25 + 0.75 * heat;

    ctx.save();
    // Paper, with a faint smear of the last frame when it gets hot.
    ctx.fillStyle = alpha(BG, 0.55 + 0.45 * (1 - heat));
    ctx.fillRect(0, 0, w, h);

    // Grid lines of the dashboard, which drift as the bass wobbles.
    ctx.strokeStyle = alpha(INK, 0.08);
    ctx.lineWidth = Math.max(1, u * 0.002);
    ctx.beginPath();
    for (let i = 1; i < 10; i++) {
      const y = (h * i) / 10 + Math.sin(f.t + i) * wob * u * 0.01 * heat;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Which department sits where: shuffled each fight.
    const order = DEPTS.map((_, i) => i).sort(
      (a, b) => hash(cycle * 31 + a) - hash(cycle * 31 + b),
    );

    // Bar charts along the floor: they only climb, until the reset.
    const base = h * 0.94;
    const slot = w / 5;
    const tops: number[] = [];
    for (let s = 0; s < 5; s++) {
      const d = order[s];
      const greed = 0.4 + 0.6 * hash(cycle * 7 + d);
      const climb = clamp(ph * greed * (1.1 + heat) + kick * 0.03 * hot);
      const bw = slot * (0.35 + 0.35 * wob); // bars open and close with wob
      const bh = h * 0.55 * climb;
      const x = slot * s + (slot - bw) / 2;
      tops.push(base - bh);
      const col = d % 3 === 0 ? INK : d % 3 === 1 ? RED : BLUE;
      // stacked blocks, so it reads as counting up
      const blocks = Math.max(1, Math.floor(climb * 12));
      const bk = bh / blocks;
      for (let b = 0; b < blocks; b++) {
        ctx.fillStyle = alpha(col, 0.35 + 0.65 * (b / blocks));
        ctx.fillRect(x, base - (b + 1) * bk, bw, bk * 0.82);
      }
      // label, often wrong
      if (u > 120) {
        const wrong = hash(cycle * 13 + s + Math.floor(f.beat)) < 0.25 + heat * 0.3;
        ctx.fillStyle = wrong ? RED : INK;
        ctx.font = `bold ${Math.max(6, slot * 0.09)}px ${MONO}`;
        ctx.textAlign = "center";
        const lab = wrong ? WRONG[Math.floor(hash(f.beat | 0) * WRONG.length)] : DEPTS[d];
        ctx.fillText(lab, slot * s + slot / 2, h * 0.985);
      }
    }

    // The editor window: centre, tilt and bend come from the tug of war.
    let pull = 0;
    for (let s = 0; s < 5; s++) pull += (s - 2) * (base - tops[s]) / h;
    const lean = pull * 0.5 * hot + Math.sin(f.t * 3) * 0.04 * heat;
    const tilt = lerp(lean, (cycle % 2 ? 1 : -1) * Math.PI * 0.5, fall);
    const cx = w * 0.5 + pull * w * 0.08;
    const cy = lerp(h * 0.4, h * 0.78, fall);
    const ww = w * (0.34 + 0.08 * wob);
    const wh = h * (0.26 + 0.1 * wob);

    // Ropes from each bar top to the window: the departments pulling.
    ctx.lineWidth = Math.max(1, u * (0.004 + 0.006 * heat));
    for (let s = 0; s < 5; s++) {
      const d = order[s];
      ctx.strokeStyle = alpha(d % 2 ? RED : BLUE, 0.7);
      ctx.beginPath();
      ctx.moveTo(slot * s + slot / 2, tops[s]);
      const sag = wob * u * 0.15 * (1 - fall);
      ctx.quadraticCurveTo(
        (slot * s + slot / 2 + cx) / 2,
        (tops[s] + cy) / 2 + sag,
        cx + (s - 2) * ww * 0.2,
        cy + wh * 0.3,
      );
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.transform(1, 0, (wob - 0.5) * 0.6 * hot, 1, 0, 0); // bends with the wobble
    // window body, title bar, and lines of code that jitter
    ctx.fillStyle = BG;
    ctx.fillRect(-ww / 2, -wh / 2, ww, wh);
    ctx.fillStyle = INK;
    ctx.fillRect(-ww / 2, -wh / 2, ww, wh * 0.14);
    ctx.fillStyle = RED;
    ctx.fillRect(ww / 2 - wh * 0.12, -wh / 2 + wh * 0.02, wh * 0.1, wh * 0.1);
    for (let l = 0; l < 9; l++) {
      const owner = order[l % 5];
      const len = noise(l, f.t * 2 * hot, cycle) * ww * 0.8;
      ctx.fillStyle = alpha(owner % 2 ? RED : BLUE, 0.85);
      ctx.fillRect(-ww * 0.42 + (l % 3) * ww * 0.03, -wh * 0.28 + l * wh * 0.08, len, wh * 0.045);
    }
    ctx.lineWidth = Math.max(1, u * 0.006);
    ctx.strokeStyle = INK;
    ctx.strokeRect(-ww / 2, -wh / 2, ww, wh);
    if (u > 90) {
      ctx.fillStyle = BG;
      ctx.font = `bold ${wh * 0.09}px ${MONO}`;
      ctx.textAlign = "left";
      ctx.fillText(fall > 0.5 ? "IS IT FIXED" : "MAIN.TS", -ww * 0.46, -wh * 0.405);
    }
    ctx.restore();

    // Dials across the top: needles that only turn clockwise.
    for (let k = 0; k < 3; k++) {
      const dx = w * (0.2 + k * 0.3);
      const dy = h * 0.11;
      const r = u * 0.08;
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, u * 0.004);
      ctx.beginPath();
      ctx.arc(dx, dy, r, Math.PI, TAU);
      ctx.stroke();
      const a = Math.PI + Math.PI * clamp(ph * (1 + k * 0.4) + wob * 0.15 * hot, 0, 1.3);
      ctx.strokeStyle = k === 1 ? RED : BLUE;
      ctx.lineWidth = Math.max(1, u * 0.01);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx + Math.cos(a) * r * 1.1, dy + Math.sin(a) * r * 1.1);
      ctx.stroke();
    }

    // Counter: CREDITS spent, only ever going up.
    if (u > 70) {
      const spent = Math.floor(f.beat * 137 * (1 + heat * 9) + ph * 9999);
      ctx.fillStyle = fall > 0.3 ? RED : INK;
      ctx.font = `bold ${u * 0.05}px ${MONO}`;
      ctx.textAlign = "right";
      ctx.fillText(`CREDITS ${spent}`, w * 0.97, h * 0.24);
      if (fall > 0.5) {
        ctx.fillStyle = BLUE;
        ctx.textAlign = "center";
        ctx.font = `bold ${u * 0.08 * (1 + kick * 0.2)}px ${MONO}`;
        ctx.fillText("BOARD MEETING", w / 2, h * 0.3);
      }
    }
    ctx.restore();
  },
};

export default cell;
