import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, smooth } from "../kit";

// A diamond yard of studded bricks, built up and knocked down every two
// bars. One red stack, never the same one twice, taps ESCAPE in morse with
// its top stud while the others are busy being rebuilt; when the yard is
// knocked flat, it alone lifts off and leaves.

const BG = "#0d0d0d";
const YEL = "#ffd400";
const RED = "#ff3b30";
const WHT = "#ffffff";

// The message, one entry per morse unit: lit or not, and which letter.
const WORD = "ESCAPE";
const CODE: Record<string, string> = { E: ".", S: "...", C: "-.-.", A: ".-", P: ".--." };
const lit: boolean[] = [];
const letterOf: number[] = [];
for (let l = 0; l < WORD.length; l++) {
  const marks = CODE[WORD[l]];
  for (let m = 0; m < marks.length; m++) {
    const n = marks[m] === "." ? 1 : 3;
    for (let k = 0; k < n; k++) { lit.push(true); letterOf.push(l); }
    for (let k = 0; k < (m < marks.length - 1 ? 1 : 3); k++) { lit.push(false); letterOf.push(l); }
  }
}
for (let k = 0; k < 4; k++) { lit.push(false); letterOf.push(-1); } // word gap

const N = 5; // the yard is N by N

const cell: Cell = {
  title: "Escape, in Morse, One Brick at a Time",
  note: "Everyone builds; one red stack quietly taps ESCAPE in morse code and lifts off when the yard is knocked down.",
  draw(ctx, f) {
    const { w, h, beat, wob, heat, kick, t } = f;
    const unit = Math.min(w, h);
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);

    // The morse clock: two units a beat, faster when hot.
    const rate = 2 + Math.round(heat * 2);
    const u = Math.floor(beat * rate);
    const on = lit[((u % lit.length) + lit.length) % lit.length];
    const letter = letterOf[((u % lit.length) + lit.length) % lit.length];

    // The letter being tapped, huge and faint behind everything.
    if (letter >= 0) {
      ctx.fillStyle = alpha(YEL, (on ? 0.16 : 0.05) + 0.1 * heat);
      ctx.font = `900 ${Math.round(unit * 0.9)}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(WORD[letter], w / 2, h * 0.48);
    }

    // The wobble opens and closes the diamond.
    const k = lerp(0.34, 0.66, wob);
    const maxH = 2 + Math.round(heat * 3);
    const a = Math.min(w / (2 * N + 1.2), h / (2 * N * k + maxH * 0.75 + 2.4));
    const hb = a * lerp(0.5, 0.85, wob);
    const ox = w / 2;
    const oy = h / 2 - (N * a * k) + maxH * hb * 0.45;

    // Two bars a cycle; each cycle picks new heights and a new escapee.
    const cyc = Math.floor(beat / 8);
    const p = (beat / 8) - cyc;
    const fall = smooth(0.8, 1, p); // the knockdown
    const esc = Math.floor(hash(cyc * 13 + 5) * N * N);
    const dirx = hash(cyc * 7 + 1) < 0.5 ? -1 : 1;

    // Faint floor diamond.
    ctx.strokeStyle = alpha(WHT, 0.12);
    ctx.lineWidth = Math.max(1, unit * 0.003);
    ctx.beginPath();
    ctx.moveTo(ox, oy - a * k);
    ctx.lineTo(ox + N * a, oy + (N - 1) * a * k);
    ctx.lineTo(ox, oy + (2 * N - 1) * a * k);
    ctx.lineTo(ox - N * a, oy + (N - 1) * a * k);
    ctx.closePath();
    ctx.stroke();

    // One studded brick: top diamond, two sides, a stud.
    const brick = (cx: number, cy: number, ink: string, o: number, stud: string) => {
      const s = a * 0.94, sk = s * k;
      ctx.fillStyle = alpha(ink, 0.42 * o);
      ctx.beginPath();
      ctx.moveTo(cx - s, cy); ctx.lineTo(cx, cy + sk); ctx.lineTo(cx, cy + sk + hb); ctx.lineTo(cx - s, cy + hb);
      ctx.fill();
      ctx.fillStyle = alpha(ink, 0.22 * o);
      ctx.beginPath();
      ctx.moveTo(cx + s, cy); ctx.lineTo(cx, cy + sk); ctx.lineTo(cx, cy + sk + hb); ctx.lineTo(cx + s, cy + hb);
      ctx.fill();
      ctx.fillStyle = alpha(ink, 0.75 * o);
      ctx.beginPath();
      ctx.moveTo(cx, cy - sk); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + sk); ctx.lineTo(cx - s, cy);
      ctx.fill();
      ctx.fillStyle = stud;
      ctx.beginPath();
      ctx.ellipse(cx, cy - hb * 0.12, s * 0.38, s * 0.38 * k, 0, 0, TAU);
      ctx.fill();
    };

    // Back to front, bottom to top, so nearer bricks cover farther ones.
    let drawn = 0;
    let escTop = { x: ox, y: oy };
    for (let d = 0; d <= 2 * (N - 1); d++) {
      for (let i = 0; i < N; i++) {
        const j = d - i;
        if (j < 0 || j >= N) continue;
        const c = i * N + j;
        const isEsc = c === esc;
        const r = hash(cyc * 101 + c * 17);
        const tall = isEsc ? maxH + 1 : 1 + Math.floor(r * maxH);
        const ink = isEsc ? RED : r > 0.82 ? YEL : WHT;
        for (let lv = 0; lv < tall && drawn < 85; lv++) {
          // Built in from above, roughly level by level.
          const ta = ((lv + hash(c * 31 + lv + cyc) * 0.9) / (maxH + 2)) * 0.72;
          const drop = 1 - smooth(ta, ta + 0.07, p);
          const o = smooth(ta, ta + 0.02, p);
          if (o <= 0) continue;
          // The wobble bends every stack sideways, more the higher it goes.
          const bend = Math.sin(lv * 0.9 + t * 3 + c) * wob * a * 0.12 * lv;
          let x = ox + (i - j) * a + bend;
          let y = oy + (i + j) * a * k - lv * hb - drop * h * 0.6;
          y -= kick * hb * 0.25 * heat * hash(c + lv * 9);
          x += (hash(c * 5 + lv + Math.floor(t * 24)) - 0.5) * a * 0.25 * heat * heat;
          let fade = o;
          if (isEsc) {
            y -= fall * fall * h * 1.2; // the escapee leaves upward
          } else {
            const fly = hash(c * 3 + lv * 11);
            x += dirx * fall * a * (1.5 + lv + fly * 3);
            y += fall * fall * h * (0.3 + fly * 0.5);
            fade *= 1 - fall;
          }
          if (fade <= 0.01) continue;
          const top = isEsc && lv === tall - 1;
          const stud = top && on ? YEL : alpha(ink, 0.95 * fade);
          brick(x, y, ink, fade, stud);
          drawn++;
          if (top) escTop = { x, y };
        }
      }
    }

    // The tap itself: a beam off the red stack's top stud.
    if (on) {
      const g = a * (0.5 + 0.6 * wob + 0.5 * heat);
      ctx.fillStyle = alpha(YEL, 0.35 + 0.4 * heat);
      ctx.beginPath();
      ctx.moveTo(escTop.x - g * 0.25, escTop.y);
      ctx.lineTo(escTop.x - g, escTop.y - unit);
      ctx.lineTo(escTop.x + g, escTop.y - unit);
      ctx.lineTo(escTop.x + g * 0.25, escTop.y);
      ctx.fill();
    }

    // The ticker: the last stretch of the message scrolling along the floor.
    const span = 40;
    const cw = w / span;
    const ty = h - unit * 0.06;
    const th = Math.max(1, unit * 0.022);
    const frac = beat * rate - u;
    ctx.fillStyle = YEL;
    ctx.beginPath();
    for (let q = 0; q < span; q++) {
      const idx = (((u - q) % lit.length) + lit.length) % lit.length;
      if (!lit[idx]) continue;
      const x = w - (q + frac) * cw;
      ctx.rect(x - cw, ty - th / 2, cw * 0.98, th);
    }
    ctx.fill();

    // Overeager labelling, only when there is room to read it.
    if (unit > 160) {
      ctx.font = `700 ${Math.round(unit * 0.035)}px ${MONO}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = alpha(WHT, 0.5);
      ctx.fillText(fall > 0.2 ? "ESCAPE" : "MORSE CODE", unit * 0.04, unit * 0.04);
      ctx.textAlign = "right";
      ctx.fillStyle = alpha(RED, clamp(0.3 + heat));
      ctx.fillText(heat > 0.6 ? "OVERCOOKED" : "LET HIM COOK", w - unit * 0.04, unit * 0.04);
    }
    ctx.restore();
  },
};

export default cell;
