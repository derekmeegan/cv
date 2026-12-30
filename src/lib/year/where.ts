import type { Kind } from "@/components/year/store";
import type { Entry } from "@/components/year/year";

import { DUSK, PAPER, SPACE, type Sky } from "./ink";

/**
 * Where on the page the reader is.
 *
 * The page is a string of beats (data-beat): each wait, and each thing that
 * ended one. Whichever has come up past a line a little below the middle of the
 * window is the one we are at. That is all the flock goes by, whichever way the
 * reader got there, and however fast.
 */

interface Spot {
  /** How far down the page it starts. */
  top: number;
  /** And how much of the page it has. */
  long: number;
}

export interface Beat extends Spot {
  kind: Kind;
  /** Which thing it belongs to. */
  id: string | null;
  thing: Entry | null;
  sky: Sky;
  /** Whether birds are pale on it, or ink. */
  night: 0 | 1;
}

/** How far down the window the line is. */
export const LINE = 0.6;
/** And for a picture that words are about to come up over: it needs the time. */
const EARLY = 0.85;
/** With room for a picture beside the words, as it says in 2026/year.css. */
export const BESIDE = "(min-aspect-ratio: 4/3) and (min-width: 560px)";

/** What is not one of the things, and has a sky of its own. */
const DARK: Record<string, Sky> = { days: SPACE, turn: DUSK };

export class Where {
  beats: Beat[] = [];
  private heard = new Set<(beat: Beat) => void>();
  /** The lines of what comes after them all: it is long, and only words. */
  private lines: Spot[] = [];
  private parts: { el: HTMLElement; is: Spot }[] = [];
  private seen: ResizeObserver;
  private early = LINE;
  private frame = 0;
  private last: Beat | null = null;
  /** How long the page was when all of that was measured. */
  private long = 0;
  /**
   * What was being read, where that was, how far into it, and in a window of
   * what shape.
   */
  private place = {
    by: null as Spot | null,
    top: 0,
    long: 1,
    into: 0,
    wide: 0,
    tall: 0,
  };

  constructor(
    readonly root: HTMLElement,
    things: Entry[],
  ) {
    const byId = new Map(things.map((thing) => [thing.id, thing]));
    const all = (what: string) => [...root.querySelectorAll<HTMLElement>(what)];
    const beats = all("[data-beat]").map((el) => {
      const kind = el.dataset.beat as Kind;
      const id = el.dataset.of ?? null;
      const thing = (id && byId.get(id)) || null;
      const dark = DARK[id ?? kind];
      const sky = thing?.sky ?? dark ?? PAPER;
      const night: 0 | 1 = thing?.night ?? (dark ? 1 : 0);
      return { el, is: { kind, id, thing, sky, night, top: 0, long: 1 } };
    });
    const lines = all("[data-beat=rest] :is(h2, p, li)").map((el) => ({
      el,
      is: { top: 0, long: 1 },
    }));
    this.beats = beats.map(({ is }) => is);
    this.lines = lines.map(({ is }) => is);
    this.parts = [...beats, ...lines];
    this.seen = new ResizeObserver(() => {
      this.keep();
      this.look();
    });
    this.seen.observe(root);
    window.addEventListener("scroll", this.moved, { passive: true });
    window.addEventListener("resize", this.moved);
    this.measure();
    this.mark();
  }

  /** Whatever is told of it hears where we are now, and each time that changes. */
  hear(tell: (beat: Beat) => void) {
    this.heard.add(tell);
    if (this.last) tell(this.last);
    return () => void this.heard.delete(tell);
  }

  measure() {
    const { scrollY } = window;
    this.early = window.matchMedia(BESIDE).matches ? LINE : EARLY;
    this.long = this.root.offsetHeight;
    for (const { el, is } of this.parts) {
      const { top, height } = el.getBoundingClientRect();
      is.top = top + scrollY;
      is.long = height || 1;
    }
  }

  /** Remembers where we are. */
  private mark() {
    const { scrollY, innerWidth, innerHeight } = window;
    const beat = this.at(scrollY);
    // (What comes after them all goes by the line at the top of the window.)
    const lines = beat.kind === "rest" ? this.lines : [];
    const first = scrollY + innerHeight / 8;
    const by = lines.filter(({ top }) => top <= first).pop() ?? beat;
    const { top, long } = by;
    this.place = {
      by,
      top,
      long,
      into: scrollY - top,
      wide: innerWidth,
      tall: innerHeight,
    };
  }

  /**
   * In a window of another shape everything is somewhere else on the page. So:
   * back to where we were.
   */
  private keep() {
    const { by, top, long, into, wide, tall } = this.place;
    const { innerWidth, innerHeight } = window;
    this.measure();
    const turned = wide !== innerWidth || tall !== innerHeight;
    if (turned && by && (by.top !== top || by.long !== long)) {
      // As far through it. (Or, if only some of it had come up yet, as much of
      // it as had.)
      const on = into * (into < 0 ? innerHeight / tall : by.long / long);
      window.scrollTo({ top: by.top + on, behavior: "instant" });
    }
    this.mark();
  }

  /** The page has, or the window has: a phone's gets taller as you go down. */
  private moved = () => {
    // (Unless the page isn't as long as it was. Then it is about to be measured
    // again, and this is only what became of it on the way.)
    if (this.root.offsetHeight === this.long) this.mark();
    this.look();
  };

  /** Which we are at. */
  at(scroll = window.scrollY) {
    const { beats, early } = this;
    const tall = window.innerHeight;
    const from = ({ kind, top }: Beat) =>
      top - tall * (kind === "came" ? early : LINE);
    let [lo, hi] = [0, beats.length - 1];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (from(beats[mid]) <= scroll) lo = mid;
      else hi = mid - 1;
    }
    return beats[lo];
  }

  look = () => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      const now = this.at();
      if (now === this.last) return;
      this.last = now;
      for (const tell of this.heard) tell(now);
    });
  };

  delete() {
    cancelAnimationFrame(this.frame);
    this.seen.disconnect();
    window.removeEventListener("scroll", this.moved);
    window.removeEventListener("resize", this.moved);
  }
}
