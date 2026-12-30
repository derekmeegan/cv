"use client";

import { useYear } from "./store";

/**
 * What nobody would think of doing to a picture. The wind does it first, once;
 * and this is there from then until somebody has. (There is nothing in it for
 * anyone who can't see them scatter.)
 */
export function Hint() {
  const due = useYear(
    (s) =>
      s.live && s.kind === "came" && s.open === s.at && s.clear && !s.swept,
  );
  const birds = useYear((s) => s.birds);
  return (
    <span
      className="yr-hint"
      data-due={(due && !birds) || undefined}
      aria-hidden
    >
      {/* (Whichever they have.) */}
      <span>Run a finger through the birds.</span>
      <span>Run your pointer through it.</span>
    </span>
  );
}
