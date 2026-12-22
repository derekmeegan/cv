/**
 * The board: how far the best of them got. This is the end of it that is in
 * the browser; the other is scores.ts.
 *
 * If there is nowhere to keep it (or no way to get there) there is no board,
 * and the game says nothing about it.
 */

/** How it went: the lights caught, and how long it took. */
export interface Run {
  lights: number;
  seconds: number;
}
export interface Row extends Run {
  name: string;
}
/** Where one came: `at` 1 is the best. */
export interface Place {
  at: number;
  of: number;
}

/**
 * Whose house it is. There are not that many lights, and it cannot be flown in
 * nine seconds; but it is his board.
 */
export const HOUSE: Row = { name: "dmeegs", lights: 9999, seconds: 9 };
/** How many more of them there is room for. */
export const SHOWN = 5;
/** Three letters each, the way it has always been done. */
const LETTERS = 3;

export const initials = (typed: string) =>
  typed
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, LETTERS);

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

async function ask<T>(path: string, body?: unknown): Promise<T | null> {
  try {
    const answer = await fetch(`/api/fledge/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return (await answer.json()) as T;
  } catch {
    return null;
  }
}

/** Something to show, at the end, for when it set off. */
export const setOff = async () =>
  (await ask<{ ticket: string | null }>("ticket", {}))?.ticket ?? null;

export const top = async () =>
  (await ask<{ rows: Row[] | null }>("scores"))?.rows ?? null;

/** Puts one on it. `sorry` is what to say if it could not be. */
export const put = async (row: Row, ticket: string) =>
  (await ask<{ rows?: Row[]; place?: Place; sorry?: string }>("scores", {
    ...row,
    ticket,
  })) ?? { sorry: "That did not get through. Try again?" };
