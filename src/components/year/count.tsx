"use client";

import * as React from "react";

import { dayNow, dayOf, nightfall, since, until } from "@/lib/year/days";
import type { Next } from "@/types/year";

/** Tells whoever asks that it is tomorrow, or may be. */
function onNightfall(tell: () => void) {
  let timer = 0;
  const wait = () => {
    clearTimeout(timer);
    timer = window.setTimeout(again, nightfall() + 500);
  };
  const again = () => {
    tell();
    wait();
  };
  // (Timers do not run while a laptop is shut.)
  document.addEventListener("visibilitychange", again);
  wait();
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", again);
  };
}

/**
 * How long there is to go. It depends on what day it is where you are, which
 * whoever made the page couldn't know: so it is only there once a script has
 * looked at your clock, and the date itself is there without it.
 */
export function Count({
  day,
  due,
  firm,
}: {
  day: string;
  /** Expected on that very day, or by then; or nobody has said as much as that. */
  due: "on" | "by" | null;
  firm: Next["firm"];
}) {
  const today = React.useSyncExternalStore<number | null>(
    onNightfall,
    () => dayNow(),
    () => null,
  );
  const gone = today !== null && dayOf(day) < today;
  const left = today !== null && due && until(day, today, due === "by");
  // (No day was given, so there is nothing to count; what it says will do.)
  if (!due && !gone) return null;

  return (
    <p className="yr-few">
      {gone ? (
        // Someone is reading this afterward, and knows more than it does.
        <>
          {due && `That was ${since(day, today)}. `}
          This was written before it, when it was {firm}.
        </>
      ) : (
        <>
          {left && <span className="yr-left">{left}. </span>}
          {firm[0].toUpperCase() + firm.slice(1)}.
        </>
      )}
    </p>
  );
}
