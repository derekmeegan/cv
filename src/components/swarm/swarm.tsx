"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/* ==========================================================================
   The swarm: the site's other easter egg.

   Nothing of it is on the page until it is sent for: by typing the word
   "swarm" anywhere on the site (not into a field), or by going to /swarm.
   Then the show (show.tsx) is fetched, with its hundred cells and its
   music, and takes the whole window until it ends or Escape is pressed.
   ========================================================================== */

const WORD = "swarm";
const SUMMONS = /^\/swarm\/?$/;

type Shown = React.ComponentType<{ onClose: () => void }>;

export function Swarm() {
  const [sentFor, setSentFor] = React.useState(false);
  // The show and everything it needs: fetched only when it is sent for. If
  // it cannot be fetched (offline, or a new version of the site is out),
  // nothing happens, and the page is left as it was.
  const [Show, setShow] = React.useState<Shown | null>(null);
  React.useEffect(() => {
    if (!sentFor || Show) return;
    let live = true;
    const off = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSentFor(false);
    };
    window.addEventListener("keydown", off);
    import("./show").then(
      (got) => live && setShow(() => got.default),
      () => live && setSentFor(false),
    );
    return () => {
      live = false;
      window.removeEventListener("keydown", off);
    };
  }, [sentFor, Show]);

  React.useEffect(() => {
    if (SUMMONS.test(window.location.pathname)) setSentFor(true);
    let typed = "";
    const heard = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const on = event.target as HTMLElement | null;
      if (
        on?.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(on?.tagName ?? "")
      )
        return;
      if (event.key.length !== 1) return;
      typed = (typed + event.key.toLowerCase()).slice(-WORD.length);
      if (typed === WORD) setSentFor(true);
    };
    window.addEventListener("keydown", heard);
    return () => window.removeEventListener("keydown", heard);
  }, []);

  if (!sentFor || !Show) return null;
  return createPortal(
    <Show onClose={() => setSentFor(false)} />,
    document.body,
  );
}
