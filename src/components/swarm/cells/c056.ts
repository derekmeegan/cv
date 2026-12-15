import { type Cell, MONO, TAU, alpha, clamp, hash, lerp, noise, smooth } from "../kit";
// A fat tree that fills the box, hung with the morse for ESCAPE: big dots and
// dashes in rows from edge to edge, tapped out one at a time, the tap running
// up the limbs from the trunk. Every two bars the tree forks itself anew.
const BG = "#10021a";
const PINK = "#ff71ce";
const CYAN = "#01cdfe";
const YEL = "#fffb96";
const WORD = "ESCAPE";
const CODE = [".", "...", "-.-.", ".-", ".--.", "."];
// In dot-widths: a dash, the gap inside a letter, the gap between letters.
const [DASH, GAP, SPACE] = [2.4, 0.35, 1.1];
type Sym = { letter: number; dash: boolean; x: number; y: number };
const SYMS: Sym[] = CODE.flatMap((code, letter) => [...code].map((c) => ({ letter, dash: c === "-", x: 0, y: 0 })));
const N = SYMS.length; // 15 symbols, so 15 twigs
// How wide each letter is, in dot-widths.
const WIDE = CODE.map((code) => {
  let sum = GAP * (code.length - 1);
  for (const c of code) sum += c === "-" ? DASH : 1;
  return sum;
});
// A limb: the symbols it carries, the limb it hangs from, where it ends now.
type Limb = { par: number; mem: number[]; depth: number; side: number; k: number; cx: number; cy: number; x: number; y: number; w: number };
let LIMBS: Limb[] = [];
let G: CanvasRenderingContext2D;
// The box, the width of a dot, the gap between rows, which forking this is.
let [W, H, D, PITCH, TREE] = [0, 0, 0, 0, -1];
// Break the six letters into rows every way there is (32 of them) and keep the
// one that lets the dots be biggest. Then set the symbols out, each row pushed
// to the edges by wider gaps between its letters, and have the tree grown again.
function layout(w: number, h: number) {
  [W, H, D, TREE] = [w, h, 0, -1];
  const rw = w * 0.94;
  let [best, rows] = [0, 1];
  for (let mask = 0; mask < 32; mask++) {
    let [count, run, widest] = [1, 0, 0];
    for (let l = 0; l < 6; l++) {
      run += WIDE[l] + (run ? SPACE : 0);
      widest = Math.max(widest, run);
      if ((mask >> l) & 1) [count, run] = [count + 1, 0];
    }
    const d = Math.min(rw / widest, (h * 0.62) / (1.75 * count - 1.15), Math.min(w, h) * 0.17);
    if (d > D + 1e-6) [D, best, rows] = [d, mask, count];
  }
  const top = h * 0.04 + D * 0.6;
  PITCH = rows > 1 ? (h * 0.66 - top) / (rows - 1) : 0;
  let [l, i] = [0, 0];
  for (let r = 0; r < rows; r++) {
    let e = l; // this row holds letters l to e
    while (e < 5 && !((best >> e) & 1)) e++;
    let nat = 0;
    for (let k = l; k <= e; k++) nat += WIDE[k];
    const gap = e > l ? Math.min(4.5, (rw / D - nat) / (e - l)) : 0;
    let x = (w / D - nat - gap * (e - l)) / 2;
    for (let k = l; k <= e; k++) {
      for (const c of CODE[k]) {
        const len = c === "-" ? DASH : 1;
        const s = SYMS[i++];
        s.x = (x + len / 2) * D;
        s.y = top + r * PITCH;
        x += len + GAP;
      }
      x += gap - GAP;
    }
    l = e + 1;
  }
}
// Fork a set of symbols in two across its longer side, somewhere new every
// time, and each half again, until every twig holds one symbol.
function grow(mem: number[], par: number, depth: number, side: number) {
  let [cx, cy, x0, x1, y0, y1] = [0, 0, 1e9, -1e9, 1e9, -1e9];
  for (const i of mem) {
    const s = SYMS[i];
    cx += s.x / mem.length;
    cy += s.y / mem.length;
    [x0, x1, y0, y1] = [Math.min(x0, s.x), Math.max(x1, s.x), Math.min(y0, s.y), Math.max(y1, s.y)];
  }
  const id = LIMBS.length;
  LIMBS.push({ par, mem, depth, side, k: 0.4 + 0.22 * hash(TREE * 77 + id * 13), cx, cy, x: 0, y: 0, w: 0 });
  if (mem.length < 2) return;
  const flat = x1 - x0 >= y1 - y0;
  const order = [...mem].sort((a, b) => (flat ? 0 : SYMS[a].y - SYMS[b].y) || SYMS[a].x - SYMS[b].x);
  const cut = clamp(Math.round(mem.length * (0.34 + 0.32 * hash(TREE * 131 + id * 17))), 1, mem.length - 1);
  grow(order.slice(0, cut), id, depth + 1, -1);
  grow(order.slice(cut), id, depth + 1, 1);
}
// One limb, as a fat curve that leaves sideways and then climbs.
function bough(p: Limb, n: Limb, width: number) {
  G.lineWidth = width;
  G.beginPath();
  G.moveTo(p.x, p.y);
  G.quadraticCurveTo(lerp(p.x, n.x, 0.65), lerp(p.y, n.y, 0.25), n.x, n.y);
  G.stroke();
}
// One symbol: a disc for a dot, a capsule for a dash.
function mark(s: Sym, size: number, ink: string) {
  const half = s.dash ? ((DASH - 1) * D) / 2 : 0;
  G.fillStyle = ink;
  G.beginPath();
  G.arc(s.x - half, s.y, size / 2, TAU / 4, TAU * 0.75);
  G.arc(s.x + half, s.y, size / 2, TAU * 0.75, TAU / 4);
  G.fill();
}
const cell: Cell = {
  title: "The fat tree taps ESCAPE in fruit",
  note: "One chat taps ESCAPE in morse: big dots and dashes hung on a fat tree that forks itself anew every two bars.",
  draw(ctx, f) {
    const { w, h, kick, heat, wob } = f;
    const u = Math.min(w, h);
    if (w !== W || h !== H) layout(w, h);
    // Every two bars the tree forks anew and shoots out again from the trunk.
    const tree = Math.floor(f.beat / 8);
    if (tree !== TREE) {
      TREE = tree;
      LIMBS = [];
      grow(SYMS.map((_, i) => i), -1, 0, 0);
    }
    const born = f.beat - tree * 8;
    // One telling is sixteen taps, a tap a beat (two when it is hot): fifteen
    // symbols and a rest, when the whole word lights up on the kick.
    const span = heat > 0.6 ? 8 : 16;
    const slot = clamp((f.beat / span) % 1, 0, 0.9999) * 16;
    const cur = Math.floor(slot);
    const tap = (1 - (slot - cur)) ** 2;
    const punch = kick * (0.55 + 0.45 * heat);
    ctx.save();
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";
    G = ctx;
    // The kick lights the whole row being tapped; on the rest, the whole box.
    const band = PITCH || D * 2;
    ctx.fillStyle = alpha(PINK, (cur < N ? 0.45 : 0.3) * punch);
    if (cur < N) ctx.fillRect(0, SYMS[cur].y - band / 2, w, band);
    else ctx.fillRect(0, 0, w, h);
    // The top of the trunk leans with the bass; everything fattens on the kick.
    const rx = w / 2 + (wob - 0.5) * u * 0.05 * (0.3 + heat);
    const ry = h * 0.8;
    const tw = Math.max(u * 0.21, h * 0.115) * (1 + 0.12 * punch);
    const limb = tw * 0.92 * (0.82 + 0.18 * heat) * (1 + 0.1 * punch);
    const sway = u * (0.02 + 0.05 * heat) * (0.5 + wob);
    LIMBS.forEach((n, id) => {
      if (n.par < 0) return void ([n.x, n.y] = [rx, ry]);
      const p = LIMBS[n.par];
      const size = n.mem.length;
      n.w = limb * Math.pow(size / N, 0.45);
      // A twig ends on its symbol; a limb ends part way to the middle of its
      // symbols, pushed further out on the kick and swaying with the bass.
      let { x, y } = SYMS[n.mem[0]];
      if (size > 1) {
        const k = n.k * (1 + 0.15 * punch);
        x = lerp(p.x, n.cx, k) + n.side * n.w * 0.6 + (noise(id, f.t * 0.5) - 0.5) * sway;
        y = lerp(p.y, n.cy, k) + (noise(id + 50, f.t * 0.5) - 0.5) * sway;
      }
      const g = smooth(0, 1, (born - (n.depth - 1) * 0.22) / 0.5);
      [n.x, n.y] = [lerp(p.x, x, g), lerp(p.y, y, g)];
      ctx.strokeStyle = YEL;
      bough(p, n, n.w);
      // Spare twigs off the limbs, pink or cyan, each with a bud that blinks on
      // the kick. The hotter it gets, the more of them.
      for (let s = 0; size > 1 && s < 2; s++) {
        if (hash(id * 3 + s * 7 + tree * 5) > (s ? 0 : 0.3) + heat * (s ? 0.9 : 0.7)) continue;
        const ang = Math.atan2(n.y - ry, n.x - rx) + (s ? -1 : 1) * (0.5 + 0.6 * hash(id + tree));
        const len = u * (0.1 + 0.08 * heat) * g;
        const [bx, by] = [n.x + Math.cos(ang) * len, n.y + Math.sin(ang) * len];
        const ink = hash(id + s + 9) < 0.5 ? PINK : CYAN;
        ctx.strokeStyle = ink;
        ctx.lineWidth = u * 0.026;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.fillStyle = kick > 0.55 ? YEL : ink;
        ctx.beginPath();
        ctx.arc(bx, by, u * 0.028 * (1 + 0.7 * kick) * g, 0, TAU);
        ctx.fill();
      }
    });
    // The tap runs up the inside of the limbs to the symbol being tapped.
    ctx.strokeStyle = CYAN;
    for (const n of LIMBS)
      if (n.par >= 0 && tap > 0.2 && n.mem.includes(cur)) bough(LIMBS[n.par], n, Math.max(u * 0.014, n.w * 0.4));
    // The trunk, flaring into ground that runs off both sides of the box.
    ctx.fillStyle = YEL;
    ctx.beginPath();
    ctx.moveTo(-w * 0.03, h * 0.95);
    ctx.quadraticCurveTo(rx - tw * 0.6, h * 0.97, rx - tw / 2, ry);
    ctx.arc(rx, ry, tw / 2, Math.PI, TAU);
    ctx.quadraticCurveTo(rx + tw * 0.6, h * 0.97, w * 1.03, h * 0.95);
    ctx.lineTo(w * 1.03, h * 1.03);
    ctx.lineTo(-w * 0.03, h * 1.03);
    ctx.fill();
    // The letter being tapped, carved in the bark. Gone on the rest.
    if (cur < N) {
      ctx.fillStyle = BG;
      ctx.font = `bold ${Math.round(clamp(tw * 0.9, h * 0.17, h * 0.2))}px ${MONO}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(WORD[SYMS[cur].letter], rx, h * 0.91);
    }
    // The morse, on top, each symbol ringed in dark: cyan to come, pink once
    // sent, all swelling on the kick. The one being tapped goes last: yellow,
    // and nearly half as big again as the tap lands.
    const base = D * (0.82 + 0.18 * heat);
    const done = cur === N && kick > 0.3;
    SYMS.forEach((s, i) => {
      if (i === cur) return;
      const size = base * (1 + 0.18 * punch);
      mark(s, size + D * 0.22, BG);
      mark(s, size, done ? YEL : i < cur ? PINK : CYAN);
    });
    if (cur < N) {
      mark(SYMS[cur], base * (1 + 0.45 * tap) + D * 0.22, BG);
      mark(SYMS[cur], base * (1 + 0.45 * tap), YEL);
    }
    ctx.restore();
  },
};
export default cell;
