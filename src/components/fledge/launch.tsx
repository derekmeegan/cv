"use client";

import * as React from "react";

import { sitting } from "@/components/birds/draw";

import "./fledge.css";

type GameModule = typeof import("./game");

/** How long the bird is, in pixels, and how far along the line it sits. */
const SIZE = 25;
const ALONG = 0.7;
const TOP = 44;

/** The About page by another address, which goes straight down to the bird. */
const SUMMONS = /^\/fledge\/?$/;

/**
 * A bird on a line, at the foot of the About page. Press space down there, or
 * press the bird, and it takes off, and the page with it (game.tsx).
 *
 * `children` is whatever else is flying about, which is put away meanwhile.
 */
export function Launch({ children }: { children?: React.ReactNode }) {
  const button = React.useRef<HTMLButtonElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [module_, setModule] = React.useState<GameModule | null>(null);
  const [perch, setPerch] = React.useState<{ x: number; y: number } | null>(
    null,
  );
  /** Off its perch: it is in the game. */
  const [flown, setFlown] = React.useState(false);
  const [able, setAble] = React.useState(true);
  const leaving = React.useRef(false);
  const sound = React.useRef<AudioContext | null>(null);
  const [speaker, setSpeaker] = React.useState<AudioContext | null>(null);

  /** Where on the page the bird is. */
  const sit = React.useCallback(() => {
    const box = button.current?.getBoundingClientRect();
    if (box)
      setPerch({
        x: box.left + window.scrollX + box.width * ALONG,
        y: box.top + window.scrollY + TOP,
      });
  }, []);

  const fetchGame = React.useCallback(async () => {
    const m = await import("./game");
    setModule(m);
    return m;
  }, []);

  const go = React.useCallback(async () => {
    const at = button.current;
    if (!at || leaving.current) return;
    leaving.current = true;
    // (Browsers only allow sound that was asked for, and this is asking.)
    try {
      sound.current ??= new AudioContext({ latencyHint: "interactive" });
      void sound.current.resume();
    } catch {
      // Then it is a quiet one.
    }
    setSpeaker(sound.current);
    // Let it get its wings out before everything stops for a moment.
    await Promise.all([fetchGame(), new Promise((r) => setTimeout(r, 180))]);
    sit();
  }, [fetchGame, sit]);

  const back = React.useCallback((home: boolean) => {
    leaving.current = false;
    setPerch(null);
    setFlown(false);
    void sound.current?.suspend();
    if (!home) return button.current?.focus({ preventScroll: true });
    // At the top of the page, and by its own name, whichever it came in by.
    button.current?.blur();
    if (SUMMONS.test(window.location.pathname))
      window.history.replaceState(null, "", "/" + window.location.search);
  }, []);

  /* The bird itself: looks one way, then the other, and shuffles about. */
  React.useEffect(() => {
    const place = canvas.current;
    const ctx = place?.getContext("2d");
    if (!place || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let seen = false;
    let face = -1;
    let turn = 2;
    let hop = 1;
    let open = 0;
    let last = 0;
    let beat = 0;
    const draw = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const sharp = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(place.clientWidth * sharp);
      const h = Math.round(place.clientHeight * sharp);
      if (place.width !== w) place.width = w;
      if (place.height !== h) place.height = h;
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      ctx.clearRect(0, 0, w, h);
      turn -= dt;
      if (turn < 0) {
        turn = 1.6 + Math.random() * 3.5;
        hop = 0;
        if (Math.random() < 0.7) face = -face;
      }
      hop = Math.min(1, hop + dt * 5);
      open += ((leaving.current ? 1 : 0) - open) * Math.min(1, dt * 14);
      beat += dt * 26;
      const up = 3 * Math.sin(Math.PI * hop) + open * 7;
      ctx.lineJoin = "round";
      ctx.fillStyle = ctx.strokeStyle = getComputedStyle(document.body).color;
      sitting(
        ctx,
        { face, fold: 1 - open, beat },
        place.clientWidth * ALONG,
        TOP - up,
        SIZE,
      );
      frame = seen && !still.matches ? requestAnimationFrame(draw) : 0;
    };
    const sight = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      cancelAnimationFrame(frame);
      last = 0;
      if (seen) frame = requestAnimationFrame(draw);
    });
    sight.observe(place);
    return () => {
      sight.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  /*
   * Once it is in sight, the game is fetched, and then built: on a phone, only
   * if somebody has stopped to look.
   */
  React.useEffect(() => {
    const place = button.current;
    if (!place) return;
    setAble(typeof WebGL2RenderingContext !== "undefined");
    let timer = 0;
    let seen = false;
    const sight = new IntersectionObserver((entries) => {
      window.clearTimeout(timer);
      seen = entries[entries.length - 1].isIntersecting;
      if (!seen) return;
      timer = window.setTimeout(async () => {
        const m = await fetchGame();
        if (!seen) return;
        const wait = window.matchMedia("(pointer: fine)").matches ? 0 : 900;
        timer = window.setTimeout(() => m.prepare(), wait);
      }, 500);
    });
    sight.observe(place);
    return () => {
      seen = false;
      window.clearTimeout(timer);
      sight.disconnect();
    };
  }, [fetchGame]);

  /* Sent for by name: down to where it is. */
  React.useEffect(() => {
    if (!SUMMONS.test(window.location.pathname)) return;
    const timer = window.setTimeout(
      () =>
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "smooth",
        }),
      900,
    );
    return () => window.clearTimeout(timer);
  }, []);

  /* Space, at the foot of the page, where it has next to nothing else to do. */
  React.useEffect(() => {
    if (perch) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat || event.shiftKey) return;
      if (event.target instanceof Element && event.target !== document.body)
        return;
      const { scrollHeight } = document.documentElement;
      const box = button.current?.getBoundingClientRect();
      if (window.scrollY + window.innerHeight < scrollHeight - 90) return;
      if (!box || box.top < 0 || box.top > window.innerHeight) return;
      event.preventDefault();
      void go();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, perch]);

  if (!able) return children;
  return (
    <>
      <button
        ref={button}
        type="button"
        data-fledge
        className="fledge-perch"
        onClick={() => void go()}
      >
        <canvas
          ref={canvas}
          aria-hidden="true"
          style={flown ? { visibility: "hidden" } : undefined}
        />
        <span className="fledge-line" />
        <span>
          {perch && !flown ? (
            "Stretching its wings…"
          ) : (
            <>
              <span className="fledge-mouse">Press space to fly</span>
              <span className="fledge-finger">Tap to fly</span>
            </>
          )}
        </span>
      </button>
      {module_ && perch ? (
        <module_.Game
          perch={perch}
          size={SIZE}
          sound={speaker}
          onAgain={sit}
          onReady={() => setFlown(true)}
          onLeave={back}
        />
      ) : null}
      {perch ? null : children}
    </>
  );
}
