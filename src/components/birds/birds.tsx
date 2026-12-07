"use client";

import * as React from "react";

import { Flock } from "@/lib/flock";

import { paint, tones } from "./draw";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * The sky: one canvas the size of the window. The flock (lib/flock.ts) is
 * moved on by however long the last frame took, then drawn (draw.ts).
 */
export function Birds() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const run = React.useRef<(on: boolean) => void>(() => {});
  // People who have asked for less motion get a still picture and a button;
  // nobody else needs one.
  const [switchable, setSwitchable] = React.useState(false);
  const [playing, setPlaying] = React.useState(true);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    // A different flight every visit.
    const flock = new Flock((Math.random() * 2 ** 32) >>> 0, width, height);
    const shades = tones(
      getComputedStyle(canvas).color,
      getComputedStyle(document.body).backgroundColor,
    );

    const fit = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const sharp = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * sharp);
      canvas.height = Math.round(height * sharp);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      flock.resize(width, height);
      paint(ctx, flock, width, height, shades);
    };
    fit();
    const watcher = new ResizeObserver(fit);
    watcher.observe(canvas);

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      // Never more than a twentieth of a second at once: coming back to the
      // tab, the flock carries on from where it was.
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      flock.step(dt);
      paint(ctx, flock, width, height, shades);
      frame = requestAnimationFrame(tick);
    };
    run.current = (on) => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (on) frame = requestAnimationFrame(tick);
      setPlaying(on);
    };

    const less = window.matchMedia(LESS_MOTION);
    const prefer = () => {
      setSwitchable(less.matches);
      run.current(!less.matches);
    };
    prefer();
    less.addEventListener("change", prefer);

    // A click or a tap is a fright: whoever is sitting near it takes off.
    const fright = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      flock.startle(
        (event.clientX - box.left - width / 2) / flock.unit,
        (height / 2 - (event.clientY - box.top)) / flock.unit,
      );
    };
    canvas.addEventListener("pointerdown", fright);

    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      less.removeEventListener("change", prefer);
      canvas.removeEventListener("pointerdown", fright);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="birds-sky"
        role="img"
        aria-label="A flock of birds flying in a loose figure eight. Some of them come down to sit on two wires for a while, then rejoin the rest."
      />
      {switchable ? (
        <button
          type="button"
          className="birds-switch"
          onClick={() => run.current(!playing)}
        >
          {playing ? "Pause" : "Play"}
        </button>
      ) : null}
    </>
  );
}
