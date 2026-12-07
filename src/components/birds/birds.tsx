"use client";

import * as React from "react";

import { Flock, type Crossing } from "@/lib/flock";

import { paint, tones } from "./draw";

import "./birds.css";

const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/** What the page above can ask of the flock (see scouts.tsx). */
export interface BirdsHandle {
  /** Birds flying in from the page: where they are in the window. */
  welcome(arrivals: Crossing[]): void;
  /**
   * The end of the show: everyone comes down to sit but one, and that one
   * goes up and out, to be `len` pixels long by the time it goes; `onDepart`
   * is told when it has. False if the flock is not ready.
   */
  sendOff(len: number): boolean;
  /** Not the end after all: everyone sitting gets up again. */
  rouse(): void;
  /**
   * Whoever was leading the flock is off up the page: the bird nearest this
   * place in the window goes with them, out of the flock at once (where it
   * is comes back), and the rest come down to sit until they are roused.
   */
  comeAway(x: number, y: number): Crossing | null;
}

/**
 * The sky: one canvas, as big as whatever it is put in. The flock
 * (lib/flock.ts) is moved on by however long the last frame took, then
 * drawn (draw.ts). It only runs while some of it is in sight.
 */
export function Birds({
  ref,
  onDepart,
}: {
  ref?: React.Ref<BirdsHandle>;
  /** A bird has left the flock: where it is in the window. */
  onDepart?: (bird: Crossing) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const flockRef = React.useRef<Flock | null>(null);
  const departed = React.useRef(onDepart);
  React.useEffect(() => {
    departed.current = onDepart;
  });
  React.useImperativeHandle(ref, () => ({
    welcome(arrivals) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const box = canvas.getBoundingClientRect();
      flockRef.current?.welcome(
        arrivals.map((a) => ({ ...a, x: a.x - box.left, y: a.y - box.top })),
      );
    },
    sendOff: (len) => flockRef.current?.sendOff(len) ?? false,
    rouse: () => flockRef.current?.rouse(),
    comeAway(x, y) {
      const canvas = canvasRef.current;
      const flock = flockRef.current;
      if (!canvas || !flock) return null;
      const box = canvas.getBoundingClientRect();
      const from = flock.comeAway(
        (x - box.left - box.width / 2) / flock.unit,
        (box.height / 2 - (y - box.top)) / flock.unit,
      );
      settle.current();
      return from && { ...from, x: from.x + box.left, y: from.y + box.top };
    },
  }));
  /** Has the flock keep going out of sight, while it is settling. */
  const settle = React.useRef(() => {});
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
    flockRef.current = flock;
    const look = tones(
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
      paint(ctx, flock, width, height, look);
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
      if (!seen) {
        // Out of sight, and only going so that everyone gets sat down.
        if (flock.settling) frame = requestAnimationFrame(tick);
        else frame = 0;
        return;
      }
      paint(ctx, flock, width, height, look);
      if (flock.departed.length) {
        const box = canvas.getBoundingClientRect();
        for (const bird of flock.departed.splice(0))
          departed.current?.({
            ...bird,
            x: bird.x + box.left,
            y: bird.y + box.top,
          });
      }
      frame = requestAnimationFrame(tick);
    };
    // It flies when it is wanted and can be seen.
    let wanted = true;
    let seen = false;
    const go = () => {
      const on = wanted && (seen || flock.settling);
      if (on === (frame !== 0)) return;
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (on) frame = requestAnimationFrame(tick);
    };
    settle.current = go;
    run.current = (on) => {
      wanted = on;
      setPlaying(on);
      go();
    };
    const sight = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      go();
    });
    sight.observe(canvas);

    const less = window.matchMedia(LESS_MOTION);
    const prefer = () => {
      setSwitchable(less.matches);
      run.current(!less.matches);
    };
    prefer();
    less.addEventListener("change", prefer);

    /** Where a finger or a mouse is, as the flock measures the screen. */
    const place = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return [
        (event.clientX - box.left - width / 2) / flock.unit,
        (height / 2 - (event.clientY - box.top)) / flock.unit,
      ] as const;
    };
    // A finger or a mouse leads the flock about: a finger for as long as
    // it is down, a mouse for as long as it keeps moving. Going over a wire
    // or the building, it puts up whoever is sitting there.
    const lead = (event: PointerEvent) => {
      const [x, y] = place(event);
      flock.beckon(x, y, event.pointerType !== "mouse");
      flock.shoo(x, y);
    };
    const drop = (event: PointerEvent) => {
      if (event.type === "pointerleave" || event.pointerType !== "mouse")
        flock.letBe();
    };
    // A click or a tap is a fright: whoever is sitting near it takes off.
    const fright = (event: PointerEvent) => {
      const [x, y] = place(event);
      flock.startle(x, y);
      flock.beckon(x, y, event.pointerType !== "mouse");
    };
    canvas.addEventListener("pointerdown", fright);
    canvas.addEventListener("pointermove", lead);
    canvas.addEventListener("pointerup", drop);
    canvas.addEventListener("pointercancel", drop);
    canvas.addEventListener("pointerleave", drop);

    return () => {
      cancelAnimationFrame(frame);
      flockRef.current = null;
      watcher.disconnect();
      sight.disconnect();
      less.removeEventListener("change", prefer);
      canvas.removeEventListener("pointerdown", fright);
      canvas.removeEventListener("pointermove", lead);
      canvas.removeEventListener("pointerup", drop);
      canvas.removeEventListener("pointercancel", drop);
      canvas.removeEventListener("pointerleave", drop);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="birds-sky"
        role="img"
        aria-label="A flock of birds flying in a loose figure eight. Some of them come down to sit on the wires and on a rooftop for a while, then rejoin the rest."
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
