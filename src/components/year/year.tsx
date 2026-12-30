"use client";

import * as React from "react";

import { PAPER, wordsOn, type Sky } from "@/lib/year/ink";
import { LINE, Where } from "@/lib/year/where";

import { Contents } from "./contents";
import { Foot } from "./foot";
import { Store, useYear, YearProvider } from "./store";

/** As much about each thing as it takes to fly to it, and to find it. */
export interface Entry {
  id: string;
  wait: string;
  name: string;
  line: string;
  /** It hasn't happened yet. */
  next: boolean;
  /** Where it goes on the line of all the waits, from 0 to 1. */
  at: number;
  /** Whose picture it is. */
  credit: string;
  sky: Sky;
  night: 0 | 1;
}

/** Whether to fly at all: not for anyone who would rather it kept still. */
function wanted() {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return (
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !connection?.saveData
  );
}

/** Once the page is there to be read, and there is nothing better to do. */
const quiet = () =>
  new Promise<void>((done) => {
    if (document.visibilityState === "hidden") return done();
    requestAnimationFrame(() => {
      if ("requestIdleCallback" in window)
        window.requestIdleCallback(() => done(), { timeout: 500 });
      else setTimeout(done, 60);
    });
  });

/** An address, without going there, or into the back button. */
function address(id: string | null) {
  const { pathname, search, hash } = window.location;
  if (hash === (id ? `#${id}` : "")) return;
  try {
    // (Next keeps its own version of this, that would take it for a visit.)
    History.prototype.replaceState.call(
      window.history,
      window.history.state,
      "",
      `${pathname}${search}${id ? `#${id}` : ""}`,
    );
  } catch {
    // Safari has had enough of being told. It will be right the next time.
  }
}

/**
 * The page, and the flock behind it. All the words come through here as they
 * were sent; nothing on the page waits for any of this.
 */
export function Year({
  things,
  opening,
  children,
}: {
  things: Entry[];
  /** Comes before anything that has to be scrolled to. */
  opening: React.ReactNode;
  children: React.ReactNode;
}) {
  const root = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const [store] = React.useState(() => new Store());
  /** Nothing is going to fly. */
  const [still, setStill] = React.useState(false);

  React.useEffect(() => {
    if (!root.current || !stage.current) return;
    const [page, window_] = [root.current, stage.current];
    const where = new Where(page, things);
    const foot = page.querySelector<HTMLElement>(".yr-foot");
    let caption: Element | null = null;
    where.hear((beat) => {
      store.set({ at: beat.id, kind: beat.kind });
      // Only the picture that is there is to be credited.
      caption?.removeAttribute("data-on");
      caption =
        beat.kind === "came"
          ? page.querySelector(`[data-cap="${CSS.escape(beat.id!)}"]`)
          : null;
      caption?.setAttribute("data-on", "");
      // With nothing flying, each thing keeps its own sky; and whatever stays
      // put while they go by has the sky of whichever is behind it.
      if (store.state.live || !foot) return;
      for (const [name, value] of Object.entries(wordsOn(beat.sky)))
        foot.style.setProperty(name, value);
    });

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;
    let turn = 0;
    const start = async () => {
      const mine = ++turn;
      stop?.();
      stop = null;
      if (wanted()) {
        await quiet();
        // (Even that may not get here. There are the photographs.)
        const { Page } = await import("@/lib/year/page").catch(() => ({
          Page: null,
        }));
        if (mine !== turn) return;
        stop = Page?.start(page, window_, where, store) ?? null;
      }
      setStill(!stop);
    };
    void start();
    still.addEventListener("change", start);
    return () => {
      turn++;
      still.removeEventListener("change", start);
      stop?.();
      where.delete();
    };
  }, [things, store]);

  return (
    <YearProvider value={store}>
      <Root of={root} still={still}>
        <div
          ref={stage}
          className="yr-stage"
          style={wordsOn(PAPER) as React.CSSProperties}
          data-sky="always"
          aria-hidden
        >
          <i className="yr-view" />
        </div>
        {opening}
        <Foot things={things} />
        {children}
        <Contents things={things} />
        <Address />
      </Root>
    </YearProvider>
  );
}

function Root({
  of,
  still,
  children,
}: {
  of: React.RefObject<HTMLDivElement | null>;
  still: boolean;
  children: React.ReactNode;
}) {
  const live = useYear((s) => s.live);
  // The page is shorter without the flock. Whoever came to one thing on it, and
  // hasn't gone anywhere since, is to be there still.
  const top = React.useRef(0);
  React.useEffect(() => {
    top.current = window.scrollY;
  }, []);
  React.useLayoutEffect(() => {
    const id = window.location.hash.slice(1);
    if (still && id && Math.abs(window.scrollY - top.current) < 4) go(id);
  }, [still]);
  return (
    <div
      ref={of}
      className="yr"
      data-live={live || undefined}
      data-still={still || undefined}
    >
      {children}
    </div>
  );
}

/**
 * Keeps track of where on the page we are, and steps through all of it with the
 * arrow keys. (It draws nothing.)
 */
function Address() {
  const at = useYear((s) => s.at);
  const seen = React.useRef(false);

  React.useEffect(() => {
    // The first news is only where the page was opened.
    if (!seen.current) {
      seen.current = true;
      return;
    }
    const timer = setTimeout(() => address(at), 350);
    return () => clearTimeout(timer);
  }, [at]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const on = e.target as HTMLElement;
      if (on.closest("input, textarea, select, dialog[open]")) return;
      step(e.key === "ArrowRight" ? 1 : -1);
      e.preventDefault();
    };
    // (Going by a link leaves an address behind, for Back. With a name in it
    // that would be the top of whatever this is; without, it is right here.)
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if ((e.target as Element).closest('a[href^="#"]')) address(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, []);

  return null;
}

/** How far down the page something is. */
const topOf = (id: string) => {
  const found = document.getElementById(id);
  return found ? found.getBoundingClientRect().top + window.scrollY : 0;
};

/** Goes to a thing. */
export function go(id: string, smooth = false) {
  window.scrollTo({
    top: Math.round(topOf(id)),
    behavior: smooth ? "smooth" : "instant",
  });
}

/** Every wait, every picture, and whatever else there is, down the page. */
const parts = () => [
  ...document.querySelectorAll<HTMLElement>(".yr [data-beat]"),
];

/** Has the keyboard be somewhere too: Tab goes on to the first link in it. */
function stand(el: HTMLElement | undefined) {
  if (!el) return;
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

/** Or be wherever the page is by now. */
export function catchUp() {
  const line = window.innerHeight * LINE;
  const gone = parts().filter((el) => el.getBoundingClientRect().top <= line);
  stand(gone.pop());
}

/** On by one, or back, from wherever we are. */
function step(by: 1 | -1) {
  const here = window.scrollY;
  const all = parts().map((el) => ({
    el,
    top: Math.round(el.getBoundingClientRect().top + here),
  }));
  const next =
    by > 0
      ? all.find(({ top }) => top > here + 8)
      : all.reverse().find(({ top }) => top < here - 8);
  if (!next) return;
  window.scrollTo({ top: next.top, behavior: "instant" });
  stand(next.el);
}
