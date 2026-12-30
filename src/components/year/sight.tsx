"use client";

import { useStore, useYear } from "./store";

/**
 * Birds, or the photograph. Whichever is chosen stays chosen, for the rest of
 * them too. (Where nothing flies there is only the photograph, and no button.)
 */
export function Sight() {
  const store = useStore();
  const live = useYear((s) => s.live);
  const birds = useYear((s) => s.birds);
  if (!live) return null;
  return (
    <button
      type="button"
      className="yr-sight"
      onClick={() => {
        store.set({ birds: !birds });
        store.flock?.seeBirds(!birds);
      }}
    >
      {birds ? "See the photograph" : "See the birds"}
    </button>
  );
}
