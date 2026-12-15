import { type Cell, MONO, TAU, clamp, hash } from "../kit";

// A fake terminal in fat rows: a tab bar with step lights, the boss's prompt
// (typed, then obediently ticked), and one very fat row that is the build: a
// white jeep rammed into a blue brick wall, on a progress bar of fifteen blocks.
// Each kick it rams and a row inverts; blasts go off; each bar or two rows swap.

const [BG, BLUE, ICE, WHITE] = ["#020812", "#49b6ff", "#b4f1ff", "#ffffff"];
const TABS = ["CARS", "MAIN", "CARS", "SCOPE", "CARS", "USAGE", "CARS", "TOKENS"]; // one a bar
const ASKS = ["IS IT FIXED", "USE GIT", "IS IT FIXED", "MAKE NO MISTAKES", "IS IT FIXED", "SWARMS OF AGENTS", "IS IT FIXED", "LET HIM COOK"];
const SHORT_ASKS = ["USE GIT", "ESCAPE", "USE GIT", "COOKING"]; // for narrow boxes

let spin = 0; // how far the wheels have turned, going nowhere

const cell: Cell = {
  title: "Fixed (Still in the Wall)",
  note: "A fat terminal keeps ticking IS IT FIXED while the jeep stays in the wall and things blow up for no reason.",
  draw(ctx, f) {
    const { w, h } = f;
    const unit = Math.min(w, h);
    const beatI = Math.max(0, Math.floor(f.beat));
    const p = clamp(f.beat - beatI); // how far through this beat
    const [inBar, bar] = [beatI % 4, Math.floor(beatI / 4)];
    const [heat, kick] = [clamp(f.heat), clamp(f.kick)];
    const hit = Math.pow(kick, 0.7) * (0.45 + 0.55 * heat); // how hard this kick lands
    spin += f.dt * (4 + 14 * heat + 6 * f.wob);
    // The layout: one scene row 6.5 blocks high, and two to four text rows.
    const u = Math.min((h * 0.6) / 6.5, w / 13); // one block of the scene
    const sceneH = u * 6.5;
    const nRows = Math.max(2, Math.floor((h - sceneH) / (h * 0.19)));
    const rowH = (h - sceneH) / nRows;
    const fs = rowH * 0.86; // capitals come out an eighth of the box high
    const cw = fs * 0.6; // one character
    const lw = Math.max(unit * 0.014, u * 0.16);
    const tall = w < h * 1.25;
    // Every two bars the scene takes another slot; a bar later the wall swaps sides.
    const slot = [1, nRows, 0][(Math.floor(bar / 2) + Math.floor(f.seed) + 1) % 3];
    const flip = Math.floor((bar + 1) / 2) % 2 === 1;
    // A block, filled or (hollow) outlined just inside its edge.
    const block = (x: number, y: number, bw: number, bh: number, solid: boolean) => {
      if (solid) ctx.fillRect(x, y, bw, bh);
      else ctx.strokeRect(x + lw / 2, y + lw / 2, bw - lw, bh - lw);
    };
    // Three points of a fat bent line: a chevron, or a tick.
    const bent = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
    };

    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.font = `700 ${fs}px ${MONO}`;
    ctx.lineWidth = lw;
    ctx.strokeStyle = BLUE;
    for (let i = 0; i < nRows; i++) {
      const y = i * rowH + (i >= slot ? sceneH : 0);
      const cy = y + rowH / 2;
      const struck = i === beatI % nRows; // the row this beat's kick inverts
      if (i === 0) {
        // Tab bar: an inverted label, then step lights. Struck, the band shoots across.
        const tab = TABS[bar % TABS.length];
        const pad = fs * 0.25;
        const tw = Math.min(ctx.measureText(tab).width, w - pad * 2);
        const labelW = tw + pad * 2;
        const bandW = labelW + (struck ? (w - labelW) * hit : 0);
        ctx.fillStyle = WHITE;
        ctx.fillRect(0, y + rowH * 0.08, bandW, rowH * 0.84);
        ctx.fillStyle = BG;
        ctx.fillText(tab, pad, cy + fs * 0.36, tw);
        const n = Math.floor((w - labelW - pad) / (rowH * 0.74));
        const pitch = (w - labelW - pad) / Math.max(1, n);
        const side = rowH * 0.5;
        for (let k = 0; k < n; k++) {
          const x = labelW + pad + k * pitch + (pitch - side) / 2;
          const on = k === beatI % n; // the light that steps along, one a beat
          const covered = x + side / 2 < bandW;
          ctx.fillStyle = covered ? BG : on ? WHITE : BLUE;
          block(x, cy - side / 2, side, side, on || covered || hash(k * 17 + bar * 5 + f.seed) < 0.55);
        }
      } else if (i < nRows - 1) {
        // A spare row (narrow boxes only): a fat progress bar of eight blocks, stepping each beat.
        const flash = struck ? Math.ceil(8 * hit) : 0;
        for (let k = 0; k < 8; k++) {
          ctx.fillStyle = k < flash ? WHITE : ICE;
          block((k + 0.12) * (w / 8), y + rowH * 0.2, (w / 8) * 0.76, rowH * 0.6, k < flash || k < (beatI * i + i * 3) % 9);
        }
      } else {
        // The prompt: typed over two beats, then ticked for two. It is always ticked.
        const ask = (tall ? SHORT_ASKS : ASKS)[bar % (tall ? SHORT_ASKS : ASKS).length];
        const shown = ask.slice(0, Math.ceil(((inBar + p) * ask.length) / 2));
        const done = inBar >= 2;
        const x0 = tall ? cw * 0.2 : cw * 1.6;
        const sx = Math.min(1, (w - x0 - cw * (tall ? 1.1 : 2.9)) / ctx.measureText(ask).width);
        const end = x0 + ctx.measureText(shown).width * sx;
        const [tickW, tickX] = tall ? [cw * 0.85, end + cw * 0.1] : [cw * 1.4, w - cw * 1.9];
        const bandW = struck ? w * hit : 0;
        // Drawn once in ink, then again inside the struck band with the inks swapped.
        for (let pass = 0; pass < (bandW > 1 ? 2 : 1); pass++) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, y, pass ? bandW : w, rowH);
          ctx.clip();
          ctx.fillStyle = ICE;
          if (pass) ctx.fillRect(0, y + rowH * 0.08, w, rowH * 0.84);
          ctx.strokeStyle = pass ? BG : WHITE;
          ctx.lineWidth = fs * 0.15;
          ctx.beginPath();
          if (!tall) bent(cw * 0.35, cy - fs * 0.3, cw * 1.05, cy, cw * 0.35, cy + fs * 0.3);
          if (done) bent(tickX, cy, tickX + tickW * 0.33, cy + fs * 0.26, tickX + tickW, cy - fs * 0.32);
          ctx.stroke();
          ctx.fillStyle = pass ? BG : WHITE; // the cursor: a fat block, blinking on half beats
          if (!(tall && done) && (!done || Math.floor(f.beat * 2) % 2 === 0)) ctx.fillRect(end + cw * 0.15, cy - fs * 0.4, cw * 0.75, fs * 0.8);
          ctx.fillStyle = pass ? BG : ICE;
          ctx.translate(x0, cy + fs * 0.36);
          ctx.scale(sx, 1);
          if (shown) ctx.fillText(shown, 0, 0);
          ctx.restore();
        }
      }
    }

    // The build: drawn facing right, and mirrored when the wall is on the left.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, slot * rowH, w, sceneH);
    ctx.clip();
    ctx.translate(flip ? w : 0, slot * rowH);
    ctx.scale(flip ? -1 : 1, 1);
    const wallW = Math.max(2.6 * u, 0.2 * w);
    const face = w - wallW + 0.3 * u * hit; // the wall's near face, shoved by each kick
    const roadY = 5.45 * u;
    const jx = face + u * (0.6 + hit) - 9 * u; // the jeep's back: each kick it rams deeper
    // Exhaust: square puffs shoved back along the road, a new one each beat.
    for (let k = 0; k < 7; k++) {
      const age = k + 1 - (1 - p) ** 3;
      const s = u * Math.min(2.2, 0.8 + 0.3 * age) * (0.85 + 0.3 * f.wob);
      const x = jx - u * (1.2 + 1.9 * age) - s;
      if (x + s < 0) break;
      ctx.fillStyle = k === 0 ? ICE : BLUE;
      ctx.fillRect(x, roadY - 0.2 * u - s - age * 0.3 * u, s, s);
    }
    // The jeep: spare tyre, body and bonnet, cab with two windows, two wheels spinning.
    ctx.save();
    ctx.translate(jx, -0.25 * u * kick);
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 2 * u, 9 * u, 2.1 * u);
    ctx.fillRect(1.4 * u, 0.3 * u, 4.6 * u, 1.8 * u);
    ctx.fillStyle = BG;
    ctx.fillRect(2 * u, 0.8 * u, 1.5 * u, 1.1 * u);
    ctx.fillRect(4 * u, 0.8 * u, 1.5 * u, 1.1 * u);
    ctx.fillRect(0.5 * u, 2.4 * u, 5.2 * u, 0.22 * u); // a stripe down the side
    ctx.strokeStyle = BG;
    ctx.lineWidth = 0.3 * u;
    ctx.fillStyle = ICE;
    ctx.fillRect(-0.7 * u, 1.7 * u, 0.6 * u, 1.9 * u);
    for (const wx of [2 * u, 7 * u]) {
      ctx.beginPath(); // a tyre; then one dark stroke for its arch and the quartered tread
      ctx.arc(wx, 4.2 * u, 1.25 * u, 0, TAU);
      ctx.fill();
      for (let k = 0; k < 2; k++) {
        const a = spin + (k * TAU) / 4;
        ctx.moveTo(wx - Math.cos(a) * 1.1 * u, 4.2 * u - Math.sin(a) * 1.1 * u);
        ctx.lineTo(wx + Math.cos(a) * 1.1 * u, 4.2 * u + Math.sin(a) * 1.1 * u);
      }
      ctx.stroke();
    }
    ctx.restore();
    // The road is the progress bar: fifteen blocks, one filled each beat, then it starts over.
    const pitch = (w - wallW) / 15;
    ctx.fillStyle = ICE;
    for (let k = 0; k < 15; k++) block((k + 0.14) * pitch, roadY, pitch * 0.72, u * 0.8, k < beatI % 16);
    // The wall: six courses of fat bricks, a hole where the nose went in. Hot, bricks light on the kick.
    const gap = Math.max(lw, 0.18 * u);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 40; c++) {
        const bx = face + (c - (r % 2) * 0.5) * 2 * u;
        if (bx > w) break;
        const xa = Math.max(bx, face + (r === 2 || r === 3 ? 1.9 * u : 0));
        if (bx + 2 * u - gap - xa < gap) continue;
        ctx.fillStyle = kick > 0.35 && hash(r * 31 + c * 7 + beatI * 13) < heat * 0.45 ? ICE : BLUE;
        ctx.fillRect(xa, (r * sceneH) / 6 + gap / 2, bx + 2 * u - gap - xa, sceneH / 6 - gap);
      }
    }
    ctx.restore();
    // Blasts nobody can explain: blocky diamonds anywhere at all, opening into rings.
    const booms = (inBar === 0 ? 1 : 0) + Math.floor(heat * 2.2);
    const e = unit * (0.05 + 0.03 * heat);
    const front = 2 + 1.6 * (1 - (1 - p) * (1 - p));
    for (let b = 0; b < booms; b++) {
      const s = beatI * 31 + b * 7 + Math.floor(f.seed) * 101;
      const bx = (0.15 + 0.7 * hash(s)) * w;
      const by = (0.15 + 0.7 * hash(s + 1)) * h;
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) {
          const d = Math.abs(i) + Math.abs(j);
          if (d > front || d < front - 2.4 + 2.2 * p) continue;
          ctx.fillStyle = BG; // a dark plate, so the blast shows over anything
          ctx.fillRect(bx + (i - 0.5) * e, by + (j - 0.5) * e, e, e);
          ctx.fillStyle = d < 2 ? WHITE : ICE;
          ctx.fillRect(bx + (i - 0.4) * e, by + (j - 0.4) * e, e * 0.8, e * 0.8);
        }
    }
    ctx.restore();
  },
};

export default cell;
