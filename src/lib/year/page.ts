import type { Flock, Kind, Store } from "@/components/year/store";
import { clamp, ease, mix, smooth } from "@/lib/fledge/math";
import { Pace } from "@/lib/fledge/pace";

import { Air, look, MOST, type Look, type Photo } from "./air";
import { WALL } from "./calendar";
import { between, FAR, lens, onPlane, type Camera } from "./camera";
import { loosen, soften } from "./edges";
import { EVERYONE, Everyone, PLACE, type Course } from "./everyone";
import { Glide } from "./glide";
import { Globe } from "./globe";
import { Hand } from "./hand";
import { blend, PAPER, wordsOn, type Sky } from "./ink";
import { OPENING } from "./opening";
import { TALL } from "./picture";
import { sheetOf, type Sheet } from "./sheet";
import { Shelf } from "./shelf";
import { Surround } from "./surround";
import { Tally } from "./tally";
import { LINE, type Beat, type Where } from "./where";

/**
 * The page: the flock, told where the reader is.
 *
 * The film tells it what to do by the clock (see film.ts); here it goes by how
 * far down the page someone has got. At a wait, everyone who wasn't alive when
 * it began goes off. At what ended it they come back, and make the picture; and
 * once that has settled it opens. The flock only ever has the one place to be,
 * so there is nothing to catch up on: whoever goes quickly past ten pictures
 * finds it at the eleventh.
 *
 * Nothing here moves anything on the page. It looks to see where things are
 * (`.yr-view` for the pictures, `[data-quiet]` for the words, which it keeps
 * out of the way of), and gives back one thing: the color of the sky, for the
 * words to be read on.
 */

const STEP = 1 / 60;
const BODY = 0.0225;
const SEAT = 0.0185;
/** Those further off than this are paler, and by how much. */
const HAZE: [number, number] = [2.9, 0.42];

/** How long a picture takes: for all of them to set off; to come together, and
 * if they were away; and then to be the photograph. */
const TAKES = { leaves: 1.1, settles: 2.7, returns: 3.3, opens: 1.5 };
/** Where the words come up over it, somebody who never stops scrolling is to see
 * it whole: which leaves less than three seconds, from a flick to the next but
 * one. */
const HURRIED = { leaves: 0.6, settles: 1.5, returns: 1.9, opens: 0.9 };
/** How long someone must have been somewhere for the flock to follow. */
const PAUSE = { wait: 0.07, came: 0.16 };
/** With nothing happening, it goes to sleep: a picture sooner than a flock. */
const DROWSY = { picture: 9, flying: 70 };

/** Where it flies when it is about to be a picture, or has just been one. */
const HOME: Course = {
  at: [0, 0.18, -0.1],
  room: [1.02, 0.6, 0.85],
  sway: [0.42, 0.2, 0.4],
};
/** Where a picture hangs. */
const WHOLE: Photo["at"] = [0, 0, 1, TALL];
/** But these are made on a part of the page, and go where it goes. (And they are
 * always opened: they are too small to be much as birds.) */
const ON_PAGE: Partial<Record<string, Kind>> = { days: "days", all: "lot" };
/** How long all of them at once can keep it from starting, in milliseconds. */
const MOMENT = 800;
const WARM: [number, number, number] = [0.98, 0.5, 0.3];

/** A part of the window, or of the page, in CSS pixels. */
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const NOWHERE: Box = { left: 0, top: 0, right: 0, bottom: 0 };

const within = (el: Element, down = 0): Box => {
  const { left, top, right, bottom } = el.getBoundingClientRect();
  return { left, top: top + down, right, bottom: bottom + down };
};

export class Page implements Flock {
  /**
   * Has the flock fly behind the page for as long as it is wanted. (Whoever
   * starts it stops it with what they get: which is nothing, if it can't.)
   */
  static start(
    root: HTMLElement,
    stage: HTMLElement,
    where: Where,
    store: Store,
  ) {
    const canvas = document.createElement("canvas");
    if (!look(canvas)) return null;
    let page: Page | null = null;
    const end = () => {
      page?.delete();
      page = null;
      store.flock = null;
      store.set({ live: false, open: null });
    };
    const begin = () => {
      const gl = look(canvas);
      if (!gl || gl.isContextLost()) return false;
      try {
        page = new Page(gl, canvas, root, stage, where, store);
        store.flock = page;
        void page.begin();
        return true;
      } catch (e) {
        // A card that says it can, and can't. There are the photographs.
        console.warn(e);
        end();
        return false;
      }
    };
    const lost = (e: Event) => {
      e.preventDefault();
      end();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", begin);
    stage.prepend(canvas);
    const stop = () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", begin);
      end();
      canvas
        .getContext("webgl2")
        ?.getExtension("WEBGL_lose_context")
        ?.loseContext();
      canvas.remove();
    };
    if (begin()) return stop;
    stop();
    return null;
  }

  private air: Air;
  private all: Everyone;
  private shelf: Shelf;
  private globe: Globe;
  private hand: Hand;
  private pace = new Pace();
  private gone = new AbortController();

  /** How long it has been flying, in seconds. */
  private clock = 0;
  private spare = 0;
  private cues: { at: number; go: () => void }[] = [];
  private frame = 0;
  private before = 0;
  private held = false;
  private started = false;

  /** The window; and where a picture is in it. */
  private wide = 1;
  private tall = 1;
  private beside = false;
  private view = NOWHERE;
  /** What it is looked at from: for a picture, and as the page opens. */
  private pictures: Camera = { unit: 1, x: 0, y: 0 };
  private opening = this.pictures;
  /** Where that is just now; and where it was, if it is on its way. */
  private camera = this.pictures;
  private from = this.pictures;
  private moved = new Glide(1);

  /** Parts of the page that stay put for a while as it goes by. */
  private stuck = new Map<Kind, Box & { tall: number }>();
  /** Where all the days are in the window, and the one that is big. */
  private days = NOWHERE;
  private ball = NOWHERE;
  private grown = new Glide(0);

  /** Where the flock is; and where the reader is, if that is somewhere else. */
  private beat: Beat;
  private next: { beat: Beat; since: number } | null = null;
  private peeking: string | null = null;
  private scroll = 0;
  private speed = 0;
  /** Changes each time there is somewhere else to be. */
  private turn = 0;

  private sky: { from: Sky; to: Sky; night: [number, number]; k: Glide };
  private dawn = new Glide(0);
  private open = new Glide(0);
  private rest = new Glide(0);
  /** The picture they are in. */
  private shown: {
    id: string;
    photo?: WebGLTexture;
    at: Photo["at"];
  } | null = null;
  private sheet: Sheet | null = null;
  private making: Promise<Sheet | null> | null = null;
  /** When any of them last left. */
  private left = 0;

  /** The words there are to keep clear of (more and more, as it opens). */
  private quiet: { box: Box; sheet: boolean }[] = [];
  private shy = new Glide(1);
  /** And whatever has a sky of its own, to be told what that is. */
  private skies: { el: HTMLElement; box: Box; was: string; told: number }[] =
    [];
  private tallies = new Map<string, Tally>();
  /** The waits that take up so much of the window that there is only room for
   * anyone above them, and to the side. */
  private large = new Set<string>();
  private told = 0;
  private painted = "";
  /** How far down the page there is nothing more of it to be seen. */
  private over = Infinity;

  private surround = new Surround();

  /** When anything last happened that is worth staying awake for. */
  private stirred = 0;

  private constructor(
    private gl: WebGL2RenderingContext,
    private canvas: HTMLCanvasElement,
    private root: HTMLElement,
    private stage: HTMLElement,
    private where: Where,
    private store: Store,
  ) {
    this.air = new Air(gl);
    this.all = new Everyone(gl);
    this.shelf = new Shelf(this.air, root);
    this.globe = new Globe(this.air, () => this.wake());
    this.hand = new Hand(
      this.gone.signal,
      () => this.clock,
      () => this.wake(),
    );
    this.beat = where.at();
    const { sky, night } = this.beat;
    this.sky = { from: sky, to: sky, night: [night, night], k: new Glide(1) };
    for (const el of root.querySelectorAll<HTMLElement>("[data-sky]"))
      this.skies.push({
        el,
        box: NOWHERE,
        was: el.getAttribute("style") ?? "",
        told: -1,
      });
    for (const el of root.querySelectorAll<HTMLElement>("[data-roll]"))
      this.tallies.set(
        el.closest<HTMLElement>("[data-of]")!.dataset.of!,
        new Tally(el),
      );
    this.surround.to(sky);
    this.measure();
    this.camera = this.wanted();
    this.listen();
  }

  // --- the window ----------------------------------------------------------

  private measure() {
    const { stage, root, where, air } = this;
    const down = window.scrollY;
    this.wide = stage.clientWidth;
    this.tall = stage.clientHeight;
    this.view = within(stage.querySelector(".yr-view")!);
    this.beside = this.view.left > this.wide * 0.2;
    where.measure();
    for (const one of this.skies) one.box = within(one.el, down);
    // (Under a picture the headline is on the same sheet as the rest of them.)
    const quiet = this.beside
      ? "[data-quiet]"
      : '[data-quiet]:not([data-quiet="head"])';
    this.quiet = [...root.querySelectorAll<HTMLElement>(quiet)].map((el) => {
      const box = within(el, down);
      // With the picture above them, words come up over it on a sheet of sky,
      // as wide as the window. (It starts where the picture leaves off.)
      const sheet = !this.beside && el.dataset.quiet === "words";
      const came = el.closest(".yr-came");
      if (sheet && came) box.top = within(came, down).top + this.view.bottom;
      return { box, sheet };
    });
    const rest = root.querySelector(".yr-rest");
    this.over = rest ? within(rest, down).top : Infinity;
    this.large.clear();
    for (const el of root.querySelectorAll<HTMLElement>('[data-beat="wait"]')) {
      const { top, bottom } = within(el.firstElementChild!);
      // (Which is two lines of it, at the least.)
      if (this.beside && bottom - top > this.tall * 0.28)
        this.large.add(el.dataset.of!);
    }

    // A picture covers the part of the window it is given, and no less.
    const { left, right, top, bottom } = this.view;
    const unit = Math.max(right - left, (bottom - top) / TALL) / 2;
    this.pictures = {
      unit,
      x: (left + right) / 2,
      y: mix(top + unit * TALL, bottom - unit * TALL, 0.4),
    };
    // As the page opens it is wherever the photograph of it is.
    const first = root.querySelector(".yr-first");
    if (first) {
      const box = within(first, down);
      const across = Math.min(
        box.right - box.left,
        ((box.bottom - box.top) * OPENING.span[0]) / OPENING.span[1],
      );
      const unit = across / OPENING.span[0];
      this.opening = {
        unit,
        x: (box.left + box.right) / 2 - OPENING.middle[0] * unit,
        y: (box.top + box.bottom) / 2 + OPENING.middle[1] * unit,
      };
    }

    for (const el of root.querySelectorAll<HTMLElement>("[data-stuck]")) {
      const { top: at, bottom: end } = within(el.parentElement!, down);
      const inner = within(el);
      const box = { ...NOWHERE, top: at, bottom: end };
      const kind = el.dataset.stuck as Kind;
      this.stuck.set(kind, { ...box, tall: inner.bottom - inner.top });
      if (kind !== "days") continue;
      const place = (one: Element) => {
        const { left, right, top, bottom } = within(one, -inner.top);
        return { left, right, top, bottom };
      };
      this.days = place(el.querySelector(".yr-days-all")!);
      this.ball = place(el.querySelector(".yr-globe")!);
    }

    const { wide, tall } = this;
    const fine =
      Math.min(devicePixelRatio, 2, Math.sqrt(MOST / (wide * tall))) *
      this.pace.detail;
    const [w, h] = [Math.round(wide * fine), Math.round(tall * fine)];
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    air.resize(w, h);
  }

  /**
   * How far a part of the page is from where it will stay, or has stayed: until
   * it gets there, and once it has gone on, what the flock makes goes with it.
   */
  private adrift(kind: Kind) {
    const box = this.stuck.get(kind);
    if (!box) return 0;
    const { scroll } = this;
    return (
      Math.max(0, box.top - scroll) +
      Math.min(0, box.bottom - box.tall - scroll)
    );
  }

  /** Where it should be looked at from, for where we are. */
  private wanted(): Camera {
    const { beat, shown, pictures, opening } = this;
    // (Until they have left it, it is still theirs.)
    const kind = (shown && ON_PAGE[shown.id]) ?? beat.kind;
    if (kind === "open") return opening;
    const off = this.adrift(kind);
    return off ? { ...pictures, y: pictures.y + off } : pictures;
  }

  /** From however it is looked at now, on to that. */
  private pan(long: number) {
    this.from = this.camera;
    this.moved = new Glide(0);
    this.moved.go(1, long, this.clock);
  }

  private look() {
    const t = this.moved.at(this.clock);
    const to = this.wanted();
    this.camera = t < 1 ? between(this.from, to, t) : to;
  }

  /**
   * Where the flock flies while there are so many of it: in a part of the
   * window, however far off that has to be. The fewer there are, the nearer we
   * go; and to only one, very near.
   */
  private course(
    birds: number,
    middle: [number, number],
    size: [number, number],
  ): Course {
    const { wide, tall, pictures } = this;
    const { unit } = pictures;
    const few = 1 - Math.log(Math.max(1, birds)) / Math.log(EVERYONE);
    const long = BODY * unit;
    const longest = Math.max(long, Math.min(wide, tall) * 0.17);
    const nearer = (longest / long) ** (few ** 1.7);
    const off = FAR / nearer;
    const [x, y] = onPlane(pictures, wide * middle[0], tall * middle[1]);
    // (One on its own has nobody to keep up with: it stays about the middle.)
    const calm = mix(1, 0.42, smooth(0.62, 1, few));
    const [w, h] = [
      (wide * size[0] * calm) / unit / nearer,
      (tall * size[1] * calm) / unit / nearer,
    ];
    return {
      at: [x / nearer, y / nearer, FAR - off - (nearer > 1.05 ? 0 : 0.1)],
      room: [w * 0.76, Math.min(h * 0.8, w * 0.62), Math.min(0.85, off * 0.3)],
      sway: [w * 0.3, h * 0.24, Math.min(0.4, off * 0.12)],
    };
  }

  // --- where to be ---------------------------------------------------------

  /** Everything it does later, it does unless it is somewhere else by then. */
  private later(seconds: number, go: () => void) {
    this.cues.push({ at: this.clock + seconds, go });
  }

  private skyTo(sky: Sky, night: number, long: number) {
    const now = this.skyNow();
    this.surround.to(sky);
    this.sky = {
      from: now.sky,
      to: sky,
      night: [now.night, night],
      k: new Glide(0),
    };
    this.sky.k.go(1, long, this.clock);
  }

  private skyNow() {
    const { from, to, night, k } = this.sky;
    const t = k.at(this.clock);
    return {
      sky: { top: blend(from.top, to.top, t), low: blend(from.low, to.low, t) },
      night: mix(night[0], night[1], t),
    };
  }

  /** Out of whatever picture it is in. */
  private scatter() {
    const { shown } = this;
    this.store.set({ open: null });
    this.shy.go(1, 1, this.clock);
    if (!shown) return;
    const open = this.open.at(this.clock);
    this.open.go(0, 0.5, this.clock);
    const go = () => {
      if (this.shown !== shown) return;
      this.all.release({
        spread: 0.7,
        from: this.beside ? [-1.4, -0.8] : [-1, 1.4],
      });
    };
    if (open > 0.2) this.later(0.28, go);
    else go();
    this.later(0.6, () => {
      if (this.shown !== shown) return;
      this.shown = null;
      if (ON_PAGE[shown.id]) this.pan(0.8);
    });
  }

  /** (Nothing comes up over the year of Earths.) */
  private takes(id: string) {
    return this.beside || id === "days" ? TAKES : HURRIED;
  }

  private go(beat: Beat) {
    const { all, beat: old, clock, dawn, grown } = this;
    const { kind, id, thing } = beat;
    this.beat = beat;
    // (All of them at once stay as they are, on the way out of them and back.)
    if (kind === "rest" && old.kind === "lot") return;
    if (kind === "lot" && old.kind === "rest" && this.shown?.id === "all")
      return;
    this.pan(kind === "open" || old.kind === "open" ? 1.8 : 0.9);
    this.turn++;
    this.cues = [];
    this.stirred = clock;
    // (Along the line of waits they come one after another: no time for dusk.)
    const quick = !this.sky.k.done(clock);
    if (beat.sky !== this.sky.to) {
      const change = () => this.skyTo(beat.sky, beat.night, quick ? 0.5 : 1.3);
      // (A photograph is made against the sky it is in: that waits for it to close.)
      if (this.open.at(clock) > 0.2) this.later(0.3, change);
      else change();
    }
    dawn.go(kind === "turn" ? 1 : 0, kind === "turn" ? 4 : 1, clock);
    grown.go(0, 0.4, clock);

    if (kind === "came" || kind === "days") {
      // (It may have been only just on its way out of it.)
      if (this.shown?.id === id) this.shown = null;
      const { returns, settles } = this.takes(id!);
      const away = smooth(0, 0.15, 1 - all.here / EVERYONE);
      this.everyone();
      void this.show(id!, mix(settles, returns, away));
      return;
    }
    if (kind === "lot") {
      // (Or only just on its way out of them, and the other way.)
      if (this.shown?.id === "all") this.shown = null;
      this.everyone();
      void this.showAll();
      return;
    }
    this.scatter();
    if (kind === "wait") {
      if (thing) this.ago();
      else this.everyone();
      // It is wanted next, one way or the other.
      this.shelf.placesFor(id!);
      this.shelf.photoFor(id!);
      if (id === "days") this.globe.fetch(0);
    } else if (kind === "end") this.few(1);
    else this.everyone();
    this.roam();
  }

  /**
   * As a wait comes up the window time goes back to when it began, and those of
   * us who weren't there leave, a few at a time, as fast as it is scrolled.
   */
  private ago() {
    const { beat, scroll, tall } = this;
    const up = (beat.top - scroll) / tall;
    const k = clamp((LINE - up) / (LINE - 0.1));
    // (Where it doesn't say how many of us there were, all of us stay.)
    this.few(this.tallies.get(beat.id!)?.at(k) ?? EVERYONE);
  }

  /** Only so many of them stay. The others go off to the sides, and are gone. */
  private few(birds: number) {
    const { all, clock } = this;
    if (birds === all.here) return;
    all.here = birds;
    // (And once they are out of the way they are not there at all.)
    this.rest.go(0, 0.3, clock);
    this.left = clock;
    this.roam();
  }

  private everyone() {
    this.all.here = EVERYONE;
    this.rest.go(0, 0.35, this.clock);
  }

  /** Somewhere with nothing in the way of it. */
  private roam() {
    const { all, beat, beside } = this;
    const large = beat.kind === "wait" && this.large.has(beat.id!);
    all.course =
      beat.kind === "open"
        ? OPENING.course
        : beside
          ? large
            ? this.course(all.here, [0.72, 0.19], [0.28, 0.17])
            : this.course(all.here, [0.62, 0.34], [0.34, 0.27])
          : this.course(all.here, [0.5, 0.31], [0.5, 0.22]);
  }

  /** Into a picture; and, when it is one, on to what it is a picture of. */
  private async show(id: string, long: number) {
    const mine = this.turn;
    const { shelf } = this;
    this.all.course = HOME;
    shelf.photoFor(id);
    const held = shelf.placesFor(id);
    // (It may be a while coming; and this is no longer about the last one.)
    if (!held.here) this.scatter();
    const places = held.here ?? (await held.coming);
    if (mine !== this.turn) return;
    // It couldn't be had. There may still be the photograph.
    this.still(places ? null : id);
    if (!places) {
      // (The year has nobody else to say what day it is.)
      if (id === "days") this.store.set({ open: id });
      return;
    }
    this.form(id, places, { spread: this.takes(id).leaves });
    this.later(long, () => void this.unfold(id));
  }

  private form(
    id: string,
    places: Float32Array,
    how: { spread: number; hurry?: number },
  ) {
    const { all, view, wide } = this;
    this.open.go(0, 0.3, this.clock);
    this.shy.go(1, 1, this.clock);
    this.shelf.using = id;
    if (id === "days") {
      const at = this.hung();
      // (They have only the one small Earth each to see to, and not the dark.)
      const close = places.slice();
      for (let i = 3; i < close.length; i += PLACE)
        close[i] = Math.min(close[i], 0.009);
      all.form(close, { ...how, scale: at[2], offset: [at[0], at[1]] });
      this.shown = { id, at };
      return;
    }
    const sides: [boolean, boolean] = [view.left > 1, view.right < wide - 1];
    all.form(loosen(soften(places), sides), {
      ...how,
      from: this.beside ? [1.3, 1] : [-0.6, 1.4],
    });
    if (this.shown && ON_PAGE[this.shown.id]) this.pan(0.8);
    this.shown = { id, at: WHOLE };
  }

  /** Where the picture of all the days hangs: just where they are on the page. */
  private hung(): Photo["at"] {
    const { days, pictures } = this;
    const size = (days.right - days.left) / WALL.width / 2 / pictures.unit;
    const [x, y] = onPlane(
      pictures,
      (days.left + days.right) / 2,
      (days.top + days.bottom) / 2,
    );
    const [across, down] = [
      WALL.left + WALL.width / 2 - 0.5,
      WALL.top + WALL.height / 2 - 0.5,
    ];
    return [
      x - across * 2 * size,
      y + down * 2 * TALL * size,
      size,
      size * TALL,
    ];
  }

  /** All of the pictures, as one: which is made once, for a window. */
  private allOfThem() {
    if (this.making) return this.making;
    const { root } = this;
    const make = async () => {
      const box = root.querySelector(".yr-sheet");
      const sheet =
        box &&
        (await sheetOf(
          this.air,
          [...root.querySelectorAll<HTMLImageElement>("[data-small]")],
          (x, y) => onPlane(this.pictures, x, y),
          () => box.getBoundingClientRect().top,
          (y) => blend(PAPER.top, PAPER.low, smooth(0, 1, y / this.tall)),
        ));
      if (this.making === making && !this.gone.signal.aborted) {
        if (!sheet) this.making = null;
        return (this.sheet = sheet);
      }
      // (The window has changed in the meantime; or it is all over.)
      if (sheet) this.gl.deleteTexture(sheet.photo);
      return null;
    };
    const making: Promise<Sheet | null> = make();
    return (this.making = making);
  }

  /** Into all of them. */
  private async showAll() {
    const mine = this.turn;
    const { all } = this;
    all.course = HOME;
    this.store.set({ open: null });
    // (There are a lot of them to come; and this is no longer about the last.)
    if (!this.sheet) this.scatter();
    const sheet = await this.allOfThem();
    if (mine !== this.turn || !sheet) return;
    this.open.go(0, 0.3, this.clock);
    all.form(sheet.places, { spread: 1.3, from: [-1.6, 1.4] });
    this.shown = { id: "all", at: sheet.at };
    // (These are right under the words, and none of them will stray.)
    this.shy.go(0.1, 1.5, this.clock);
    this.later(3, () => {
      if (this.shown?.id !== "all") return;
      this.shown.photo = sheet.photo;
      this.open.go(1, 1.4, this.clock);
    });
  }

  /** Opens it. */
  private async unfold(id: string) {
    const mine = this.turn;
    const held = this.shelf.photoFor(id);
    const photo = held.here ?? (await held.coming);
    if (mine !== this.turn || this.shown?.id !== id) return;
    if (!photo) {
      if (id === "days") this.store.set({ open: id });
      return;
    }
    this.shown.photo = photo;
    this.stirred = this.clock;
    if (!this.store.state.birds || ON_PAGE[id])
      this.open.go(1, this.takes(id).opens, this.clock);
    this.later(id === "days" ? 0.9 : 0, () => {
      this.store.set({ open: id });
      if (id !== "days") return;
      this.globe.wall = photo;
      this.grown.go(1, 1.4, this.clock);
    });
    this.ahead();
    // The first time, a gust goes through it: so that is what it is made of.
    if (!this.store.state.swept && id !== "days")
      this.later(2.1, () => {
        if (!this.store.state.birds) this.hand.blow();
      });
  }

  /** What will be wanted next, now there is time. */
  private ahead() {
    const { beats } = this.where;
    const next = beats
      .slice(beats.indexOf(this.beat) + 1)
      .find(({ kind }) => kind === "came" || kind === "days");
    if (!next?.id) return;
    this.shelf.placesFor(next.id);
    this.shelf.photoFor(next.id);
  }

  /** Lets the photograph on the page be seen, for one that can't be made. */
  private still(id: string | null) {
    for (const el of this.root.querySelectorAll("[data-plain]"))
      el.removeAttribute("data-plain");
    if (id) document.getElementById(id)?.setAttribute("data-plain", "");
  }

  // --- what can be asked of it ---------------------------------------------

  seeBirds(birds: boolean) {
    this.stirred = this.clock;
    this.wake();
    if (!this.shown?.photo || ON_PAGE[this.shown.id]) return;
    this.open.go(birds ? 0 : 1, birds ? 0.9 : 1.3, this.clock);
  }

  peek(id: string | null) {
    if (id === this.peeking) return;
    this.peeking = id;
    this.wake();
  }

  turnTo(day: number, there: boolean) {
    this.globe.turnTo(day, there);
    this.wake();
  }

  hold(on: boolean) {
    this.held = on;
    if (!on) this.wake();
  }

  // --- as it happens -------------------------------------------------------

  private listen() {
    const on = { signal: this.gone.signal, passive: true } as const;
    window.addEventListener("scroll", () => this.wake(), on);
    window.addEventListener("keydown", () => this.wake(), on);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) return;
        // (It was away, not slow.)
        this.before = performance.now();
        this.wake();
      },
      on,
    );
    const seen = new ResizeObserver(() => {
      const { wide, tall, beside } = this;
      this.measure();
      // (Which wipes it: and it is too late to be drawn with everything else.)
      if (this.started && !this.covered()) this.draw();
      this.wake();
      if (wide === this.wide && tall === this.tall) return;
      this.dropSheet();
      const { kind, id } = this.beat;
      if (kind === "lot" || kind === "rest") void this.showAll();
      else if (!this.shown) this.roam();
      // (Its straggling side is another side now.)
      else if (kind === "days" || beside !== this.beside)
        void this.show(id!, this.takes(id!).settles);
    });
    seen.observe(this.stage);
    seen.observe(this.root);
    this.gone.signal.addEventListener("abort", () => seen.disconnect());
  }

  /** Where the reader is, once they have been there long enough to mean it. */
  private follow(dt: number) {
    const { scrollY } = window;
    const moved = Math.abs(scrollY - this.scroll) / this.tall / dt;
    this.speed += (moved - this.speed) * ease(14, dt);
    if (scrollY !== this.scroll) this.stirred = this.clock;
    this.scroll = scrollY;
    const { beats } = this.where;
    const at = this.peeking
      ? (beats.find((b) => b.kind === "came" && b.id === this.peeking) ??
        this.where.at())
      : this.where.at();
    if (at === this.beat) {
      this.next = null;
      return;
    }
    if (this.next?.beat !== at) this.next = { beat: at, since: this.clock };
    const long = this.clock - this.next.since;
    const pause = at.kind === "came" ? PAUSE.came : PAUSE.wait;
    if (long < pause || (this.speed > 2.4 && long < 0.4)) return;
    this.next = null;
    this.go(at);
  }

  /** On by so much. */
  private move(dt: number) {
    const { hand, all, beat } = this;
    this.follow(dt);
    this.clock += dt;
    if (beat.kind === "wait" && beat.thing) this.ago();
    if (all.here < EVERYONE && this.clock > this.left + 1.1)
      this.rest.go(1, 0.9, this.clock);
    for (const cue of this.cues.filter(({ at }) => at <= this.clock)) {
      this.cues.splice(this.cues.indexOf(cue), 1);
      cue.go();
    }
    this.look();
    if (hand.follow(dt) && this.open.at(this.clock) > 0.9)
      this.store.set({ swept: true });
    // (Turned first, whatever the hand is doing: it is the hand that turns it.)
    if ((beat.kind === "days" && this.globe.step(dt)) || hand.busy)
      this.stirred = this.clock;

    this.spare = Math.min(this.spare + dt, 4 * STEP);
    const steps = Math.floor(this.spare / STEP + 1e-6);
    for (let i = 1; i <= steps; i++) {
      // (Nobody can point to a day if it flies off when they do.)
      if (beat.kind === "days") all.hand.reach = 0;
      else hand.reach(all, this.camera, i / steps, this.view);
      all.step(STEP);
    }
    if (steps) hand.settle();
    this.spare -= steps * STEP;
  }

  /** Whether any of it can be seen: not if there are words over all of it. */
  private covered() {
    const { scroll, tall, quiet, view, store } = this;
    if (scroll >= this.over) return true;
    let clear = true;
    for (const { box, sheet } of quiet) {
      if (!sheet || box.bottom < scroll) continue;
      if (box.top <= scroll && box.bottom >= scroll + tall) return true;
      if (box.top < scroll + view.bottom * 0.5) clear = false;
    }
    store.set({ clear });
    return false;
  }

  private draw() {
    const { air, all, clock, wide, tall, scroll, shown, camera } = this;
    const { sky, night } = this.skyNow();
    const open = this.open.at(clock);
    let photo: Photo | null = null;
    if (shown?.photo && open > 0)
      photo = {
        texture: shown.photo,
        at: shown.at,
        // (Along the bottom where the words are under it: it comes into sight
        // again below them, for as long as it takes to leave.)
        fray:
          shown.at !== WHOLE
            ? undefined
            : this.beside
              ? [0.5, 0, 0, 0]
              : this.view.left > 1
                ? [0.34, 0.34, 0.3, 0]
                : [0, 0, 0.3, 0],
      };

    const pad = 14;
    const quiet: Look["quiet"] = [];
    for (const { box, sheet } of this.quiet) {
      const [top, bottom] = [box.top - scroll, box.bottom - scroll];
      if (bottom < -80 || top > tall + 80 || quiet.length === 4) continue;
      quiet.push([
        sheet ? -1 : (box.left - pad) / wide,
        1 - (bottom + pad) / tall,
        sheet ? 2 : (box.right + pad) / wide,
        1 - (top - (sheet ? 26 : pad)) / tall,
      ]);
    }

    const rest = this.rest.at(clock);
    const dawn = this.dawn.at(clock);
    const near = FAR - all.course.at[2];
    const shy = mix(2, 90, this.shy.at(clock));
    air.draw(all, {
      ...lens(camera, wide, tall),
      top: sky.top,
      low: sky.low,
      night,
      body: BODY,
      picture: SEAT * (shown?.at[2] ?? 1),
      open: photo ? open : 0,
      backed: false,
      photo,
      some: rest > 0 ? { share: all.share(all.here), rest } : null,
      haze: HAZE,
      near: near < 1.2 ? 0.45 : 0,
      late: this.spare,
      quiet,
      shy: [shy / wide, shy / tall],
      sun:
        dawn > 0
          ? {
              at: this.beside ? [0.74, -0.06] : [0.72, 0.38],
              size: this.beside ? 0.62 : 0.3,
              colour: WARM,
              strength: dawn * (this.beside ? 0.75 : 0.3),
            }
          : null,
    });
    this.drawBall();
    this.paint(sky);
  }

  /** The day that is big: it comes up out of the first of the small ones. */
  private drawBall() {
    const k = this.grown.at(this.clock);
    if (k <= 0) return;
    const { days, ball } = this;
    const fine = this.canvas.width / this.wide;
    const small = (days.right - days.left) / 42;
    const off = this.camera.y - this.pictures.y;
    const x = mix(days.left + small, (ball.left + ball.right) / 2, k);
    const y = mix(days.top + small, (ball.top + ball.bottom) / 2, k);
    const size = mix(small, (ball.right - ball.left) / 2, k);
    this.globe.draw(
      x * fine,
      (y + off) * fine,
      size * fine,
      smooth(0, 0.12, k),
    );
  }

  /** The words are told what sky they are under, if it has changed. */
  private paint(sky: Sky) {
    const { skies, scroll, tall } = this;
    const now = [...sky.top, ...sky.low].map((v) => v.toFixed(3)).join();
    if (now !== this.painted) this.told++;
    this.painted = now;
    let words: [string, string][] | null = null;
    for (const one of skies) {
      if (one.told === this.told) continue;
      const fixed = one.el.dataset.sky === "always";
      if (
        !fixed &&
        (one.box.bottom < scroll - 200 || one.box.top > scroll + tall + 200)
      )
        continue;
      words ??= Object.entries(wordsOn(sky));
      for (const [name, value] of words) one.el.style.setProperty(name, value);
      one.told = this.told;
    }
  }

  private tick = (now: number) => {
    this.frame = 0;
    // (Safari's first one after a rest can take no time at all: and nothing can
    // be said to have gone any distance in that.)
    const dt = clamp((now - this.before) / 1000, 1e-3, 0.25);
    this.before = now;
    if (this.held || document.hidden) return;
    this.frame = requestAnimationFrame(this.tick);
    if (this.pace.took(dt)) this.measure();
    this.move(Math.min(dt, 1 / 24));
    if (!this.covered()) this.draw();
    const idle = this.clock - this.stirred;
    const settled = this.shown && this.open.done(this.clock);
    if (
      !this.cues.length &&
      this.sky.k.done(this.clock) &&
      idle > (settled ? DROWSY.picture : DROWSY.flying)
    ) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  };

  /** Something has happened. */
  private wake() {
    if (this.frame || this.held || this.gone.signal.aborted || !this.started)
      return;
    this.stirred = this.clock;
    this.before = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /**
   * Starts off already doing whatever belongs where the page was opened, so
   * that nothing on it seems to change: until it moves.
   */
  private async begin() {
    const { all, beat, shelf } = this;
    const { kind, id, thing } = beat;
    const at = () => window.scrollY;
    let steps = 8 * 60;
    if (kind === "came" || kind === "days") {
      const [places, photo] = await Promise.all([
        shelf.placesFor(id!).coming,
        shelf.photoFor(id!).coming,
      ]);
      if (this.gone.signal.aborted) return;
      if (places && photo && this.where.at() === beat) {
        this.scroll = at();
        this.form(id!, places, { spread: 0, hurry: 1 });
        this.shown!.photo = photo;
        this.open = new Glide(1);
        this.globe.wall = kind === "days" ? photo : null;
        this.later(0.1, () => {
          this.store.set({ open: id });
          if (kind === "days") this.grown.go(1, 1.4, this.clock);
        });
        if (kind === "came") this.later(1.6, () => this.hand.blow());
        this.later(3, () => this.ahead());
        steps = 5 * 60;
      } else this.beat = this.where.beats[0];
    } else if (kind === "lot") {
      // (They are there to be seen already, as they are: if they take their
      // time, it is better to be flying, and make them later.)
      const sheet = await Promise.race([
        this.allOfThem(),
        new Promise<null>((done) => setTimeout(done, MOMENT, null)),
      ]);
      if (this.gone.signal.aborted) return;
      if (sheet && this.where.at() === beat) {
        all.form(sheet.places, { spread: 0, hurry: 1 });
        this.shown = { id: "all", at: sheet.at, photo: sheet.photo };
        this.shy = new Glide(0.1);
        this.open = new Glide(1);
        steps = 5 * 60;
      } else this.beat = this.where.beats[0];
    } else {
      this.scroll = at();
      if (kind === "wait") {
        if (thing) this.ago();
        shelf.placesFor(id!);
        shelf.photoFor(id!);
      } else if (kind === "end") all.here = 1;
      else if (kind === "open") steps = OPENING.steps;
      this.rest = new Glide(all.here < EVERYONE ? 1 : 0);
      this.dawn = new Glide(kind === "turn" ? 1 : 0);
      this.roam();
    }
    // (A few at a time, so as not to be in anybody's way.)
    while (steps > 0) {
      for (let i = 0; i < 50 && steps > 0; i++, steps--) all.step(STEP);
      await new Promise(requestAnimationFrame);
      if (this.gone.signal.aborted) return;
    }
    // The photograph of the flock went up with the page, if that has moved.
    this.scroll = at();
    this.camera = this.wanted();
    if (this.beat.kind === "open") {
      this.camera = { ...this.camera, y: this.camera.y - this.scroll };
      this.pan(1.2);
      this.shy = new Glide(0);
      this.shy.go(1, 2.4, this.clock);
    }
    this.draw();
    this.started = true;
    this.store.set({ live: true });
    this.wake();
    if (process.env.NODE_ENV === "development")
      (window as unknown as { __flock?: unknown }).__flock = {
        page: this,
        // (And of what is on the page before it: scripts/year/stills.mjs.)
        OPENING,
        lens,
        LOOK: { body: BODY, picture: SEAT, haze: HAZE },
        hold: () => this.hold(true),
        fly: () => this.hold(false),
        // For taking pictures of it: on by so long, a step at a time.
        run: (seconds: number) => {
          for (let i = 0; i < Math.round(seconds * 60); i++) this.move(STEP);
          if (!this.covered()) this.draw();
          this.gl.finish();
        },
      };
  }

  private dropSheet() {
    if (this.sheet) this.gl.deleteTexture(this.sheet.photo);
    if (this.shown?.id === "all") this.shown = null;
    this.sheet = null;
    this.making = null;
  }

  private delete() {
    this.gone.abort();
    this.surround.done();
    this.dropSheet();
    this.turn++;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.still(null);
    for (const { el, was } of this.skies) el.setAttribute("style", was);
    for (const tally of this.tallies.values()) tally.done();
    this.shelf.delete();
    this.globe.delete();
    this.all.delete();
    this.air.delete();
  }
}
