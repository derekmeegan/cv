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

export interface Beat {
  kind: Kind;
  /** Which thing it belongs to. */
  id: string | null;
  thing: Entry | null;
  sky: Sky;
  /** Whether birds are pale on it, or ink. */
  night: 0 | 1;
  /** How far down the page it starts. */
  top: number;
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
  private parts: { el: HTMLElement; beat: Beat }[] = [];
  private seen: ResizeObserver;
  private early = LINE;
  private frame = 0;
  private last: Beat | null = null;
  /** What was being read, how far into it, and in a window of what shape. */
  private place = { beat: null as Beat | null, into: 0, wide: 0, tall: 0 };

  constructor(
    readonly root: HTMLElement,
    things: Entry[],
  ) {
    const byId = new Map(things.map((thing) => [thing.id, thing]));
    this.parts = [...root.querySelectorAll<HTMLElement>("[data-beat]")].map(
      (el) => {
        const kind = el.dataset.beat as Kind;
        const id = el.dataset.of ?? null;
        const thing = (id && byId.get(id)) || null;
        const dark = DARK[id ?? kind];
        const sky = thing?.sky ?? dark ?? PAPER;
        const night = thing?.night ?? (dark ? 1 : 0);
        return { el, beat: { kind, id, thing, sky, night, top: 0 } };
      },
    );
    this.beats = this.parts.map(({ beat }) => beat);
    this.seen = new ResizeObserver(() => {
      this.keep();
      this.look();
    });
    this.seen.observe(root);
    window.addEventListener("scroll", this.moved, { passive: true });
    window.addEventListener("resize", this.look);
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
    for (const { el, beat } of this.parts)
      beat.top = el.getBoundingClientRect().top + scrollY;
  }

  /** Remembers where we are. */
  private mark() {
    const { scrollY, innerWidth, innerHeight } = window;
    const beat = this.at(scrollY);
    const into = scrollY - beat.top;
    this.place = { beat, into, wide: innerWidth, tall: innerHeight };
  }

  /**
   * In a window of another shape everything is somewhere else on the page. So:
   * back to where we were.
   */
  private keep() {
    const { beat, into, wide, tall } = this.place;
    const { innerWidth, innerHeight } = window;
    const was = beat?.top;
    this.measure();
    if (wide === innerWidth && tall === innerHeight) return;
    if (beat && beat.top !== was) {
      // (Only some of it had come up yet: as much of it as had.)
      const on = into < 0 ? (into * innerHeight) / tall : into;
      window.scrollTo({ top: beat.top + on, behavior: "instant" });
    }
    this.mark();
  }

  private moved = () => {
    // (Unless it is about to be measured again, and this is only what became
    // of it on the way.)
    if (window.innerWidth === this.place.wide) this.mark();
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
    window.removeEventListener("resize", this.look);
  }
}
