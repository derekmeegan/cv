import type { Course } from "./everyone";

/**
 * How the flock is when the page opens. There is a photograph of it just like
 * this (public/images/2026/flock-*), which is there at once; and when the flock
 * itself is ready it starts from where the photograph left off. So if any of
 * this changes, that has to be taken again: see scripts/year/stills.mjs.
 */
export const OPENING = {
  course: {
    at: [0, -0.05, -0.1],
    room: [1.05, 0.6, 0.85],
    sway: [0.3, 0.14, 0.4],
  } satisfies Course as Course,
  /** How long it has been flying by then, in sixtieths of a second. */
  steps: 450,
  /** How much of the air is in the photograph: across, and up; and what is in the middle of it. */
  span: [2.7, 1.8],
  middle: [-0.02, 0.21],
} as const;
