import { clamp } from "@/lib/fledge/math";

/**
 * Time, on a line short enough to run a thumb along. From hours to billions of
 * years there are thirteen noughts, so every nought gets the same room.
 */

/** Anything that has been so always is put just past the longest anyone has counted. */
const ALWAYS = 1e10;

export function scaleOf(waits: number[]) {
  const logs = waits.map((years) => Math.log10(clamp(years, 1 / 8766, ALWAYS)));
  const [from, to] = [Math.min(...logs), Math.max(...logs)];
  return logs.map((v) => (to > from ? (v - from) / (to - from) : 0.5));
}

/**
 * The same places, but none closer to the next than `least`: so that each can
 * be put a finger on. What they are moved by is as little as that takes.
 */
export function apart(places: number[], least: number) {
  const n = places.length;
  const room = Math.min(least, n > 1 ? 1 / (n - 1) : 1);
  const out = [...places];
  for (let i = 1; i < n; i++) out[i] = Math.max(out[i], out[i - 1] + room);
  out[n - 1] = Math.min(out[n - 1], 1);
  for (let i = n - 2; i >= 0; i--) out[i] = Math.min(out[i], out[i + 1] - room);
  return out;
}
