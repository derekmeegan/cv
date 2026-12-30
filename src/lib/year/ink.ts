import { mix, type V3 } from "@/lib/fledge/math";

/**
 * What color words are, on a sky.
 *
 * Any sky can turn up behind them, and they have to be read on all of them. So
 * they are worked out from it: ink or pale, whichever shows up better, and the
 * quieter ones as quiet as they can be and still be read (4.5 to 1, and a bit
 * over).
 */

export interface Sky {
  top: V3;
  low: V3;
}

/** The day this page starts and ends in: the site's own white. */
export const PAPER: Sky = { top: [0.957, 0.967, 0.984], low: [1, 1, 1] };
/** Where the camera is that takes a picture of all of us, every day. */
export const SPACE: Sky = {
  top: [0.012, 0.014, 0.03],
  low: [0.015, 0.017, 0.032],
};
/** Between the years. */
export const DUSK: Sky = { top: [0.02, 0.03, 0.075], low: [0.085, 0.1, 0.18] };

const INK: V3 = [0.012, 0.027, 0.07];
const PALE: V3 = [0.965, 0.955, 0.925];
const BLACK: V3 = [0, 0, 0];
const WHITE: V3 = [1, 1, 1];

const ENOUGH = 4.6;

export const blend = (a: V3, b: V3, t: number): V3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

const bright = (c: V3) => {
  const [r, g, b] = c.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** How well one shows up on another, from 1 (not at all) to 21. */
export function contrast(a: V3, b: V3) {
  const [x, y] = [bright(a), bright(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Red, green and blue, the way CSS likes them: `rgb(var(--sky) / 50%)`. */
export const css = (c: V3) => c.map((v) => Math.round(v * 255)).join(" ");

/** The sky, and the words on it, for a style attribute. */
export function wordsOn({ top, low }: Sky) {
  const sky = blend(top, low, 0.5);
  const least = (c: V3) => Math.min(contrast(c, top), contrast(c, low));
  const pale = least(PALE) > least(INK);
  let ink = pale ? PALE : INK;
  // (On a middling sky, only the plainest black or white will do.)
  if (least(ink) < 7) ink = blend(ink, pale ? WHITE : BLACK, 1);
  let quiet = 0.42;
  while (quiet > 0 && least(blend(ink, sky, quiet)) < ENOUGH) quiet -= 0.02;
  return {
    "--sky": css(sky),
    "--top": css(top),
    "--low": css(low),
    "--ink": css(ink),
    "--soft": css(blend(ink, sky, Math.max(0, quiet))),
  };
}
