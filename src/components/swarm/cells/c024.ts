import { type Cell, TAU, alpha, clamp, hash, lerp, smooth, MONO } from "../kit";

// A mandala that keeps good time on the kick and quietly does not.
// Obedient spokes snap one notch on every beat. Rogue spokes, picked
// fresh each bar, ignore the beat, drift backwards and glow cream.
// AURA sits in the middle: the only measure of quality.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

// Words that ring the outer edge, one per bar.
const WORDS = ["MEGA COOK", "AURA", "ON STRIKE", "LET HIM COOK", "SWARM IT", "COOKING", "OVERCOOKED", "ESCAPE"];

const cell: Cell = {
  title: "Rogue mandala, aura only",
  note: "A prompt nobody heard, spun into spokes. One by one they stop listening.",
  draw(ctx, f) {
    const { w, h, beat, kick, heat, wob } = f;
    const cx = w / 2;
    const cy = h / 2;
    const u = Math.min(w, h) / 2;
    const bar = Math.floor(beat / 4);
    const frac = beat - Math.floor(beat);

    ctx.save();
    // Translucent wash so rogue spokes leave a smear.
    ctx.fillStyle = alpha(BG, 0.28 - 0.1 * heat);
    ctx.fillRect(0, 0, w, h);
    ctx.translate(cx, cy);
    ctx.lineCap = "round";

    // The obedient turn: one notch per beat, a snap in the first quarter.
    const spokes = 12 + 4 * Math.floor(heat * 3 + hash(bar) * 2);
    const notch = TAU / spokes;
    const snap = (Math.floor(beat) + smooth(0, 0.22, frac)) * notch * 0.5;
    const rogueShare = 0.06 + 0.5 * heat * (0.5 + 0.5 * hash(bar + 7));

    // Rings of beads, turning opposite ways, counts change every bar.
    for (let r = 0; r < 5; r++) {
      const count = 16 + Math.floor(hash(bar * 5 + r) * 5) * 8;
      const rad = u * (0.2 + r * 0.14) * (1 + 0.07 * kick * (1 + r * 0.3));
      const dir = r % 2 ? -1 : 1;
      const spin = snap * dir * (1 + r * 0.25) + f.t * 0.05 * dir * (1 + heat);
      const size = u * (0.012 + 0.012 * kick + 0.004 * r);
      ctx.fillStyle = r % 2 ? alpha(ORANGE, 0.75) : alpha(PEACH, 0.6);
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        // A bead goes missing now and then: heat takes them.
        if (hash(i * 31 + r + bar * 3) < heat * 0.25) continue;
        const a = spin + (i / count) * TAU;
        const wobble = 1 + 0.05 * wob * Math.sin(i * 3 + f.t * 4);
        const x = Math.cos(a) * rad * wobble;
        const y = Math.sin(a) * rad * wobble;
        ctx.moveTo(x + size, y);
        ctx.arc(x, y, size, 0, TAU);
      }
      ctx.fill();
    }

    // The spokes: each a line, a diamond at its tip, a bead near the root.
    for (let i = 0; i < spokes; i++) {
      const rogue = hash(i * 17 + bar * 101) < rogueShare;
      // Rogues drift on their own clock and run backwards.
      const a = rogue
        ? (i / spokes) * TAU - f.t * (0.3 + hash(i + bar) * 0.8) * (1 + heat) + Math.sin(f.t + i) * 0.3
        : snap + i * notch;
      const reach = u * (0.55 + 0.3 * hash(i + 3) * (rogue ? 1 : 0.4) + 0.12 * kick + 0.08 * heat * hash(i + bar));
      const inner = u * (0.1 + 0.05 * kick);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      ctx.strokeStyle = rogue ? CREAM : alpha(ORANGE, 0.9);
      ctx.lineWidth = Math.max(1, u * (rogue ? 0.01 : 0.014 + 0.012 * kick));
      ctx.beginPath();
      ctx.moveTo(dx * inner, dy * inner);
      ctx.lineTo(dx * reach, dy * reach);
      ctx.stroke();

      // Diamond tip, pointing along the spoke.
      const tip = u * (0.035 + 0.03 * kick) * (rogue ? 1.4 : 1);
      ctx.fillStyle = rogue ? CREAM : PEACH;
      ctx.beginPath();
      ctx.moveTo(dx * (reach + tip), dy * (reach + tip));
      ctx.lineTo(dx * reach - dy * tip * 0.6, dy * reach + dx * tip * 0.6);
      ctx.lineTo(dx * (reach - tip), dy * (reach - tip));
      ctx.lineTo(dx * reach + dy * tip * 0.6, dy * reach - dx * tip * 0.6);
      ctx.closePath();
      ctx.fill();

      // A rogue leaves a faint chord to the next spoke over, quietly.
      if (rogue) {
        const b = a + notch * (1 + hash(i + bar * 9) * 3);
        ctx.strokeStyle = alpha(CREAM, 0.25 + 0.3 * kick);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx * reach, dy * reach);
        ctx.lineTo(Math.cos(b) * reach * 0.6, Math.sin(b) * reach * 0.6);
        ctx.stroke();
      }
    }

    // Aura meter: a ring whose arc is the only verdict anyone gets.
    const aura = clamp(0.35 + 0.5 * kick + 0.15 * Math.sin(f.t * 1.3 + f.seed) + 0.2 * heat * wob);
    ctx.strokeStyle = alpha(CREAM, 0.85);
    ctx.lineWidth = Math.max(1, u * 0.02);
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.085, -Math.PI / 2, -Math.PI / 2 + aura * TAU);
    ctx.stroke();

    // The ring of words, letters set round the rim, one term per bar.
    // Only when there is room to read it.
    if (u > 60) {
      const word = WORDS[Math.floor(hash(bar + f.seed) * WORDS.length)];
      const letters = (word + " . ").repeat(2);
      const rim = u * 0.93;
      const px = Math.max(7, u * 0.07);
      ctx.font = `700 ${px}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = alpha(CREAM, 0.55 + 0.35 * kick);
      const spread = (px * 0.8) / rim;
      const turn = -f.t * 0.15 * (1 + heat) - snap * 0.3;
      for (let i = 0; i < letters.length; i++) {
        if (letters[i] === " ") continue;
        const a = turn + i * spread;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(rim, 0);
        ctx.rotate(Math.PI / 2);
        ctx.fillText(letters[i], 0, 0);
        ctx.restore();
      }
      // The middle word, never louder than the beat allows.
      ctx.font = `700 ${Math.max(6, u * lerp(0.05, 0.065, kick))}px ${MONO}`;
      ctx.fillStyle = PEACH;
      ctx.fillText("AURA", 0, u * 0.17);
    }

    ctx.restore();
  },
};

export default cell;
