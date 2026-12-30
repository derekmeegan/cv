"use client";

import * as React from "react";

import { PAPER, wordsOn } from "@/lib/year/ink";

import { useStore, useYear } from "./store";
import type { Entry } from "./year";

/**
 * The index, from anywhere: every wait, what it was for, and what ended it.
 * Where there is room for the flock beside it, it goes to whichever you are on.
 */
export function Contents({ things }: { things: Entry[] }) {
  const store = useStore();
  const at = useYear((s) => s.at);
  const box = React.useRef<HTMLDialogElement>(null);
  const [open, setOpen] = React.useState(false);
  const [on, setOn] = React.useState<Entry | null>(null);

  // Anything marked for it opens it. (They are links to the pictures of all of
  // them, further down, for when this isn't here to be opened.)
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (!(e.target as Element).closest?.("[data-index]")) return;
      e.preventDefault();
      setOpen(true);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  React.useEffect(() => {
    const dialog = box.current;
    if (!open || !dialog || dialog.open) return;
    dialog.showModal();
    document.documentElement.classList.add("yr-reading");
    // To where we are on the page; which is not to have it fly anywhere.
    const here = dialog.querySelector<HTMLElement>("[aria-current]");
    here?.scrollIntoView({ block: "center" });
    here?.focus({ preventScroll: true });
    return () => document.documentElement.classList.remove("yr-reading");
  }, [open]);

  // One doesn't have to stop on every one of them on the way down the list.
  const timer = React.useRef(0);
  const wanted = React.useRef<Entry | null>(null);
  const peek = (thing: Entry | null, wait = 220) => {
    clearTimeout(timer.current);
    wanted.current = thing;
    timer.current = window.setTimeout(() => {
      setOn(thing);
      store.flock?.peek(thing?.id ?? null);
    }, wait);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const close = () => box.current?.close();
  /** The link does the rest. */
  const left = (e: React.MouseEvent) =>
    e.metaKey || e.ctrlKey || e.shiftKey || close();

  const part = (next: boolean) => (
    <ol>
      {things
        .filter((thing) => thing.next === next)
        .map((thing) => (
          <li key={thing.id}>
            <a
              href={`#${thing.id}`}
              aria-current={thing.id === at ? "true" : undefined}
              // (If it has moved: the list may only have opened under it.)
              onPointerMove={({ pointerType, movementX, movementY }) =>
                pointerType === "mouse" &&
                (movementX || movementY) &&
                wanted.current !== thing &&
                peek(thing)
              }
              onFocus={() => peek(thing)}
              onClick={left}
            >
              <b>{thing.wait}</b> {thing.name} <span>{thing.line}</span>
            </a>
          </li>
        ))}
    </ol>
  );

  return (
    <dialog
      ref={box}
      className="yr-contents"
      aria-label="Index"
      style={wordsOn(PAPER) as React.CSSProperties}
      data-sky="always"
      onClose={() => {
        setOpen(false);
        peek(null, 0);
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {open && (
        <div className="yr-contents-in">
          <div className="yr-contents-head">
            <a href="#2027" onClick={left}>
              2027
            </a>
            <a href="#all" onClick={left}>
              All at once
            </a>
            <a href="#sources" onClick={left}>
              Sources
            </a>
            <button type="button" onClick={close}>
              Close
            </button>
          </div>
          <h2>We waited</h2>
          {part(false)}
          <h2>And all year</h2>
          <ol>
            <li>
              <a href="#days" onClick={left}>
                <b>Every day</b> The whole Earth{" "}
                <span>
                  One picture a day, from nearly a million miles away.
                </span>
              </a>
            </li>
          </ol>
          <h2>And are still waiting</h2>
          {part(true)}
        </div>
      )}
      {on && <p className="yr-whose">{on.credit}</p>}
    </dialog>
  );
}
