import { type Cell, SANS, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";
// The divine loot crate, built out of slabs and then torn. Two bone wings of
// five fat feathers run off both edges, a solid crate stands on a plinth and
// a floor, a thick halo rides the lid. Sixteen beats of ceremony: eight of
// rattling, four for the lid, four for what is inside. It is another TV.
//
// Coverage, in fractions of the box (landscape; the crate is 0.42w by 0.40h):
//   wings 10 feathers 0.15, crate 0.17, lid 0.05, plinth 0.05, floor 0.08,
//   halo 0.05, less the stencil 0.02 -> about 0.53 shut, at any heat.
//   Open adds the TV 0.04 and the rays 0.05 -> about 0.62; the tears only
//   move what is there, and their colour bars add 0.02 at full heat.
const VOID = "#0b0614";
const VIOLET = "#9b5cff";
const PINK = "#ff4fd8";
const BONE = "#f2f2f2";
// Stencils for the front of the crate: one picked every bar.
const LABELS = ["AURA", "TOKENS", "CREDITS", "USAGE", "MAIN", "SCOPE"];
// Feather lengths from the top one down, as fractions of the width.
const FEATHERS = [0.3, 0.25, 0.19, 0.13, 0.08];
// Where things stand on each of the sixteen beats (0 shut .. 1 done).
const wrap = (s: number) => ((s % 16) + 16) % 16;
const liftAt = (s: number) => clamp((wrap(s) - 7) / 4); // lid: beats 8 to 11
const tvAt = (s: number) => clamp((wrap(s) - 11) / 3); // TV: beats 12 to 14
const poseAt = (s: number) => (s & 1 ? -0.1 : 0.03); // wing tips up, then down
let roll = 0; // how far the scanlines have rolled, in pitches
const cell: Cell = {
  title: "Divine unboxing: another TV",
  note: "A winged, haloed loot crate opened with ceremony every sixteen beats. Inside: a TV. The lid is on day four.",
  draw(ctx, f) {
    const { w, h, dt, beat, kick, wob, heat, seed } = f;
    const unit = Math.min(w, h);
    const step = Math.floor(beat); // the sequencer's step
    const bar = Math.floor(beat / 4);
    const last = wrap(step) === 15; // the beat before it all starts again
    const q = Math.floor(beat * (heat > 0.5 ? 4 : 2)); // the glitch clock
    const e = smooth(0, 0.22, beat - step); // snap into each new step
    // Day four: on half the ceremonies the lid stops short and one wing sags.
    const tired = hash(Math.floor(beat / 16) * 7 + seed) < 0.5;
    const lift = lerp(liftAt(step - 1), liftAt(step), e) * (tired ? 0.7 : 1);
    const tvK = lerp(tvAt(step - 1), tvAt(step), e);
    const flap = lerp(poseAt(step - 1), poseAt(step), e);
    // Re-arranged on bars: the inks swap every two, the crate shifts every one.
    const swap = ((bar >> 1) & 1) === 1;
    const bodyInk = swap ? PINK : VIOLET;
    const trimInk = swap ? VIOLET : PINK;
    const cx = w * (0.5 + [-0.04, 0, 0.04][Math.floor(hash(bar * 31 + seed) * 3)]);
    const hw = w * (w < h ? 0.27 : 0.21); // half the crate: wider in a tall box
    const label = tvK > 0.5 && tired ? "ON BREAK" : LABELS[Math.floor(hash(bar * 17 + seed) * 6)];
    // The rattle builds through the first eight beats, in steps, on the wobble.
    const build = wrap(step) < 8 ? wrap(step) / 8 : 0;
    const rattle = build * (0.3 + 0.7 * wob) * (0.5 + 0.5 * heat);
    const shakeX = (hash(q * 5 + seed) - 0.5) * w * 0.05 * rattle;
    const sc = 1 + kick * (0.03 + 0.04 * heat); // every kick swells the lot
    const g = unit * (0.012 + 0.045 * heat * (0.25 + 0.75 * kick)); // colour split
    ctx.save();
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cx + shakeX, h * 0.92);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -h * 0.92);
    // Rays out of the open crate to the top corners, behind everything.
    if (tvK > 0.3) {
      ctx.fillStyle = alpha(trimInk, 0.65 + 0.3 * kick);
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(cx + s * hw * 0.9, h * 0.45);
        ctx.lineTo(cx + s * hw * 0.3, h * 0.45);
        ctx.lineTo(cx + s * w * 0.2, -h * 0.1);
        ctx.lineTo(cx + s * w * 0.6, -h * 0.1);
        ctx.closePath();
      }
      ctx.fill();
    }
    // Wings: five fat feathers a side, the long ones off the edge. They flap
    // on the beat, are dealt again every bar, and one of the ten is shoved.
    const fh = h * (0.074 + 0.012 * wob);
    const shoved = Math.floor(hash(step * 13 + seed) * 10);
    const wings = (off: number) => {
      ctx.beginPath();
      for (let n = 0; n < 10; n++) {
        const side = n < 5 ? -1 : 1;
        const i = n % 5;
        const len = FEATHERS[i] * (0.85 + 0.3 * hash(bar * 17 + n * 3 + seed));
        const push = n === shoved ? side * w * (0.03 + 0.07 * heat) : 0;
        const xi = cx + side * (hw + w * 0.02) + push + off;
        const xo = xi + side * len * w;
        const y0 = h * (0.14 + i * 0.1);
        const tip = (flap + (tired && side < 0 ? 0.05 : 0)) * h * (len / 0.3);
        ctx.moveTo(xi, y0);
        ctx.lineTo(xo, y0 + tip);
        ctx.lineTo(xo, y0 + tip + fh);
        ctx.lineTo(xi, y0 + fh);
        ctx.closePath();
      }
    };
    for (const [off, ink] of [[-g, alpha(PINK, 0.8)], [g, alpha(VIOLET, 0.8)], [0, BONE]] as const) {
      wings(off);
      ctx.fillStyle = ink;
      ctx.fill();
    }
    // The floor, edge to edge and then some, and the plinth on it.
    ctx.fillStyle = trimInk;
    ctx.fillRect(-w * 0.2, h * 0.92, w * 1.4, h * 0.2);
    ctx.fillStyle = BONE;
    ctx.fillRect(cx - hw * 1.45, h * 0.84, hw * 2.9, h * 0.085);
    // The TV, rising in three moves: a set with a smaller set on its screen.
    if (tvK > 0) {
      const ty = h * lerp(0.46, 0.25, tvK);
      ctx.fillStyle = BONE;
      ctx.fillRect(cx - hw * 0.75, ty, hw * 1.5, h * 0.24);
      ctx.fillStyle = VOID;
      ctx.fillRect(cx - hw * 0.6, ty + h * 0.03, hw * 1.2, h * 0.13);
      ctx.fillStyle = BONE;
      ctx.fillRect(cx - hw * 0.33, ty + h * 0.055, hw * 0.66, h * 0.08);
      ctx.fillStyle = q & 1 ? PINK : VIOLET;
      ctx.fillRect(cx - hw * 0.2, ty + h * 0.075, hw * 0.4, h * 0.04);
    }
    // The crate: one slab, white for a moment on every kick, with its stencil.
    ctx.fillStyle = bodyInk;
    ctx.fillRect(cx - hw, h * 0.44, hw * 2, h * 0.405);
    ctx.fillStyle = alpha(BONE, kick * (0.45 + 0.35 * heat));
    ctx.fillRect(cx - hw, h * 0.44, hw * 2, h * 0.405);
    ctx.fillStyle = trimInk;
    ctx.fillRect(cx - hw, h * 0.44, hw * 2, h * 0.045);
    ctx.fillStyle = VOID;
    ctx.font = `800 ${h * 0.17}px ${SANS}`; // capitals about 12% of the box
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, h * 0.67, hw * 1.8);
    // The lid: hops, then goes up in four moves. Tired, it rests on the TV.
    const lidY = h * (0.33 - 0.2 * lift - 0.03 * rattle * hash(q * 3 + 1));
    const lean = (tired ? 0.14 : 0.03) * lift * (step & 1 ? 1 : -1);
    ctx.save();
    ctx.translate(cx, lidY + h * 0.055);
    ctx.rotate(lean);
    ctx.fillStyle = bodyInk;
    ctx.fillRect(-hw * 1.14, -h * 0.055, hw * 2.28, h * 0.11);
    ctx.fillStyle = trimInk;
    ctx.fillRect(-hw * 1.14, h * 0.02, hw * 2.28, h * 0.035);
    ctx.restore();
    // The halo: a fat ring above the lid, tipping on each beat. Tired, it sags.
    const hy = lidY - h * (tired ? 0.1 : 0.12);
    const rx = hw * 0.9 * (1 + 0.12 * kick);
    const ry = Math.min(h * 0.06, hw * 0.4) * (1 + 0.12 * kick);
    const tilt = (step & 1 ? 0.1 : -0.1) + (tired ? 0.16 : 0);
    ctx.lineWidth = unit * (0.045 + 0.015 * wob);
    ctx.strokeStyle = alpha(bodyInk, 0.8);
    ctx.beginPath();
    ctx.ellipse(cx + g, hy + g, rx, ry, tilt, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = trimInk;
    ctx.beginPath();
    ctx.ellipse(cx, hy, rx, ry, tilt, 0, TAU);
    ctx.stroke();
    ctx.restore();
    // Tearing, out of this very frame. First the hit: on every kick a quarter
    // of the picture is shoved sideways, leaving a bar of colour behind.
    const kx = ctx.canvas.width / Math.max(1, w);
    const ky = ctx.canvas.height / Math.max(1, h);
    const over = last ? 1.8 : 1;
    const by = Math.floor(hash(step * 7 + seed) * 4) * h * 0.25;
    const bdx = Math.round((step & 1 ? 1 : -1) * w * (0.03 + 0.1 * heat) * kick * over);
    if (bdx !== 0) {
      ctx.drawImage(ctx.canvas, 0, by * ky, w * kx, h * 0.25 * ky, bdx, by, w, h * 0.25);
      ctx.fillStyle = alpha(step & 2 ? VIOLET : PINK, 0.85);
      ctx.fillRect(bdx > 0 ? 0 : w + bdx, by, Math.abs(bdx), h * 0.25);
    }
    // Then, when it is hot, thinner slabs torn on the glitch clock.
    for (let i = 0; i < Math.round(heat * 2); i++) {
      const sh = h * (0.06 + 0.1 * hash(q * 7 + i * 13 + seed));
      const y = hash(q * 11 + i * 5 + seed) * (h - sh);
      const dir = hash(q * 3 + i * 29 + seed) < 0.5 ? -1 : 1;
      const dx = Math.round(dir * w * (0.03 + 0.09 * heat) * (0.4 + 0.6 * kick) * over);
      ctx.drawImage(ctx.canvas, 0, y * ky, w * kx, sh * ky, dx, y, w, sh);
    }
    // And on most bars one column, a fifth of the width, riding the wobble.
    if (heat > 0.35 && hash(bar * 5 + seed) < 0.65) {
      const x = Math.floor(hash(bar * 9 + seed) * 5) * w * 0.2;
      const dy = Math.round((bar & 1 ? 1 : -1) * h * 0.09 * heat * (0.4 + 0.6 * wob));
      ctx.drawImage(ctx.canvas, x * kx, 0, w * 0.2 * kx, h * ky, x, dy, w * 0.2, h);
    }
    // Colour-split bars: a pink and a violet one, pulled apart, when it is hot.
    const bh = Math.max(h * 0.03, unit * 0.02);
    for (let i = 0; i < Math.round(heat * 2); i++) {
      const y = hash(q * 17 + i * 7 + seed) * (h - bh * 2);
      const x = hash(q * 5 + i * 3 + seed) * w * 0.5;
      const bw = w * (0.3 + 0.3 * hash(q + i * 11));
      ctx.fillStyle = alpha(PINK, 0.8);
      ctx.fillRect(x - g, y, bw, bh);
      ctx.fillStyle = alpha(VIOLET, 0.8);
      ctx.fillRect(x + g, y + bh, bw, bh);
    }
    // Scanlines, rolling down, faster when it is hot: dark bands, one fill.
    const pitch = Math.max(3, unit * 0.05);
    roll = (roll + dt * (0.3 + 0.9 * heat)) % 1;
    ctx.fillStyle = alpha(VOID, 0.25 + 0.15 * heat);
    ctx.beginPath();
    for (let y = (roll - 1) * pitch; y < h; y += pitch) ctx.rect(0, y, w, pitch * 0.3);
    ctx.fill();
    ctx.restore();
  },
};

export default cell;
