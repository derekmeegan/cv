import { type Cell, MONO, SANS, TAU, alpha, clamp, hash, lerp } from "../kit";

// Cell 059: an impossible vehicle order. Six wheels, two doors, four seats,
// no back seats. The order escalates bar by bar: SEDAN, SUPERCAR, MONSTER
// TRUCK, TANK, MEGA COOK. Technique: moire. Line families and rings beat
// against each other, and the sequencer re-arranges them on every beat.

const BLACK = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const HOT = "#ff0055";

// The order sheet. Stages only go up, then the sheet starts again.
const ORDERS = ["SEDAN", "SUPERCAR", "MONSTER TRUCK", "TANK", "MEGA COOK"];

// One family of parallel lines across the whole box. The spacing is widened
// on big boxes so there are never more than about 120 lines in a family.
const lineFamily = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  angle: number,
  spacing: number,
  ink: string,
) => {
  const reach = Math.hypot(w, h) / 2;
  const gap = Math.max(spacing, (2 * reach) / 120);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  ctx.strokeStyle = ink;
  ctx.beginPath();
  for (let d = -reach; d <= reach; d += gap) {
    // Each line sits d out from the centre, along the normal, and runs both ways.
    const px = w / 2 - sa * d;
    const py = h / 2 + ca * d;
    ctx.moveTo(px - ca * reach, py - sa * reach);
    ctx.lineTo(px + ca * reach, py + sa * reach);
  }
  ctx.stroke();
};

const cell: Cell = {
  title: "Six wheels, two doors, no back seats",
  note: "An impossible vehicle order, escalating bar by bar from sedan to tank, as moire.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const heat = clamp(f.heat);

    // A bar is four beats. The sequencer re-arranges on each bar and steps
    // on each beat. The stage climbs every two bars.
    const bar = Math.floor(f.beat / 4);
    const step = Math.floor(f.beat) % 16;
    const stage = Math.floor(bar / 2) % ORDERS.length;
    const stageK = stage / (ORDERS.length - 1);
    // Each bar gets its own turn, so no two bars in a row look alike.
    const turn = hash(bar * 131 + f.seed) * TAU;

    ctx.save();
    // Opaque black over everything: no trails, every frame is fresh.
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, w, h);

    // Two line families a few degrees apart. Their spacing differs slightly,
    // so the interference between them is the moire. Angles step on beats.
    const angleA = turn * 0.25 + step * 0.012;
    const angleB = angleA + 0.03 + stageK * 0.14 + f.wob * 0.02;
    ctx.lineWidth = Math.max(1, unit * 0.0016);
    lineFamily(
      ctx,
      w,
      h,
      angleA,
      unit * lerp(0.04, 0.012, heat),
      alpha(WHITE, lerp(0.14, 0.45, heat)),
    );
    lineFamily(
      ctx,
      w,
      h,
      angleB,
      unit * lerp(0.043, 0.014, heat),
      heat > 0.6 ? alpha(HOT, 0.75) : alpha(GREY, 0.5),
    );

    // A hot ring on each kick, so the grid visibly punches.
    if (f.kick > 0.05) {
      ctx.strokeStyle = alpha(HOT, f.kick * 0.8);
      ctx.lineWidth = unit * 0.006;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, unit * (0.3 + 0.2 * (1 - f.kick)), 0, TAU);
      ctx.stroke();
    }

    // The vehicle. It grows as the order escalates.
    const vw = w * lerp(0.5, 0.78, stageK);
    const vh = Math.min(h * 0.26, vw * 0.42);
    const cx = w / 2;
    const baseY = h / 2 + vh * 0.15 + f.kick * unit * 0.012;
    const x0 = cx - vw / 2;
    const top = baseY - vh;

    ctx.save();
    // Every eighth bar the order comes back reversed. Nobody asked for that.
    if (bar % 8 === 7) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    // Body: a long low silhouette with a rounded roof.
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = Math.max(1, unit * 0.005);
    ctx.beginPath();
    ctx.moveTo(x0, baseY);
    ctx.lineTo(x0, top + vh * 0.45);
    ctx.quadraticCurveTo(x0 + vw * 0.1, top, x0 + vw * 0.35, top);
    ctx.lineTo(x0 + vw * 0.7, top);
    ctx.quadraticCurveTo(x0 + vw * 0.92, top, x0 + vw, top + vh * 0.45);
    ctx.lineTo(x0 + vw, baseY);
    ctx.closePath();
    ctx.stroke();

    // Two doors.
    ctx.lineWidth = Math.max(1, unit * 0.002);
    ctx.beginPath();
    for (const dx of [0.3, 0.6]) {
      ctx.moveTo(x0 + vw * dx, top + vh * 0.12);
      ctx.lineTo(x0 + vw * dx, baseY - vh * 0.12);
    }
    ctx.stroke();

    // Four seats, in hot blocks.
    ctx.fillStyle = alpha(HOT, 0.9);
    for (const sx of [0.34, 0.5, 0.66, 0.82]) {
      ctx.fillRect(x0 + vw * sx, top + vh * 0.35, vw * 0.1, vh * 0.3);
    }

    // The rear: an empty dashed box. No back seats were ordered.
    ctx.strokeStyle = GREY;
    ctx.setLineDash([unit * 0.01, unit * 0.01]);
    ctx.strokeRect(x0 + vw * 0.06, top + vh * 0.3, vw * 0.2, vh * 0.4);
    ctx.setLineDash([]);

    // Six wheels. Each is ringed, and the rings of neighbours beat together.
    const wr = unit * lerp(0.03, 0.065, stageK);
    for (let i = 0; i < 6; i++) {
      const wx = x0 + vw * (0.1 + i * 0.16);
      ctx.fillStyle = BLACK;
      ctx.strokeStyle = WHITE;
      ctx.beginPath();
      ctx.arc(wx, baseY, wr, 0, TAU);
      ctx.fill();
      ctx.stroke();

      // Six rings per wheel, a touch wider on every third wheel.
      ctx.strokeStyle = alpha(GREY, 0.55);
      ctx.lineWidth = Math.max(1, unit * 0.0015);
      ctx.beginPath();
      for (let k = 1; k <= 6; k++) {
        const r =
          wr * (0.2 + k * 0.12 * (1 + 0.04 * (i % 3))) +
          f.kick * wr * 0.08 * (k % 2);
        ctx.moveTo(wx + r, baseY);
        ctx.arc(wx, baseY, r, 0, TAU);
      }
      ctx.stroke();
    }
    ctx.restore();

    // The sequencer: sixteen steps across the bottom, one lit per beat.
    const sy = h * 0.9;
    const sw = (w * 0.8) / 16;
    for (let s = 0; s < 16; s++) {
      ctx.fillStyle = s === step ? HOT : alpha(WHITE, 0.15);
      ctx.fillRect(w * 0.1 + s * sw + sw * 0.15, sy, sw * 0.7, Math.max(2, unit * 0.018));
    }

    // Words, the swarm's own, in capitals. Only a few at a time.
    ctx.fillStyle = WHITE;
    ctx.textBaseline = "top";
    ctx.font = `${Math.max(8, unit * 0.045)}px ${MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(ORDERS[stage], w * 0.05, h * 0.05);
    if (bar % 2 === 1) {
      ctx.font = `bold ${Math.max(8, unit * 0.04)}px ${SANS}`;
      ctx.textAlign = "right";
      ctx.fillText("SWARM IT HARD", w * 0.95, h * 0.05);
    }
    if (heat > 0.5) {
      ctx.fillStyle = HOT;
      ctx.font = `${Math.max(8, unit * 0.03)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.fillText("MASS SWARMING", w / 2, h * 0.02);
    }
    ctx.restore();
  },
};

export default cell;
