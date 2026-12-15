import { type Cell, SANS, alpha, clamp, hash, smooth } from "../kit";

// The divine loot crate, set as a poster in slab type, edge to edge.
// Top: two red words with a halo (one fat O pulled wide) between them; on
// each kick the other one is the plate.
// Middle: a gold crate (a lid word over a plate with a giant X cut out of it)
// with three pale word-planks a side for wings, out to both edges.
// Bottom: one red phrase across the whole width.
// Every two bars: wings held high, lid rattles, glare, the front drops away.
// It is a TV. It was a TV the last time too: the sky keeps the tally.
// Day four: the wings sag between kicks, one plank hangs off its hinge, the
// halo sits crooked, and while the TV is out the wings sink and the halo
// slips further, until the next ceremony.

const BG = "#120404";
const HOT = "#ff4d00";
const GOLD = "#ffb300";
const PALE = "#ffe9c9";
const INKS = [HOT, GOLD, PALE];
const CAP = 0.71; // how tall a capital is, as a share of the font size

// Wing planks, top to bottom (the bottom one is the short one).
const FEATHERS = [
  ["MEGA", "SWARM", "AURA"],
  ["MEGA", "COOK", "MAIN"],
  ["SWARM", "HARDER", "CARS"],
  ["CREDITS", "TOKENS", "AURA"],
];
const FLEN = [0.345, 0.345, 0.27]; // plank lengths, as shares of the width
const LID = ["AURA", "CREDITS", "MAIN", "TOKENS"];
// Either side of the halo, and along the floor: the hype before the reveal,
// the come-down after it.
const TOP_BEFORE = [["LET HIM", "COOK"], ["FAST", "MODE"], ["AGENT", "SWARM"], ["MEGA", "COOK"]];
const TOP_AFTER = [["SPEND", "LIMIT"], ["AUTO", "RELOAD"], ["USE", "GIT"], ["ON", "BREAK"]];
const FLOOR_BEFORE = ["MASS SWARMING", "COMPANY CARD", "MAKE NO MISTAKES", "GENERATIONAL PROMPTER"];
const FLOOR_AFTER = ["ANOTHER TV", "OVERCOOKED", "IS IT FIXED", "DAY FOUR"];
const SKY = ["AURA", "CREDITS", "SWARM", "TOKENS", "MEGA COOK"];
const STACK = ["MEGA COOK", "SPEND LIMIT", "AUTO-RELOAD", "OUT THE WAZOO", "SUB-AGENTS", "USAGE"];

let flap = 0; // the wings' lift: up fast on a kick, down slowly
let hits = 0; // kicks heard so far: plates and plain type swap on each one
let armed = true; // ready to hear the next kick

// A word or phrase made to fit the bar x..x+bw by y..y+bh. As a plate the
// bar is solid ink with the words cut out; otherwise the words are the ink,
// on the dark. `key` is a dark margin around it, so bars that touch stay apart.
function slab(
  ctx: CanvasRenderingContext2D, word: string, x: number, y: number,
  bw: number, bh: number, ink: string, plate: boolean, key: number,
) {
  const pad = bh * 0.05;
  ctx.fillStyle = BG;
  ctx.fillRect(x - key, y - key, bw + key * 2, bh + key * 2);
  if (plate) {
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, bw, bh);
  }
  ctx.font = `900 ${((bh - pad * 2) / CAP).toFixed(2)}px ${SANS}`;
  const mw = ctx.measureText(word).width || 1;
  ctx.save();
  ctx.translate(x + pad * 1.5, y + bh - pad);
  ctx.scale(Math.max(0.01, (bw - pad * 3) / mw), 1);
  ctx.fillStyle = plate ? BG : ink;
  ctx.fillText(word, 0, 0);
  ctx.restore();
}

const cell: Cell = {
  title: "Praise Be, Another TV",
  note: "A winged, haloed crate of slab type is opened with full ceremony every two bars. A TV, again. The wings are tired.",
  draw(ctx, f) {
    const { w, h, t, kick, heat, wob } = f;
    // The stage: widths come from w, heights from sh. A tall box gets a
    // square stage with words stacked above and below it.
    const sh = h < w * 1.16 ? h : w;
    const oy = (h - sh) / 2;
    const key = sh * 0.012;
    const lean = clamp((1.6 * sh) / w, 0.7, 1.3); // narrow boxes: wings go steeper

    if (armed && kick > 0.6) {
      hits++;
      armed = false;
    } else if (kick < 0.3) armed = true;
    flap += (kick - flap) * Math.min(1, f.dt * (kick > flap ? 45 : 5));

    // The ceremony, once every eight beats: pomp, then the lid, then the TV.
    const ci = Math.floor(f.beat / 8);
    const p = f.beat / 8 - ci;
    const sag = 0.5 + 0.5 * Math.sin(t * 0.37 + f.seed); // the slow droop of day four
    const pomp = smooth(0.28, 0.46, p) * (1 - smooth(0.5, 0.53, p));
    const up = smooth(0.5, 0.56, p) * (1 - smooth(0.93, 1, p));
    const burst = p >= 0.5 ? clamp(1 - (p - 0.5) * 10) ** 2 : 0;
    const after = up > 0.5;
    const hot = kick > 0.8 - 0.3 * heat; // the gold goes white-hot on the kick
    const gold = hot ? PALE : GOLD;

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    if (burst > 0.01) {
      // The divine glare as the front comes off.
      ctx.fillStyle = alpha(GOLD, burst * (0.3 + 0.3 * heat));
      ctx.fillRect(0, 0, w, h);
    }

    // The sky: five rows of giant dim words, pushed sideways by every kick,
    // every other row lit by it. Each TV won so far turns one row, from the
    // bottom up, into TV TV TV; after five the tally starts again.
    const rh = sh / 5;
    const tvs = Math.min(5, (ci % 5) + (after ? 1 : 0));
    ctx.font = `900 ${((rh * 0.86) / CAP).toFixed(2)}px ${SANS}`;
    for (let r = 0; r < 5; r++) {
      const isTv = 4 - r < tvs;
      const word = isTv ? "TV " : SKY[(r + ci) % SKY.length] + " ";
      const mw = ctx.measureText(word).width || 1;
      const slide = (r % 2 ? 1 : -1) * ((hits - kick) * 0.22 + t * 0.02) * mw;
      const lit = (r + hits) % 2 === 0 ? kick * (0.15 + 0.4 * heat) : 0;
      ctx.fillStyle = alpha(isTv ? GOLD : HOT, 0.2 + 0.06 * heat + 0.2 * pomp + lit);
      ctx.fillText(word.repeat(Math.ceil(w / mw) + 2), (((slide % mw) + mw) % mw) - mw, oy + (r + 0.93) * rh);
    }

    // The top band: two words, one of them a plate at a time. The halo
    // between them swells on the kick and squeezes them towards the edges.
    const halo = w * 0.135 * (1 + kick * (0.15 + 0.2 * heat) + 0.06 * wob); // half its width
    const tw = w * 0.465 - halo;
    const pair = (after ? TOP_AFTER : TOP_BEFORE)[ci % 4];
    slab(ctx, pair[0], w * 0.01, oy + sh * 0.015, tw, sh * 0.14, HOT, hits % 2 === 0, 0);
    slab(ctx, pair[1], w * 0.99 - tw, oy + sh * 0.015, tw, sh * 0.14, HOT, hits % 2 === 1, 0);

    // The figure stands on the floor line and swells up from it on the kick.
    const s = 1 + flap * (0.02 + 0.03 * heat);
    const cx = w / 2 + (hash(hits) - 0.5) * w * 0.03 * kick * heat;
    const Y = (k: number) => (k - 0.86) * sh; // a height on the stage, 0 top to 1 bottom

    // Wings: three planks a side, hinged on the crate, fanning open on the
    // kick and sinking after. One plank a side, a different one each kick,
    // is plain type, not a plate.
    const base = -0.1 - 0.08 * sag + 0.22 * pomp - 0.22 * up + flap * (0.1 + 0.16 * heat);
    const fan = 0.1 + 0.04 * pomp - 0.06 * up + flap * (0.05 + 0.07 * heat);
    const thick = sh * 0.172;
    const looseSide = ci % 2 ? -1 : 1; // the side whose bottom plank hangs loose
    const feather = (side: number, j: number, hang: number) => {
      const words = FEATHERS[(ci + (side > 0 ? 1 : 0)) % FEATHERS.length];
      const len = w * FLEN[j];
      const tilt = Math.min(0.8, (base + (2 - j) * fan) * lean) - hang;
      ctx.save();
      ctx.translate(side * w * 0.15, Y(0.4 + j * 0.18));
      ctx.rotate(-side * tilt);
      const x = side < 0 ? -len : w * 0.02;
      slab(ctx, words[j], x, -thick / 2, len - w * 0.02, thick, PALE, j !== hits % 3, key);
      ctx.restore();
    };

    ctx.save();
    ctx.translate(cx, oy + sh * 0.86);
    ctx.scale(s, s);
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) if (side !== looseSide || j < 2) feather(side, j, 0);

    // The loot. It is a TV. The screen flickers with the bass.
    const bx = -w * 0.18;
    const bw = w * 0.36;
    const bh = sh * 0.54;
    if (up > 0.01) {
      const m = sh * 0.04;
      ctx.fillStyle = HOT;
      ctx.fillRect(bx, Y(0.31), bw, bh);
      slab(ctx, "TV", bx + m, Y(0.31) + m, bw - m * 2, bh - m * 2, PALE, wob > 0.5, 0);
    }
    // The crate's front: a gold plate with an X cut out. It drops away.
    if (up < 0.99) slab(ctx, "X", bx, Y(0.31) + up * bh * 1.05, bw, bh, gold, true, key);

    // The lid: rattles before the reveal, then stays propped open.
    ctx.save();
    ctx.translate(-w * 0.2, Y(0.305));
    ctx.rotate(-0.2 * up * lean - pomp * kick * 0.1 * Math.sin(t * 47));
    slab(ctx, LID[ci % LID.length], 0, -sh * 0.135, w * 0.4, sh * 0.135, gold, true, key);
    ctx.restore();
    ctx.restore();

    // The halo: one O pulled wide, never quite straight, worse while the TV is out.
    const oh = sh * 0.125;
    ctx.save();
    ctx.translate(w / 2 + (sag - 0.5) * w * 0.03 + up * w * 0.03, oy + sh * (0.085 - 0.015 * kick + 0.03 * up));
    ctx.rotate(0.06 + 0.1 * (sag - 0.5) + 0.22 * up);
    ctx.font = `900 ${(oh / CAP).toFixed(2)}px ${SANS}`;
    const ow = ctx.measureText("O").width || 1;
    ctx.scale((halo * 2) / ow, 1);
    ctx.fillStyle = hot || pomp > 0.5 ? PALE : GOLD;
    ctx.fillText("O", -ow / 2, oh / 2);
    ctx.restore();

    // The floor: one phrase, edge to edge. Plate on one kick, plain the next.
    const phrase = (after ? FLOOR_AFTER : FLOOR_BEFORE)[ci % 4];
    slab(ctx, phrase, 0, oy + sh * 0.86, w, sh * 0.14, HOT, hits % 2 === 1, 0);

    // The loose plank hangs over the floor and swings with the bass.
    ctx.save();
    ctx.translate(cx, oy + sh * 0.86);
    ctx.scale(s, s);
    feather(looseSide, 2, 0.14 + 0.12 * sag + 0.18 * wob * (0.4 + 0.6 * heat));
    ctx.restore();

    // A tall box has room above and below the stage: terms stacked on top,
    // and underneath, the pile of TVs from the other days.
    const nb = oy > 1 ? Math.max(1, Math.round(oy / (sh * 0.16))) : 0;
    for (let k = 0; k < nb * 2; k++) {
      const low = k >= nb;
      const y = low ? oy + sh + ((k - nb) * oy) / nb : (k * oy) / nb;
      const word = low ? "TV TV TV" : STACK[(k + ci) % STACK.length];
      slab(ctx, word, 0, y, w, oy / nb, INKS[k % 3], (k + hits) % 2 === 0, 0);
    }
    ctx.restore();
  },
};

export default cell;
