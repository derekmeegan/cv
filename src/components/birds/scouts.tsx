"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import type { Crossing } from "@/lib/flock";
import { Scouts as Flight, scoutLength } from "@/lib/scouts";

import { Birds, type BirdsHandle } from "./birds";
import { flying } from "./draw";

import "./birds.css";

/* --- how often, and for how long: all in seconds -------------------------- */

/** After the page opens, the first birds come by somewhere in here. */
const FIRST = [3, 8];
/** Left alone, they come by again after this long. */
const AGAIN = [40, 90];
/** After they have been followed, longer. */
const REST = [90, 180];
/** Never sooner than this after the last time, whatever page that was on. */
const AT_LEAST = 20;
/**
 * How long the flock is watched before it starts coming down to sit, and
 * the one that does not comes to take you back.
 */
const SHOW = [40, 60];
/** The same, when it has tried once and been waved off. */
const SHOW_AGAIN = [20, 35];
/**
 * At /birds they are sent for: how soon they come, and how long they fly
 * about before they dive without being asked.
 */
const SENT_FOR = 0.8;
const UNASKED = 2.8;
/**
 * While the flock is being led about nobody comes to fetch you: not until
 * it has been left alone for this long.
 */
const LED = 12;
/** Up the page with one bird: left alone for this long, it goes. */
const ALONE = 14;
/**
 * A swipe is the finger or the mouse going this fast (pixels a second) into
 * the top or the bottom of the window.
 */
const SWIPE = 300;
/**
 * Reaching for a bird slows it down enough to be caught: from this far off
 * (pixels) one that is going its own way. The one that is following you is
 * reached for by coming this far in from the ring it flies round you (a
 * share of how far out that is); it stops coming after the hand while the
 * hand is coming after it.
 */
const REACH = 130;
const REACH_LED = 0.72;

/* -------------------------------------------------------------------------- */

const LESS_MOTION = "(prefers-reduced-motion: reduce)";
const REMEMBERED = "birds:last";
const SUMMONS = /^\/birds\/?$/;
const between = ([lo, hi]: number[]) => lo + (hi - lo) * Math.random();

type Phase =
  /** Nothing on the page: waiting for the next birds. */
  | "idle"
  /** One or two of them are flying about the window. */
  | "visit"
  /** They have been clicked: down the page to the flock, after them. */
  | "down"
  /** The flock, at the foot of the page. */
  | "show"
  /** Up the page again with one bird, which goes where it is led. */
  | "with"
  /** One of the flock is leading the way back to the top. */
  | "up";

/** The page being moved for you, from one place to another. */
interface Carry {
  from: number;
  to: () => number;
  time: number;
  lasts: number;
  /** Where it last put the page, to tell when someone else has moved it. */
  put: number;
  /**
   * Near the end the birds are told: on the way down to pull out of their
   * dive, on the way up to start their loop.
   */
  told: boolean;
}

/**
 * The easter egg on the About page. Every so often a bird or two comes up
 * from the bottom of the window, flies about, and leaves. Click one, and
 * they dive: the page scrolls down after them, past the end of what is
 * written, to the flock they came from (birds.tsx). Scroll back up whenever
 * you like and it is over; stay, and after a while the flock comes down to
 * sit, all but one, which comes up to you, flies you back to the top, does
 * a loop and is gone.
 *
 * The flock goes where a finger or a mouse leads it (that part is in
 * birds.tsx). Sweep up to the top of the window, or scroll up, and one bird
 * comes with you into the page while the rest sit down; it follows you
 * about up there. Sweep down to the foot of the window, or scroll back down,
 * and it takes you back to the flock, which gets up again.
 *
 * Any bird over the page can be clicked, whenever it is there: one that has
 * come up with you, or is flying you back to the top, turns round and takes
 * you down to the flock again.
 *
 * The same page at /birds sends for them: they come at once, and dive
 * without waiting to be clicked.
 *
 * Nothing is on the page until then: the flock and the birds over the page
 * are put at the end of the document only while they are wanted.
 */
export function Scouts() {
  const [scene, setScene] = React.useState(false);
  const [aloft, setAloft] = React.useState(false);
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const birdsRef = React.useRef<BirdsHandle>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const firstHit = React.useRef<HTMLButtonElement>(null);
  const secondHit = React.useRef<HTMLButtonElement>(null);
  const follow = React.useRef(() => {});
  const depart = React.useRef<(bird: Crossing) => void>(() => {});

  React.useEffect(() => {
    const less = window.matchMedia(LESS_MOTION);
    let phase: Phase = "idle";
    let flight: Flight | null = null;
    let carry: Carry | null = null;
    let timer = 0;
    let frame = 0;
    let last = 0;
    let pageY = window.scrollY;
    let scroll = 0;
    /** Since the page stopped being moved, while the birds finish. */
    let after = 0;
    /** For how long none of the flock has been in sight. */
    let unseen = 0;
    let ink = "";
    /** They have been sent for, and have not yet gone down. */
    let called = SUMMONS.test(window.location.pathname);
    /** The finger or the mouse: where it is in the window, and where it went down. */
    const hand = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      touch: false,
      downAt: 0,
      downX: 0,
      downY: 0,
      /** How fast it is going down the window (up is less than nothing). */
      fall: 0,
    };
    /** Where it has been for the last fifth of a second: time, y, and again. */
    const track: number[] = [];
    /** When it last moved, and when the flock was last left or come back to. */
    let moved = -1e9;
    let turned = -1e9;
    /** With one bird: it has been left alone, and is on its way out. */
    let going = false;
    /** On the way down: led there, by the one bird. */
    let led = false;
    /** How many fingers are on the glass, and how long the page has been still. */
    let fingers = 0;
    let rested = 0;

    const remember = () => {
      try {
        localStorage.setItem(REMEMBERED, String(Date.now()));
      } catch {
        // Nowhere to keep it: they will just come when they come.
      }
    };
    /** Seconds since the birds last came by, on whatever page. */
    const since = () => {
      try {
        const at = Number(localStorage.getItem(REMEMBERED));
        return at ? (Date.now() - at) / 1000 : Infinity;
      } catch {
        return Infinity;
      }
    };

    /* --- waiting ----------------------------------------------------------- */

    const wait = (seconds: number, then: () => void) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(then, seconds * 1000);
    };
    /** Back to nothing on the page, and the next birds some while off. */
    const rest = (span: number[]) => {
      phase = "idle";
      flight = null;
      carry = null;
      going = false;
      led = false;
      setAloft(false);
      setScene(false);
      wait(Math.max(between(span), AT_LEAST - since()), arrive);
    };

    /* --- the birds over the page ------------------------------------------- */

    const size = () => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const width = window.innerWidth;
      const height = window.innerHeight;
      const sharp = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * sharp);
      const h = Math.round(height * sharp);
      // (Setting either, even to what it was, wipes the canvas.)
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx?.setTransform(sharp, 0, 0, sharp, 0, 0);
      ink ||= getComputedStyle(canvas).color;
      return ctx ? { ctx, width, height } : null;
    };

    const draw = () => {
      const on = size();
      if (!on || !flight) return;
      const { ctx, width, height } = on;
      ctx.clearRect(0, 0, width, height);
      ctx.lineJoin = "round";
      ctx.fillStyle = ctx.strokeStyle = ink;
      const hits = [firstHit.current, secondHit.current];
      flight.birds.forEach((b, i) => {
        const x = width / 2 + b.x;
        const y = height / 2 - b.y;
        flying(ctx, b, x, y, flight!.len * b.size);
        // Something to click goes along with each, while they can be.
        const hit = hits[i];
        if (!hit) return;
        hit.hidden = phase !== "visit" && phase !== "with" && phase !== "up";
        hit.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      for (let i = flight.birds.length; i < hits.length; i++) {
        const hit = hits[i];
        if (hit) hit.hidden = true;
      }
    };

    const fly = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const land = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      flight = null;
      setAloft(false);
    };

    /* --- moving the page ---------------------------------------------------- */

    const deepest = () =>
      document.documentElement.scrollHeight - window.innerHeight;
    const take = (to: () => number, quick = false) => {
      const from = window.scrollY;
      const far = Math.abs(Math.min(to(), deepest()) - from);
      carry = {
        from,
        to,
        time: 0,
        lasts: quick
          ? Math.min(3.6, Math.max(1.1, far / 900))
          : Math.min(4.2, Math.max(1.9, far / 850)),
        put: from,
        told: false,
      };
      after = 0;
    };
    /** Moves the page on. True once it has arrived. */
    const move = (c: Carry, dt: number) => {
      c.time += dt;
      const p = Math.min(1, c.time / c.lasts);
      // Slowly off, slowly in.
      const k = p * p * p * (p * (6 * p - 15) + 10);
      const to = Math.max(0, Math.min(c.to(), deepest()));
      const y = c.from + (to - c.from) * k;
      window.scrollTo({ top: y, behavior: "instant" });
      c.put = window.scrollY;
      return p >= 1;
    };
    /** Whoever touches the page while it is being moved takes it back. */
    const letGo = () => {
      if (!carry) return;
      const looping = carry.told;
      carry = null;
      after = 1e-6;
      if (phase === "down" && led) {
        // Stopped on the way back down: the bird stays with whoever did.
        phase = "with";
        led = false;
        flight?.follow(hand.x, hand.y);
      } else if (phase === "down") flight?.leave(-1);
      // (At the top already and into its loop, it finishes that.)
      if (phase === "up" && !looping) flight?.leave(1);
    };
    const keys = new Set([
      "ArrowUp",
      "ArrowDown",
      "PageUp",
      "PageDown",
      "Home",
      "End",
      " ",
    ]);
    const key = (event: KeyboardEvent) => {
      if (keys.has(event.key)) letGo();
    };

    /** How much of the flock is in the window: 0 none of it, 1 all. */
    const sight = () => {
      const foot = sceneRef.current;
      if (!foot) return 0;
      const box = foot.getBoundingClientRect();
      const seen =
        Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
      return Math.max(0, seen) / Math.max(1, box.height);
    };

    /* --- what happens, in order --------------------------------------------- */

    /** A bird or two comes up from the bottom of the window. */
    function arrive() {
      if (phase !== "idle") return;
      if (less.matches) return called ? still() : undefined;
      if (document.hidden) return wait(called ? 0.5 : 4, arrive);
      remember();
      flight = new Flight(
        (Math.random() * 2 ** 32) >>> 0,
        window.innerWidth,
        window.innerHeight,
      );
      flight.visit(Math.random() < 0.55 ? 1 : 2);
      phase = "visit";
      setAloft(true);
      fly();
    }

    /**
     * Sent for by someone who has asked for less motion: no birds over the
     * page and no flying down it, only the flock, still, where the page is
     * put straight away. (It has a Play button: see birds.tsx.)
     */
    function still() {
      const foot = sceneRef.current;
      if (!foot) {
        setScene(true);
        return wait(0.05, still);
      }
      called = false;
      window.scrollTo({
        top: foot.getBoundingClientRect().top + window.scrollY,
        behavior: "instant",
      });
      phase = "show";
      unseen = 0;
    }

    /**
     * One of them was clicked: down they go, and the page after them.
     * (Whichever of them it was, and whenever: the one that came up the
     * page with you, or is on its way to the top or out, goes back down.)
     */
    follow.current = () => {
      if (phase === "with" || phase === "up") return goBack(true, true);
      if (phase !== "visit" || !flight) return;
      called = false;
      phase = "down";
      carry = null;
      after = 0;
      flight.ease = 1;
      flight.lead(1);
      setScene(true);
    };

    /** The flock is on its own now, for a while. */
    const watch = (span: number[]) => {
      phase = "show";
      led = false;
      unseen = 0;
      wait(between(span), sendOff);
    };
    /**
     * The flock is asked to finish: to come down and sit, and for the one
     * that does not to come and fetch whoever is watching.
     */
    function sendOff() {
      if (phase !== "show") return;
      const len = scoutLength(window.innerWidth, window.innerHeight);
      // Not while they are being led about.
      if (performance.now() - moved < LED * 1000) return wait(4, sendOff);
      // Only if they are watching; and it may not be ready to send one.
      if (sight() < 0.6 || document.hidden || !birdsRef.current?.sendOff(len))
        wait(3, sendOff);
    }

    /**
     * Up the page and away from the flock, with one of them: the one nearest
     * the hand. The rest sit down. `carried`: the page is moved up as well,
     * a window's height (otherwise whoever it is has moved it themselves).
     */
    const comeAway = (carried: boolean) => {
      if (phase !== "show" || less.matches) return;
      const from = birdsRef.current?.comeAway(hand.x, hand.y);
      if (!from) return;
      window.clearTimeout(timer);
      turned = moved = performance.now();
      phase = "with";
      going = false;
      flight = new Flight(
        (Math.random() * 2 ** 32) >>> 0,
        window.innerWidth,
        window.innerHeight,
      );
      flight.adopt(from);
      flight.follow(hand.x, hand.y);
      const foot = sceneRef.current;
      if (carried && foot)
        take(
          () =>
            foot.getBoundingClientRect().top +
            window.scrollY -
            window.innerHeight,
          true,
        );
      setAloft(true);
      fly();
    };

    /**
     * Back down to the flock, the one bird first. `carried`: the page is
     * taken down after it (otherwise it is down there already). `caught`:
     * it was clicked, which turns it round even on its way out, or on its
     * way to the top with you at the end.
     */
    const goBack = (carried: boolean, caught = false) => {
      if (!flight || (phase !== "with" && !(caught && phase === "up"))) return;
      if (going && !caught) return;
      turned = performance.now();
      phase = "down";
      led = true;
      going = false;
      carry = null;
      flight.ease = 1;
      if (carried) {
        // (The next frame takes the page down after it.)
        after = 0;
        flight.lead(1);
      } else {
        after = 1e-6;
        const top = sceneRef.current?.getBoundingClientRect().top ?? 0;
        flight.head(hand.x, (Math.max(top, 0) + window.innerHeight) / 2);
        birdsRef.current?.rouse();
      }
    };
    /** It has left the flock: up the page with it. */
    depart.current = (bird) => {
      if (phase !== "show") return;
      window.clearTimeout(timer);
      phase = "up";
      flight = new Flight(
        (Math.random() * 2 ** 32) >>> 0,
        window.innerWidth,
        window.innerHeight,
      );
      flight.adopt(bird);
      flight.lead(-1);
      take(() => 0);
      setAloft(true);
      fly();
    };

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const y = window.scrollY;
      if (!flight || !dt) {
        pageY = y;
        scroll = 0;
        return draw();
      }

      // How fast the page is going by, whoever is moving it.
      scroll += ((y - pageY) / dt - scroll) * Math.min(1, dt * 12);
      pageY = y;

      if (phase === "down" && !carry && !after && sceneRef.current) {
        // The flock is in place at the foot of the page: off we go.
        const foot = sceneRef.current;
        take(() => foot.getBoundingClientRect().top + window.scrollY, led);
      }
      if (carry) {
        // Has someone else moved the page since it was last put?
        if (Math.abs(y - carry.put) > 3) letGo();
        else if (move(carry, dt)) {
          if (phase === "up" && !carry.told) flight.loopOff();
          carry = null;
          after = 1e-6;
        } else if (
          phase === "down" &&
          !carry.told &&
          carry.time > carry.lasts * 0.7
        ) {
          // Nearly there: out of the dive, and in among them. (If they
          // were left sitting, this is when they get up.)
          carry.told = true;
          const side = flight.birds[0].x < 0 ? 0.62 : 0.38;
          flight.head(side * window.innerWidth, 0.34 * window.innerHeight);
          if (led) birdsRef.current?.rouse();
        } else if (
          phase === "up" &&
          !carry.told &&
          carry.time > carry.lasts * 0.9
        ) {
          // The top, all but: a loop to finish, and away.
          carry.told = true;
          flight.loopOff();
        }
      } else if (after) after += dt;

      flight.step(dt, phase === "visit" ? 0 : scroll);
      draw();

      if (phase === "visit" && called && flight.time > UNASKED) {
        // Sent for: they do not wait to be followed.
        follow.current();
      } else if (phase === "visit" && flight.gone) {
        // Nobody followed: nothing happened.
        land();
        rest(AGAIN);
      } else if (phase === "down" && !carry && after) {
        const seen = sight();
        if (
          birdsRef.current &&
          after > (seen > 0.9 ? 0.35 : 1.2) &&
          seen > 0.3
        ) {
          // Arrived: they are the flock's now.
          birdsRef.current.welcome(flight.crossings());
          land();
          watch(SHOW);
        } else if (led && seen < 0.3 && after > 1.2) {
          // Led back down, but the page has gone up again: so does it.
          phase = "with";
          led = false;
          flight.follow(hand.x, hand.y);
        } else if (flight.gone) {
          // Called off on the way down: they went on without you.
          land();
          watch(SHOW);
        }
      } else if (phase === "with") {
        if (going) {
          // Left alone, it has done its loop and gone: that is the end.
          if (flight.gone) {
            land();
            rest(REST);
          }
        } else if (carry) {
          // (On the way up.)
        } else if (hand.touch) {
          // A finger cannot move the page from on top of the flock, so
          // once it has brought a good part of it into the window and let
          // go, the bird takes the page the rest of the way.
          rested = Math.abs(scroll) < 20 && !fingers ? rested + dt : 0;
          if (rested > 0.25 && sight() > 0.25) goBack(true);
        } else if (sight() > 0.6) goBack(false);
        if (
          phase === "with" &&
          !going &&
          !carry &&
          performance.now() - moved > ALONE * 1000
        ) {
          going = true;
          flight.ease = 1;
          flight.loopOff();
        }
      } else if (phase === "up" && !carry && flight.gone) {
        land();
        // At the top, it is over. Waved off part way, the flock is still
        // there: it gets up again, and another will try later.
        if (sight() > 0) {
          birdsRef.current?.rouse();
          watch(SHOW_AGAIN);
        } else rest(REST);
      }
    }

    /* --- watching the page -------------------------------------------------- */

    /** How far the hand is from the nearest of them, in pixels. */
    const off = () => {
      const x = hand.x - window.innerWidth / 2;
      const y = window.innerHeight / 2 - hand.y;
      let least = Infinity;
      for (const b of flight?.birds ?? [])
        least = Math.min(least, Math.hypot(b.x - x, b.y - y));
      return least;
    };
    /**
     * The one bird goes after the hand: unless the hand is going after it,
     * when it slows down and stays about where it is, to be caught.
     */
    const bring = () => {
      if (phase !== "with" || !flight || going) return;
      const reaching = off() < REACH_LED * flight.ring();
      flight.ease = reaching ? 0.35 : 1;
      if (!reaching) flight.follow(hand.x, hand.y);
    };

    // The finger or the mouse has moved.
    const point = (event: PointerEvent) => {
      const now = performance.now();
      hand.x = event.clientX;
      hand.y = event.clientY;
      hand.touch = event.pointerType === "touch";
      moved = now;
      track.push(now, hand.y);
      while (track.length > 2 && track[0] < now - 200) track.splice(0, 2);
      hand.fall =
        track.length > 2
          ? ((hand.y - track[1]) / Math.max(1, now - track[0])) * 1000
          : 0;
      const edge = Math.max(56, 0.11 * window.innerHeight);
      const ready = now - turned > 900 && !carry;
      if (flight && (phase === "visit" || phase === "up" || going)) {
        // Reaching for one slows them down enough to be caught.
        flight.ease = off() < REACH ? 0.45 : 1;
      } else if (phase === "with" && flight) {
        bring();
        // A mouse swept down to the foot of the window: back to the flock.
        // (A finger going that way is moving the page, the other way.)
        if (
          ready &&
          !hand.touch &&
          hand.y > window.innerHeight - edge &&
          hand.fall > SWIPE
        )
          goBack(true);
      } else if (phase === "show") {
        // Swept up to the top of the window: up the page, with one of them.
        if (ready && hand.y < edge && hand.fall < -SWIPE && sight() > 0.6)
          comeAway(true);
      }
    };
    const press = (event: PointerEvent) => {
      hand.x = hand.downX = event.clientX;
      hand.y = hand.downY = event.clientY;
      hand.touch = event.pointerType === "touch";
      hand.downAt = moved = performance.now();
      track.length = 0;
    };
    // At the flock a finger cannot move the page (it leads the birds), so a
    // flick of one, up or down, is taken for wanting the page back.
    const lift = (event: PointerEvent) => {
      if (phase !== "show" || event.pointerType !== "touch") return;
      const now = performance.now();
      const dx = event.clientX - hand.downX;
      const dy = event.clientY - hand.downY;
      if (
        now - hand.downAt < 320 &&
        Math.abs(dy) > 70 &&
        Math.abs(dy) > 1.4 * Math.abs(dx) &&
        now - turned > 900 &&
        sight() > 0.6
      )
        comeAway(true);
    };
    // A finger that is moving the page does not say where it is any other
    // way.
    const touch = (event: TouchEvent) => {
      letGo();
      fingers = event.touches.length;
      const at = event.touches[0];
      if (!at) return;
      hand.x = at.clientX;
      hand.y = at.clientY;
      hand.touch = true;
      moved = performance.now();
      bring();
    };
    const drag = (event: TouchEvent) => {
      const at = event.touches[0];
      if (!at) return;
      hand.x = at.clientX;
      hand.y = at.clientY;
      moved = performance.now();
      bring();
    };
    const lifted = (event: TouchEvent) => {
      fingers = event.touches.length;
    };
    // A mouse swept right out of the window, by the top or the bottom.
    const out = (event: MouseEvent) => {
      const now = performance.now();
      if (now - turned < 900 || carry || now - moved > 150) return;
      if (
        phase === "show" &&
        event.clientY <= 0 &&
        hand.fall < -SWIPE &&
        sight() > 0.6
      )
        comeAway(true);
      else if (
        phase === "with" &&
        !going &&
        event.clientY >= window.innerHeight - 1 &&
        hand.fall > SWIPE
      )
        goBack(true);
    };
    const resize = () => flight?.resize(window.innerWidth, window.innerHeight);

    // Is the flock in sight? Out of it for a moment, having been watched,
    // means whoever it was has gone back to reading: it is put away.
    const look = window.setInterval(() => {
      // Scrolled most of the way off the flock: one of them comes too.
      // (On a phone the page goes the rest of the way up too: a finger
      // could not move it from on top of what is left of the flock.)
      if (
        phase === "show" &&
        sceneRef.current &&
        sight() < 0.5 &&
        performance.now() - turned > 600
      )
        comeAway(hand.touch && sight() > 0.02);
      if (phase !== "show" || sight() > 0) unseen = 0;
      else if ((unseen += 0.25) >= 1.5) {
        window.clearTimeout(timer);
        rest(REST);
      }
    }, 250);

    window.addEventListener("wheel", letGo, { passive: true });
    window.addEventListener("touchstart", touch, { passive: true });
    window.addEventListener("touchmove", drag, { passive: true });
    window.addEventListener("touchend", lifted, { passive: true });
    window.addEventListener("touchcancel", lifted, { passive: true });
    window.addEventListener("keydown", key);
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", lift, { passive: true });
    document.documentElement.addEventListener("mouseleave", out);
    window.addEventListener("resize", resize);

    if (called) wait(SENT_FOR, arrive);
    else wait(Math.max(between(FIRST), AT_LEAST - since()), arrive);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(look);
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", letGo);
      window.removeEventListener("touchstart", touch);
      window.removeEventListener("touchmove", drag);
      window.removeEventListener("touchend", lifted);
      window.removeEventListener("touchcancel", lifted);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", lift);
      document.documentElement.removeEventListener("mouseleave", out);
      window.removeEventListener("resize", resize);
    };
  }, []);

  if (!scene && !aloft) return null;
  return createPortal(
    <>
      {scene ? (
        <div ref={sceneRef} className="birds-scene">
          <Birds ref={birdsRef} onDepart={(bird) => depart.current(bird)} />
        </div>
      ) : null}
      {aloft ? (
        <div className="birds-scouts">
          <canvas ref={canvasRef} aria-hidden="true" />
          <button
            ref={firstHit}
            type="button"
            className="birds-scout"
            aria-label="Follow the bird"
            hidden
            onClick={() => follow.current()}
          />
          <button
            ref={secondHit}
            type="button"
            className="birds-scout"
            aria-label="Follow the other bird"
            hidden
            onClick={() => follow.current()}
          />
        </div>
      ) : null}
    </>,
    document.body,
  );
}
