import { type Cell, alpha, hash, MONO } from "../kit";

// SWARM as a command that keeps multiplying until the box is only texture.
// One Truchet tile rule, re-rolled on every beat like a sequencer step.
// Every fourth bar at high heat, the arcs give way to the word itself.

const P = Math.PI;
const BG = "#0d0d0d";
const YEL = "#ffd400";
const RED = "#ff3b30";
const WHT = "#ffffff";

// One Truchet tile: two quarter circles, each centred on a corner and
// joining two edge midpoints. Rule 0 and rule 1 are the two ways to weave it.
function tile(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rule: number) {
  const r = s / 2;
  // Each entry: centre x, centre y, start angle, end angle.
  const arcs = rule
    ? [
        [x, y + s, -P / 2, 0],
        [x + s, y, P / 2, P],
      ]
    : [
        [x, y, 0, P / 2],
        [x + s, y + s, P, (3 * P) / 2],
      ];
  for (const [cx, cy, a0, a1] of arcs) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.stroke();
  }
}

const cell: Cell = {
  title: "SWARM, woven until it is only texture",
  note: "Truchet tiles re-rolled every beat like a sequencer; SWARM multiplies, then the bar turns to texture.",
  draw(ctx, f) {
    const { w, h } = f;
    // Whole beats drive the sequencer, whole bars drive the density.
    const step = Math.floor(f.beat);
    const bar = Math.floor(f.beat / 4);
    // At high heat, every fourth bar the grid stops being arcs and is only the word.
    const texture = f.heat > 0.7 && bar % 4 === 3;
    // Quiet is a few big tiles; the drop is a dense mesh; every other bar thins out.
    const want = (22 + 110 * f.heat) * (bar % 2 ? 1 : 0.7);
    const s = Math.max(4, Math.sqrt((w * h) / want)); // tile size from the box area
    const cols = Math.ceil(w / s);
    const rows = Math.ceil(h / s);
    // The sequencer's playhead: one column per beat, wrapping round.
    const playCol = step % cols;

    ctx.save();
    // Opaque background, so every frame starts clean.
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    // A white flash on each kick, very faint.
    if (f.kick > 0.05) {
      ctx.fillStyle = alpha(WHT, 0.06 * f.kick);
      ctx.fillRect(0, 0, w, h);
    }
    // The playhead column, a faint yellow strip.
    ctx.fillStyle = alpha(YEL, 0.12);
    ctx.fillRect(playCol * s, 0, s, h);

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * s;
        const y = j * s;
        // The one rule, flipped by the beat; the playhead column flips too.
        const roll = hash(i * 131 + j * 911 + step * 7919 + f.seed * 104729);
        const rule = (roll < 0.5 ? 1 : 0) ^ (i === playCol ? 1 : 0);
        // Ink per tile: mostly yellow and white, with red coming in as heat rises.
        const pick = hash(i * 17 + j * 29 + bar * 3 + f.seed);
        const ink = pick < 0.1 + 0.4 * f.heat ? RED : pick < 0.6 ? YEL : WHT;

        if (texture) {
          // Texture bar: the tile is just the word, alternating SWARM and SWARMS.
          ctx.save();
          ctx.fillStyle = ink;
          ctx.font = `${Math.round(s * 0.24)}px ${MONO}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.translate(x + s / 2, y + s / 2);
          ctx.rotate(rule ? P / 2 : 0);
          ctx.fillText(rule ? "SWARMS" : "SWARM", 0, 0);
          ctx.restore();
          continue;
        }

        // Stroke thickens on the kick and wobbles with the bass.
        ctx.strokeStyle = ink;
        ctx.lineWidth = s * (0.08 + 0.07 * f.kick + 0.02 * f.wob);
        tile(ctx, x, y, s, rule);

        // Some tiles carry the word; more of them the hotter it gets.
        const lab = hash(i * 53 + j * 7 + step * 11 + 5);
        if (s >= 11 && lab < 0.04 + 0.3 * f.heat) {
          ctx.save();
          ctx.fillStyle = ink;
          ctx.font = `${Math.round(s * 0.26)}px ${MONO}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.translate(x + s / 2, y + s / 2);
          ctx.rotate(rule ? P / 2 : 0);
          ctx.fillText("SWARM", 0, 0);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  },
};

export default cell;
