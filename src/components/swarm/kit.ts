/* ==========================================================================
   The swarm's kit: what every cell is given, and the few tools they share.

   A cell is one small picture that moves, written by one agent of a hundred
   (cells/c000.ts to c099.ts). The show (show.tsx) gives each cell a canvas
   of its own and asks it to draw, again and again, telling it how far the
   music has got.

   THE CONTRACT, for whoever writes a cell:

   - One file, cells/cNNN.ts, that imports only from "../kit" and ends with
     `export default cell;`, where `cell` is a Cell.
   - draw(ctx, f) paints the whole box, 0..f.w by 0..f.h, in CSS pixels.
     Nobody clears the canvas for you: start every frame by painting over
     all of it (opaque, or translucent if you want trails).
   - The box can be any size from 40 to 2400 pixels a side and any shape
     from 1:2 to 2:1, and it changes while you run. Take every length from
     f.w, f.h or Math.min(f.w, f.h): no fixed pixel sizes.
   - Keep what you need between frames in variables of the module, made
     the first time draw runs and made again when the box changes size.
     Move things by f.dt. Frames get skipped: never count them.
   - Only the 2D canvas: no DOM, no window, no document, no timers, no
     images, no fetch. Not ctx.filter, shadowBlur, getImageData,
     putImageData, createImageData or createPattern: they are slow or
     missing somewhere. ctx.drawImage(ctx.canvas, ...) is allowed, for
     feedback, at most four times a frame.
   - Cheap: at most 400 fills, strokes and texts a frame, and 6000 path
     segments, at any size. Whatever you set on ctx, leave it as you found
     it (save and restore).
   - Words you draw are the swarm's terms (the list in your brief: SWARM,
     MEGA COOK, SUB-AGENTS and the rest) or your own. Terms, not
     transcripts: no whole sentences lifted from the stream. No profanity,
     nobody's face or likeness, no logos or brand marks, no characters
     from existing games or shows.
   ========================================================================== */

/** What a cell is told every time it is asked to draw. */
export interface Frame {
  /** Seconds since this cell was first shown. */
  t: number;
  /** Seconds since it last drew: never more than a tenth. */
  dt: number;
  /** The box, in CSS pixels: draw inside 0..w by 0..h. */
  w: number;
  h: number;
  /** Beats since the music started (140 a minute), fraction and all. */
  beat: number;
  /** 1 on each kick drum, falling to 0 before the next. */
  kick: number;
  /** The bass wobbling: 0..1. */
  wob: number;
  /** How hard the show is going: 0 when it is quiet, 1 at the drop. */
  heat: number;
  /** The cell's own number, 0..99: the same every frame. */
  seed: number;
}

export interface Cell {
  /** What it is called: 40 characters at most. */
  title: string;
  /** One line on what it is riffing on: 120 characters at most. */
  note: string;
  draw(ctx: CanvasRenderingContext2D, f: Frame): void;
}

export const TAU = Math.PI * 2;

/** Typefaces a canvas can count on. */
export const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
export const SANS = "system-ui, -apple-system, Helvetica, Arial, sans-serif";

export const clamp = (x: number, lo = 0, hi = 1) =>
  x < lo ? lo : x > hi ? hi : x;

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 0 below `lo`, 1 above `hi`, and a smooth step between. */
export const smooth = (lo: number, hi: number, x: number) => {
  const k = clamp((x - lo) / (hi - lo));
  return k * k * (3 - 2 * k);
};

/** A number in 0..1 from any number: the same one every time. */
export const hash = (n: number) => {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/** A run of numbers in 0..1 that is the same for the same seed. */
export const rng = (seed: number) => {
  let a = (seed * 0x9e3779b1 + 0x6d2b79f5) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

/** Smooth noise in 0..1 over a plane (give it a third number to move it). */
export const noise = (x: number, y: number, z = 0) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = x - xi;
  const yf = y - yi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const s = zf * zf * (3 - 2 * zf);
  const at = (i: number, j: number, k: number) =>
    hash(i * 374761393 + j * 668265263 + k * 1274126177);
  const face = (k: number) =>
    lerp(
      lerp(at(xi, yi, k), at(xi + 1, yi, k), u),
      lerp(at(xi, yi + 1, k), at(xi + 1, yi + 1, k), u),
      v,
    );
  return lerp(face(zi), face(zi + 1), s);
};

/** A hex colour ("#rrggbb") with some of it see-through. */
export const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a)})`;
};
