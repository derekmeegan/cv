import CENTERS from "@/data/days.json";

import { dayOf } from "./days";

/**
 * The year as NASA's camera saw it: the whole Earth, once a day, from nearly a
 * million miles off (see scripts/year/days.py, and earths.py for the bigger
 * ones). In days.webp there are twenty-one to a row, which is once round the
 * globe.
 */

export const ACROSS = 21;
export const COUNT = CENTERS.length;
export const DOWN = Math.ceil(COUNT / ACROSS);

/** Where all of them are in days.webp, as parts of it: left, top, width, height. */
export const WALL = {
  left: 72 / 1200,
  top: 92 / 1500,
  width: 1056 / 1200,
  height: (DOWN * 1056) / ACROSS / 1500,
};

/** The bigger ones are a row to a file, seven across and three down. */
export const SHEET = { across: 7, down: 3 };
export const sheetFor = (row: number) => `/images/2026/days/${row}.avif`;

const FIRST = dayOf("2026-01-01");
const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

/** Which day of the year it was: 0, for the first of January. */
export const numberOf = (date: string) => dayOf(date) - FIRST;

export function nameOf(day: number) {
  const date = new Date((FIRST + day) * 864e5);
  return { date: date.getUTCDate(), month: MONTHS[date.getUTCMonth()] };
}

/** What the camera was over that day, east and north; if it took one. */
export const center = (day: number) =>
  (CENTERS[day] ?? null) as [east: number, north: number] | null;

/** That day, or the last one before it that there is a picture of. */
export function seen(day: number) {
  let i = Math.min(day, COUNT - 1);
  while (i > 0 && !CENTERS[i]) i--;
  return i;
}

/** The last there is. */
export const LAST = seen(COUNT - 1);

/** The short way round from one place to another, in degrees. */
export const round = (from: number, to: number) =>
  ((((to - from) % 360) + 540) % 360) - 180;

/** How long the globe takes to turn from one day to another, in seconds. */
export function turning(from: number, to: number) {
  const [a, b] = [center(from), center(to)];
  if (!a || !b) return 0.06;
  return Math.max(0.05, Math.abs(round(a[0], b[0])) / 125);
}

/** Roughly how far round the world someone is, going by their clock. */
export function home(now = new Date()) {
  const year = now.getFullYear();
  // (Whichever half of the year has no summer time in it.)
  const late = Math.max(
    ...[0, 6].map((month) => new Date(year, month, 1).getTimezoneOffset()),
  );
  return -late / 4;
}

/** Whether somebody there was on the side of it that was photographed. */
export function facing(day: number, east: number) {
  const at = center(day);
  if (!at) return null;
  const off = Math.abs(round(at[0], east));
  return off < 72 ? "in" : off < 108 ? "edge" : "behind";
}
