import { type Cell, MONO, TAU, alpha, hash } from "../kit";

// Slop prompts on one side, execution on the other. Two families of rings
// (and, when hot, a family of lines) are laid over each other with gaps that
// are almost equal, so they beat into moire. Neither side is quite right.

// The four inks the brief allows. Every tint is alpha on one of these.
const BLACK = "#000000";
const WHITE = "#ffffff";
const GREY = "#8a8a8a";
const PINK = "#ff0055";

// Terms the writers keep sending, and terms the executors keep answering with.
const WRITE_TERMS = ["SLOP PROMPTS", "MAKE NO MISTAKES"];
const EXEC_TERMS = ["MEGA COOK", "SWARM IT HARD", "SUB-AGENTS", "LET HIM COOK"];

// One family of concentric rings round (x, y). Every `skip`th ring is left
// out: the executor going off script. skip = 0 keeps them all.
function ringsOf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gap: number,
  maxR: number,
  skip: number,
  ink: string,
  width: number,
) {
  const n = Math.min(70, Math.ceil(maxR / gap));
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 1; i <= n; i++) {
    if (skip > 0 && i % skip === 0) continue;
    const r = i * gap;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.stroke();
}

// One family of parallel lines at an angle, shifted by `offset` pixels.
// Long enough to cross the whole box whatever its shape.
function linesOf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  gap: number,
  offset: number,
  maxR: number,
  ink: string,
  width: number,
) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  const n = Math.min(40, Math.ceil(maxR / gap));
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = -n; i <= n; i++) {
    const d = i * gap + offset;
    const px = cx + nx * d;
    const py = cy + ny * d;
    ctx.moveTo(px - dx * maxR, py - dy * maxR);
    ctx.lineTo(px + dx * maxR, py + dy * maxR);
  }
  ctx.stroke();
}

const cell: Cell = {
  title: "Slop prompts, then the cook",
  note: "Two ring families beat into moire: one side writes, the other executes.",
  draw(ctx, f) {
    const { w, h, heat, seed, kick } = f;
    const unit = Math.min(w, h);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.hypot(w, h);

    // Sequencer clock: whole beats, whole bars, and the place inside the beat.
    const beat = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    const slot = beat % 4;
    const inBeat = f.beat - beat;

    ctx.save();
    // Repainted black every frame: no trails, so the moire stays crisp.
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, w, h);

    // A few hashed numbers per bar. Re-dealt every bar, so no two bars match.
    const deal = (k: number) => hash(bar * 97 + k * 13 + seed * 7);

    // Where the writer and the executor sit: re-dealt each bar, apart.
    const reach = unit * (0.1 + 0.2 * deal(0)) * (0.6 + 0.6 * heat);
    const a1 = deal(1) * TAU;
    const a2 = a1 + Math.PI * (0.6 + 0.8 * deal(2));
    const wx = cx + Math.cos(a1) * reach;
    const wy = cy + Math.sin(a1) * reach;
    const ex = cx + Math.cos(a2) * reach;
    const ey = cy + Math.sin(a2) * reach;

    // Gaps step on every beat (four settings a bar). The executor's gap is
    // slightly off the writer's, so the two families beat against each other.
    const gapW = unit * (0.018 + 0.003 * slot + 0.006 * deal(3));
    const gapE = gapW * (1.05 + 0.04 * heat);

    // The writer: white rings, always there, quiet at heat 0.
    const thin = Math.max(1, unit * 0.0018);
    ringsOf(ctx, wx, wy, gapW, maxR, 0, WHITE, thin);

    // The executor: grey rings that fade in as the show heats up. On odd
    // bars past the middle heat, every third ring is dropped (the rogue gaps).
    if (heat > 0.15) {
      const rogue = heat > 0.3 && bar % 2 === 1 ? 3 : 0;
      ringsOf(ctx, ex, ey, gapE, maxR, rogue, alpha(GREY, 0.35 + 0.65 * heat), thin);
    }

    // Hot: a third family of lines, stepped by the beat, crossing the lot.
    if (heat > 0.4) {
      const angle = deal(4) * TAU;
      const offset = (slot * gapE) / 4;
      linesOf(ctx, cx, cy, angle, gapW * 1.5, offset, maxR, alpha(GREY, 0.3 * heat), thin);
    }

    // The orchestrator's pink ring: one ring, drawn only when things are hot.
    // It breathes on the kick and jumps in size on each beat.
    if (heat > 0.6) {
      ctx.strokeStyle = PINK;
      ctx.lineWidth = Math.max(2, unit * 0.004);
      ctx.beginPath();
      ctx.arc(ex, ey, unit * (0.05 + 0.06 * slot) + unit * 0.04 * kick, 0, TAU);
      ctx.stroke();
    }

    // A pink scan line that travels down through each beat.
    if (heat > 0.2) {
      ctx.fillStyle = alpha(PINK, 0.55 * heat);
      ctx.fillRect(0, inBeat * h, w, Math.max(1, unit * 0.004));
    }

    // The two centres: white for the writer, pink for the executor.
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(wx, wy, unit * 0.01, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PINK;
    ctx.beginPath();
    ctx.arc(ex, ey, unit * (0.012 + 0.006 * kick), 0, TAU);
    ctx.fill();

    // Terms as texture, not captions: small, monospace, placed on each centre.
    if (heat > 0.1) {
      ctx.font = `${Math.max(8, unit * 0.028)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = WHITE;
      ctx.fillText(WRITE_TERMS[bar % 2], wx, wy - unit * 0.05);
      ctx.fillStyle = alpha(GREY, 0.9);
      ctx.fillText(EXEC_TERMS[bar % 4], ex, ey + unit * 0.07);
    }

    // The stamp: on every third bar, late in the beat, when hot enough.
    if (heat > 0.5 && bar % 3 === 0 && slot >= 2) {
      ctx.font = `${Math.max(10, unit * 0.05)}px ${MONO}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = PINK;
      ctx.fillText("IS IT FIXED?", w * 0.06, h * 0.94);
    }

    ctx.restore();
  },
};

export default cell;
