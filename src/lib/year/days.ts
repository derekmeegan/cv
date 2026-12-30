/**
 * How long until something. Days are counted the way people count them: by
 * whatever day it is where the reader is, not in hours from somewhere else.
 */

const DAY = 864e5;

/** "2027-08-02", as a number of days. */
export function dayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
}

export const dayNow = (now = new Date()) =>
  Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;

/** How long until it is tomorrow, in milliseconds. */
export const nightfall = (now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
  now.getTime();

const many = (n: number, one: string) =>
  `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/** Days, until there are too many of them to mean anything; then years. */
const span = (days: number) =>
  days < 730 ? many(days, "day") : many(Math.floor(days / 365.2425), "year");

/**
 * What to say of a day, on another. `loose` is for things expected by then,
 * and not on the day itself.
 */
export function until(date: string, today: number, loose = false) {
  const left = dayOf(date) - today;
  if (left > 1) return `${loose ? "Within" : "In"} ${span(left)}`;
  if (left === 1) return loose ? "By tomorrow" : "Tomorrow";
  if (left === 0) return loose ? "By tonight" : "Today";
  return null;
}

/** And once it has gone by. This was written before any of it happened. */
export const since = (date: string, today: number) => {
  const gone = today - dayOf(date);
  return gone === 1 ? "yesterday" : `${span(gone)} ago`;
};
