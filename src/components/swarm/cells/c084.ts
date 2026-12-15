import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// An order that cannot be filled: six wheels, two doors, four seats, no back
// seats. A mandala of wheels, escalating sedan -> supercar -> tank every four
// bars. Quietly, one seat and one ghost wheel are not following the order.

const BG = "#1a1410";
const ORANGE = "#d97757";
const CREAM = "#f0e6d6";
const PEACH = "#ffb38a";

const TIERS = ["SEDAN", "SUPERCAR", "TANK"];

const cell: Cell = {
  title: "Order: six wheels, no back seats",
  note: "A wheel mandala fills an impossible car order, sedan to supercar to tank, while one seat goes rogue.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const bar = Math.floor(f.beat / 4);
    const tier = Math.floor(f.beat / 16) % 3;
    const up = tier + f.heat; // how escalated the order is
    // Every bar gets its own spoke count and twist, so no two bars match.
    const spokes = 5 + Math.floor(hash(bar * 31 + f.seed) * 6) + tier * 2;
    const twist = (hash(bar * 17 + 3) - 0.5) * 2;
    const punch = f.kick * f.kick;
    const spin = f.t * (0.3 + 0.5 * f.heat) * (bar % 2 ? 1 : -1);

    ctx.save();
    // Trails: thinner when the kick lands, so each hit smears outward.
    ctx.fillStyle = alpha(BG, 0.28 - 0.1 * punch);
    ctx.fillRect(0, 0, w, h);
    ctx.translate(cx, cy);
    ctx.lineCap = "round";

    // Radial burst: spokes shooting out from the middle on every kick.
    const rays = 18 + tier * 10 + Math.round(f.heat * 14);
    ctx.strokeStyle = alpha(PEACH, 0.35 + 0.5 * punch);
    ctx.lineWidth = Math.max(1, unit * 0.004 * (1 + 2 * punch));
    ctx.beginPath();
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + spin * 0.4;
      const r0 = unit * (0.1 + 0.05 * hash(i + bar));
      const r1 = unit * (0.2 + 0.28 * f.kick * hash(i * 3 + bar) + 0.08 * f.wob);
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    ctx.stroke();

    // Rings: more of them as the order escalates, breathing with the bass.
    ctx.lineWidth = Math.max(1, unit * 0.003);
    for (let i = 0; i < 3 + tier * 2; i++) {
      const r = unit * (0.09 + i * 0.065) * (1 + 0.07 * f.kick + 0.04 * f.wob * (i % 2 ? 1 : -1));
      ctx.strokeStyle = alpha(i % 2 ? ORANGE : CREAM, 0.25 + 0.15 * f.heat);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }

    // Tank tread: a ring of dashes that crawls, only from supercar up.
    if (tier > 0) {
      ctx.save();
      ctx.setLineDash([unit * 0.03, unit * 0.02]);
      ctx.lineDashOffset = -f.t * unit * 0.1 * (tier + 1);
      ctx.lineWidth = unit * (0.012 + 0.012 * tier);
      ctx.strokeStyle = alpha(ORANGE, 0.55);
      ctx.beginPath();
      ctx.ellipse(0, 0, unit * 0.43, unit * (0.43 - 0.1 * (tier === 2 ? 0 : 1)), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // Six wheels around the middle, each a tyre, a hub and spokes.
    const wr = unit * (0.075 + 0.015 * tier) * (1 + 0.25 * punch);
    const orbit = unit * (0.3 + 0.03 * Math.sin(f.t * 0.8) + 0.03 * f.heat);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + spin * 0.25 + twist * 0.3 * f.heat * Math.sin(f.beat * 0.5);
      const x = Math.cos(a) * orbit;
      const y = Math.sin(a) * orbit;
      const roll = a * 2 + f.t * (1.5 + 3 * f.heat) * (k % 2 ? 1 : -1) + punch * twist * 2;
      ctx.strokeStyle = k % 3 === 0 ? CREAM : ORANGE;
      ctx.lineWidth = wr * 0.28;
      ctx.beginPath();
      ctx.arc(x, y, wr, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, unit * 0.003);
      ctx.strokeStyle = PEACH;
      ctx.beginPath();
      for (let s = 0; s < spokes; s++) {
        const b = roll + (s / spokes) * TAU;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(b) * wr * 0.85, y + Math.sin(b) * wr * 0.85);
      }
      ctx.stroke();
    }

    // The rogue: a seventh wheel nobody ordered, creeping the wrong way.
    const ga = -spin * 0.7 + 1;
    const gr = orbit * (1.35 + 0.1 * Math.sin(f.t));
    ctx.strokeStyle = alpha(CREAM, 0.15 + 0.4 * smooth(0.3, 1, f.heat));
    ctx.lineWidth = wr * 0.12;
    ctx.beginPath();
    ctx.arc(Math.cos(ga) * gr, Math.sin(ga) * gr, wr * 0.8, 0, TAU);
    ctx.stroke();

    // Two doors: arcs on opposite sides that swing open on the kick.
    ctx.lineWidth = unit * 0.016;
    ctx.strokeStyle = CREAM;
    for (let d = 0; d < 2; d++) {
      const base = d * Math.PI + spin * 0.1;
      const swing = 0.5 * f.kick * (d ? -1 : 1) + 0.1 * Math.sin(f.t * 2 + d);
      ctx.beginPath();
      ctx.arc(0, 0, unit * 0.2, base - 0.45 + swing, base + 0.45 + swing * 1.6);
      ctx.stroke();
    }

    // Four seats up front, none at the back (the bottom stays empty).
    // One of them quietly wanders off as the heat comes up.
    for (let s = 0; s < 4; s++) {
      const a = -Math.PI / 2 + (s - 1.5) * 0.5;
      const rogue = s === 2 ? smooth(0.2, 1, f.heat) * unit * 0.25 * (0.5 + 0.5 * Math.sin(f.t * 0.7)) : 0;
      const r = unit * 0.13 + rogue;
      const sz = unit * (0.035 + 0.02 * f.kick);
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2 + (s === 2 ? f.t * f.heat : 0));
      ctx.fillStyle = s === 2 ? PEACH : ORANGE;
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = BG;
      ctx.fillRect(-sz / 2, sz * 0.15, sz, sz * 0.12);
      ctx.restore();
    }

    // Words: the tier of the order in the middle, MEGA COOK around the rim.
    ctx.fillStyle = CREAM;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${Math.max(6, unit * (0.035 + 0.01 * f.kick))}px ${MONO}`;
    ctx.fillText(TIERS[tier], 0, unit * 0.02 + Math.sin(f.t * 3) * f.heat * unit * 0.01);
    ctx.fillStyle = alpha(PEACH, clamp(lerp(0.3, 1, f.heat)));
    ctx.font = `bold ${Math.max(6, unit * 0.03)}px ${MONO}`;
    const word = tier === 2 ? "OVERCOOKED " : "MEGA COOK ";
    for (let i = 0; i < word.length; i++) {
      const a = (i / word.length) * TAU - spin * 0.6;
      const r = unit * 0.47;
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(word[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  },
};

export default cell;
