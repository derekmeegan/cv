import { PLACE } from "./everyone";
import { TALL } from "./picture";

/**
 * How a picture ends: which is not all at once, or in a straight line. Toward
 * where it stops, those who make it are fewer, or have less and less of it to
 * cover when it opens; so that the last of it is only birds.
 */

/** So many squares to its width. */
const ACROSS = 80;
const DOWN = ACROSS * TALL;
const SQUARE = 2 / ACROSS;

/**
 * Inside the frame. A photograph with not much in the background has not many
 * birds there, and none beyond them: each has a lot to cover, and would open its
 * wings right across the edge. So nobody is to reach much further than that.
 */
export function soften(places: Float32Array) {
  // Which squares somebody covers;
  const has = new Uint8Array(ACROSS * DOWN);
  const squareOf = (x: number, y: number) => [
    Math.min(ACROSS - 1, Math.max(0, Math.floor((x + 1) / SQUARE))),
    Math.min(DOWN - 1, Math.max(0, Math.floor((TALL - y) / SQUARE))),
  ];
  for (let i = 0; i < places.length; i += PLACE) {
    const [x, y] = squareOf(places[i], places[i + 1]);
    const reach = Math.min(3.6, (places[i + 3] * 0.7) / SQUARE + 0.5);
    const r = Math.floor(reach);
    for (let v = Math.max(0, y - r); v <= Math.min(DOWN - 1, y + r); v++)
      for (let u = Math.max(0, x - r); u <= Math.min(ACROSS - 1, x + r); u++)
        if (Math.hypot(u - x, v - y) <= reach) has[v * ACROSS + u] = 1;
  }
  // and how far each is from the nearest that nobody does. (A gap that a wing
  // or two would fill is not an end to anything.)
  const far = new Float32Array(ACROSS * DOWN).fill(1e3);
  for (let k = 0; k < far.length; k++) {
    let some = 0;
    const [x, y] = [k % ACROSS, Math.floor(k / ACROSS)];
    for (let v = Math.max(0, y - 1); v <= Math.min(DOWN - 1, y + 1); v++)
      for (let u = Math.max(0, x - 1); u <= Math.min(ACROSS - 1, x + 1); u++)
        some += has[v * ACROSS + u];
    if (!some) far[k] = 0;
  }
  const pass = (from: number, by: 1 | -1) => {
    for (let k = from; k >= 0 && k < far.length; k += by) {
      const [u, v] = [k % ACROSS, Math.floor(k / ACROSS)];
      for (const [du, dv, off] of [
        [1, 0, 1],
        [0, 1, 1],
        [1, 1, Math.SQRT2],
        [-1, 1, Math.SQRT2],
      ]) {
        const [a, b] = [u - du * by, v - dv * by];
        // (Off the edge of it doesn't count: that is the edge of the window.)
        if (a < 0 || a >= ACROSS || b < 0 || b >= DOWN) continue;
        far[k] = Math.min(far[k], far[b * ACROSS + a] + off);
      }
    }
  };
  pass(0, 1);
  pass(far.length - 1, -1);

  const out = places.slice();
  for (let i = 0; i < out.length; i += PLACE) {
    const [x, y] = squareOf(out[i], out[i + 1]);
    const d = (far[y * ACROSS + x] - 1) * SQUARE;
    out[i + 3] = Math.min(out[i + 3], Math.max(0.005, 0.004 + d * 0.12));
  }
  return out;
}

/**
 * And at the sides that can be seen (left, or right). Those near one are let out
 * past it, fewer and fewer the further they are.
 */
export function loosen(
  places: Float32Array,
  sides: [left: boolean, right: boolean],
) {
  if (!sides[0] && !sides[1]) return places;
  const out = places.slice();
  const far = 0.72;
  for (let i = 0; i < out.length; i += PLACE)
    for (const side of [-1, 1] as const) {
      if (!sides[side < 0 ? 0 : 1]) continue;
      const d = 1 - out[i] * side;
      // (Nor does that start in a straight line.)
      const y = out[i + 1] + side;
      const deep =
        0.33 + 0.07 * Math.sin(y * 2.9) + 0.04 * Math.sin(y * 7.7 + 2);
      if (d < deep) out[i] = side * (1 - deep + far * (1 - (d / deep) ** 0.5));
      // When they open, none of them is to reach out past the rest of it; and
      // the stragglers have none of the photograph to cover at all.
      out[i + 3] =
        d < deep ? 0.002 : Math.min(out[i + 3], 0.005 + (d - deep) * 0.065);
    }
  return out;
}
