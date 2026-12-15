import { type Cell, SANS, TAU, alpha, clamp, hash, smooth } from "../kit";

// Two departments on strike, day four. Each is a column of words facing the
// other across a gap. The gap holds one huge word they both want: SCOPE.
// Tired: the signs sag, doze off and sit low. Each kick gives one lurch
// toward the middle, then they slump back. Heat crowds the columns together.

const BG = "#120404";
const RED = "#ff4d00";
const GOLD = "#ffb300";
const CREAM = "#ffe9c9";

// The words each department is holding up.
const LEFT = ["GRAPHICS", "ISLAND", "CARS", "CONTEXT", "MAIN", "CREDITS", "USAGE", "TOKENS", "COOKING", "AURA"];
const RIGHT = ["FUNCTIONALITY", "SUB-AGENTS", "DEPARTMENTS", "ON BREAK", "SPEND LIMIT", "MEGA COOK", "CODE WORDS", "ON STRIKE", "SWARM", "VIBESLOP"];

const cell: Cell = {
  title: "Day Four: Give Us SCOPE",
  note: "Two departments, two columns of tired signs, one word they will not work without.",
  draw(ctx, f) {
    const { w, h, t, beat, kick, wob, heat } = f;
    const unit = Math.min(w, h);
    const bar = Math.floor(beat / 8); // words change every two bars: slowly
    const rows = 5 + Math.round(heat * 5);
    const rowH = h / rows;
    const pad = unit * 0.03;
    // The gap closes as the heat goes up.
    const gap = w * (0.3 - 0.14 * heat);

    ctx.save();
    ctx.fillStyle = alpha(BG, 0.55 - 0.2 * kick);
    ctx.fillRect(0, 0, w, h);
    ctx.textBaseline = "middle";

    // The word in the middle, turned on its side, outlined, filling on the kick.
    const big = Math.min(h * 0.9, w * 1.1) * (0.5 + 0.1 * kick);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.font = `900 ${big * 0.5}px ${SANS}`;
    // Heat splits it into echoes; at rest it is one faint word.
    const echoes = 1 + Math.round(heat * 3);
    for (let e = echoes - 1; e >= 0; e--) {
      const off = e * unit * 0.025 * (1 + wob);
      ctx.strokeStyle = alpha(e % 2 ? GOLD : RED, 0.35 + 0.1 * e);
      ctx.lineWidth = Math.max(1, unit * 0.006);
      ctx.strokeText("SCOPE", off, off * 0.6);
    }
    ctx.fillStyle = alpha(CREAM, 0.05 + 0.4 * kick * kick);
    ctx.fillText("SCOPE", 0, 0);
    ctx.restore();

    // A little question under it, too tired to be loud.
    ctx.textAlign = "center";
    ctx.font = `700 ${unit * 0.045}px ${SANS}`;
    ctx.fillStyle = alpha(CREAM, 0.35 + 0.3 * Math.sin(t * 1.3));
    ctx.fillText("SCOPE?", w / 2, h - unit * 0.04);

    // The two columns of signs.
    for (let side = 0; side < 2; side++) {
      const list = side ? RIGHT : LEFT;
      const dir = side ? -1 : 1; // lurch toward the middle
      for (let i = 0; i < rows; i++) {
        const id = i + side * 17;
        // Whether this sign has dozed off: slow, and different per row.
        const doze = smooth(0.55, 0.9, Math.sin(t * 0.21 + hash(id) * TAU) * 0.5 + 0.5);
        const word = list[(i + bar * (1 + side) + Math.floor(hash(bar * 7 + id) * 3)) % list.length];
        const colW = (w - gap) / 2 - pad;
        // Font fits the column and the row.
        const size = Math.min(rowH * 0.78, (colW / word.length) * 1.55) * (1 - 0.18 * doze);
        // Slumps down and tilts as it dozes; day-four sway.
        const sag = doze * rowH * 0.22 + Math.sin(t * 0.7 + id) * rowH * 0.03;
        const tilt = dir * (doze * 0.12 + Math.sin(t * 0.5 + id * 2) * 0.015);
        // Lurch inward on the kick, bigger when hot, wobble on the bass.
        const lurch = dir * kick * unit * (0.03 + 0.07 * heat) * (0.6 + hash(id + bar));
        const jitter = heat * heat * (hash(id + Math.floor(t * 12)) - 0.5) * unit * 0.03 * wob;
        const x = side ? w - pad - lurch + jitter : pad + lurch + jitter;
        const y = rowH * (i + 0.5) + sag;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.textAlign = side ? "right" : "left";
        ctx.font = `800 ${size}px ${SANS}`;
        // Colour by row: gold, red, cream, and a faded middle when asleep.
        const ink = (i + side) % 3 === 0 ? GOLD : (i + side) % 3 === 1 ? RED : CREAM;
        ctx.fillStyle = alpha(ink, (0.85 - 0.5 * doze) * (0.75 + 0.25 * kick));
        ctx.fillText(word, 0, 0);
        // On the kick the word is struck through: a strike, literally.
        if (kick > 0.3 && hash(id + Math.floor(beat)) < 0.35 + heat * 0.4) {
          const len = size * word.length * 0.58;
          ctx.fillRect(side ? -len : 0, -size * 0.03, len, Math.max(2, size * 0.07));
        }
        ctx.restore();
      }
    }

    // Day-four tally in a corner: four slashes, the fourth laid across the rest.
    ctx.strokeStyle = alpha(CREAM, 0.7);
    ctx.lineWidth = Math.max(1.5, unit * 0.006);
    const tx = unit * 0.06;
    const ty = h - unit * 0.1;
    const th = unit * 0.06;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      ctx.moveTo(tx + k * th * 0.4, ty);
      ctx.lineTo(tx + k * th * 0.4, ty + th);
    }
    ctx.moveTo(tx - th * 0.2, ty + th * 0.9);
    ctx.lineTo(tx + th * 1.4, ty + th * 0.1);
    ctx.stroke();

    ctx.restore();
    // keep clamp in use for a safe floor on the alpha of the wash
    void clamp(0);
  },
};

export default cell;
