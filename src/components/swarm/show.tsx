"use client";

import * as React from "react";

import { Engine, TOTAL_BEATS, pulseAt } from "./audio";
import { Clip } from "./clip";
import { LEDGER, ROLL, RUN } from "./roll";
import { Stage } from "./stage";

import "./swarm.css";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";
/** After the music has stopped, how long the dark is left up (beats). */
const AFTER = 8;
/** With the sound taken away and not given back, how long it waits (ms). */
const PATIENCE = 6000;
/**
 * For working on it: /swarm#64 picks the show up at beat 64, and /swarm#64q
 * does that with the sound off. Only there, and only a number: the anchor
 * of a heading on some other page is not one.
 */
const seek = () => {
  const mark = /^\/swarm\/?$/.test(window.location.pathname)
    ? /^(\d+(?:\.\d+)?)(q?)$/.exec(window.location.hash.slice(1))
    : null;
  return { from: mark ? Number(mark[1]) : 0, quiet: mark?.[2] === "q" };
};

/**
 * The show: the whole window, black, with a prompt in the middle of it.
 * Nothing plays until the prompt is entered (a click, a tap or Enter): it
 * is loud, and a browser wants to be asked. Then the music (audio.ts), the
 * stage (stage.ts) and the video (clip.ts) all run off the one clock, and
 * when the music has crashed the page comes back.
 */
export default function Show({ onClose }: { onClose: () => void }) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const seatRef = React.useRef<HTMLDivElement>(null);
  const engineRef = React.useRef<Engine | null>(null);
  const clipRef = React.useRef<Clip | null>(null);
  const stageRef = React.useRef<Stage | null>(null);
  const fromRef = React.useRef(0);
  const [on, setOn] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  // Without the flashing: for anyone who has asked their machine for less
  // motion, and for anyone who asks here.
  const [calm, setCalm] = React.useState(
    () => window.matchMedia(LESS_MOTION).matches,
  );
  const calmRef = React.useRef(calm);
  const close = React.useRef(onClose);
  React.useEffect(() => {
    close.current = onClose;
  });
  React.useEffect(() => {
    calmRef.current = calm;
    stageRef.current?.setCalm(calm);
  }, [calm]);

  /** Entered: has to be called from a click or a key, for the sound. */
  const start = React.useCallback(() => {
    const seat = seatRef.current;
    if (engineRef.current || !seat) return;
    const { from, quiet } = seek();
    const engine = new Engine();
    engine.setMuted(quiet);
    void engine.start();
    // What is seen and said goes by what is being heard.
    const clip = new Clip(seat, () => from + engine.heard());
    clip.setMuted(quiet);
    clip.start();
    engineRef.current = engine;
    clipRef.current = clip;
    fromRef.current = from;
    setMuted(quiet);
    setOn(true);
  }, []);

  const hush = React.useCallback(() => {
    setMuted((was) => {
      engineRef.current?.setMuted(!was);
      clipRef.current?.setMuted(!was);
      return !was;
    });
  }, []);

  // The page underneath keeps still and out of reach, and the keys are the
  // show's. When it goes, whatever had the keys before has them back.
  React.useEffect(() => {
    const root = rootRef.current;
    const page = document.documentElement;
    const was = page.style.overflow;
    page.style.overflow = "hidden";
    const before = document.activeElement as HTMLElement | null;
    const under = [...document.body.children].filter(
      (one) => !(root && one.contains(root)) && !one.hasAttribute("inert"),
    );
    for (const one of under) one.setAttribute("inert", "");
    root?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close.current();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Enter" || event.key === " ") {
        // On one of the show's own buttons, the key is that button's.
        const at = event.target;
        if (at instanceof HTMLButtonElement && root?.contains(at)) return;
        event.preventDefault();
        start();
      } else if (event.key.toLowerCase() === "m") hush();
    };
    // A click on the video takes the keys into its frame: they are taken
    // back, or Escape would stop working.
    let back = 0;
    const left = () => {
      window.clearTimeout(back);
      back = window.setTimeout(() => {
        if (document.activeElement?.tagName === "IFRAME")
          root?.focus({ preventScroll: true });
      });
    };
    window.addEventListener("keydown", key);
    window.addEventListener("blur", left);
    return () => {
      for (const one of under) one.removeAttribute("inert");
      page.style.overflow = was;
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", left);
      window.clearTimeout(back);
      engineRef.current?.stop();
      engineRef.current = null;
      clipRef.current?.stop();
      clipRef.current = null;
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [start, hush]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const seat = seatRef.current;
    const engine = engineRef.current;
    if (!on || !canvas || !seat || !engine) return;
    const stage = new Stage(
      canvas,
      ROLL,
      RUN.seconds,
      LEDGER,
      getComputedStyle(document.body).fontFamily,
      calmRef.current,
    );
    stageRef.current = stage;
    const watcher = new ResizeObserver(() => stage.resize());
    watcher.observe(canvas);

    // The sound can be taken away (a call, a lock, another app): it is
    // asked for again when the page is back, and at any touch or key.
    const wake = () => engine.wake();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);

    const from = fromRef.current;
    let frame = 0;
    let stalled = 0;
    let last = 0;
    const tick = () => {
      const now = performance.now();
      const beat = from + engine.heard();
      // Over; or the sound has gone and is not coming back.
      // Frames stop while the page is away: that time does not count.
      if (!engine.stalled || document.hidden || now - last > 500) stalled = 0;
      else if (!stalled) stalled = now;
      last = now;
      if (
        beat >= TOTAL_BEATS + AFTER ||
        (stalled && now - stalled > PATIENCE)
      ) {
        close.current();
        return;
      }
      const still = calmRef.current;
      const p = pulseAt(Math.min(beat, TOTAL_BEATS - 0.001));
      if (beat < TOTAL_BEATS) stage.frame(p, now / 1000);
      clipRef.current?.frame(p);
      // The video goes where the stage has put it, and takes the hits too.
      const { x, y, w, h, on: shown } = stage.seat;
      seat.style.visibility =
        shown && beat < TOTAL_BEATS ? "visible" : "hidden";
      if (shown) {
        const hit = still ? 0 : (p.kick * 0.4 + p.snare) * p.heat;
        const swell = still ? 0 : 0.03 * p.kick * p.heat;
        seat.style.width = `${w}px`;
        seat.style.height = `${h}px`;
        seat.style.transform =
          `translate(${x + (Math.random() - 0.5) * hit * 14}px, ${y + (Math.random() - 0.5) * hit * 14}px) ` +
          `rotate(${(Math.random() - 0.5) * hit * 3}deg) scale(${1 + swell})`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      stageRef.current = null;
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
  }, [on]);

  return (
    <div
      ref={rootRef}
      className="swarm"
      role="dialog"
      aria-modal="true"
      aria-label="Swarm"
      tabIndex={-1}
      data-on={on}
    >
      <canvas ref={canvasRef} className="swarm-stage" aria-hidden="true" />
      <div ref={seatRef} className="swarm-seat" />
      {on ? null : (
        <button type="button" className="swarm-gate" onClick={start}>
          <span className="swarm-prompt">claude, mega cook</span>
          <span className="swarm-hint">
            <span className="swarm-hint-key">enter</span>
            <span className="swarm-hint-tap">tap</span> · it is loud
            {calm ? null : ", and it flashes"}
          </span>
        </button>
      )}
      <div className="swarm-keys">
        <button type="button" onClick={() => setCalm((was) => !was)}>
          {calm ? "flashes off" : "flashes on"}
        </button>
        {on ? (
          <button type="button" onClick={hush}>
            {muted ? "sound off" : "sound on"}
          </button>
        ) : null}
        <button type="button" onClick={() => close.current()}>
          esc
        </button>
      </div>
    </div>
  );
}
