import { ease, mix, smooth, unit, type V3 } from "@/lib/fledge/math";

import { FAR, EYE, type Camera } from "./camera";
import type { Everyone } from "./everyone";

/**
 * Whoever's hand it is: a pointer, a thumb, or else the wind.
 *
 * How much of a fright it is goes by how fast it is really moving. Resting on
 * them does nothing at all, and a slow finger only parts them; a quick one takes
 * a swathe out of whatever they were being, and carries them along a little.
 */
export class Hand {
  private on = false;
  private touch = false;
  private x = 0;
  private y = 0;
  private was = [0, 0];
  private speed = [0, 0];
  /** When it was pressed; and when the wind last got up. */
  private pressed = -1e3;
  private gust = -1e3;

  /** Whether it is doing anything worth staying awake for. */
  busy = false;

  constructor(
    signal: AbortSignal,
    /** What the time is, to the flock. */
    private clock: () => number,
    private onMove: () => void,
  ) {
    const on = { signal, passive: true } as const;
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "touch") return;
        this.touch = false;
        this.to(e.clientX, e.clientY);
      },
      on,
    );
    document.documentElement.addEventListener(
      "pointerleave",
      () => (this.on = false),
      on,
    );
    window.addEventListener(
      "pointerdown",
      (e) => {
        if (e.pointerType !== "touch" && e.button === 0)
          this.press(e.clientX, e.clientY, e.target);
      },
      on,
    );
    // Touches are followed as touches: a finger that is scrolling the page has
    // no pointer any more, but it goes on ruffling the birds it passes over.
    let began = { x: 0, y: 0, at: 0 };
    window.addEventListener(
      "touchstart",
      ({ touches: [t], timeStamp }) => {
        began = { x: t.clientX, y: t.clientY, at: timeStamp };
        this.touch = true;
        this.to(t.clientX, t.clientY, true);
      },
      on,
    );
    window.addEventListener(
      "touchmove",
      ({ touches: [t] }) => this.to(t.clientX, t.clientY),
      on,
    );
    window.addEventListener(
      "touchend",
      (e) => {
        this.on = false;
        const t = e.changedTouches[0];
        const far = Math.hypot(t.clientX - began.x, t.clientY - began.y);
        if (far < 10 && e.timeStamp - began.at < 350)
          this.press(t.clientX, t.clientY, e.target);
      },
      on,
    );
    window.addEventListener("touchcancel", () => (this.on = false), on);
  }

  private to(x: number, y: number, fresh = !this.on) {
    if (fresh) {
      this.was = [x, y];
      this.speed = [0, 0];
    }
    Object.assign(this, { on: true, x, y });
    this.onMove();
  }

  private press(x: number, y: number, on: EventTarget | null) {
    // (Not for what is pressed on the page itself.)
    if ((on as Element | null)?.closest?.("a, button, summary, input, dialog"))
      return;
    this.to(x, y, true);
    if (this.touch) this.on = false;
    this.pressed = this.clock();
  }

  /** The wind gets up, and goes once through whatever is there. */
  blow() {
    this.gust = this.clock();
  }

  /**
   * How fast it is going, evened out: they report in fits and starts. (Whether
   * that is fast enough for anyone to have noticed what it does.)
   */
  follow(dt: number) {
    const { was, speed } = this;
    const [x, y] = [this.x - was[0], this.y - was[1]];
    const k = ease(26, dt);
    this.speed = [mix(speed[0], x / dt, k), mix(speed[1], y / dt, k)];
    this.busy = this.on && Math.hypot(x, y) > 0.5;
    return this.busy && Math.hypot(...this.speed) > 200;
  }

  /** Once everyone has been moved on. */
  settle() {
    this.was = [this.x, this.y];
  }

  /** What it is doing to them, part of the way through a frame. */
  reach(
    { hand }: Everyone,
    camera: Camera,
    part: number,
    over: { left: number; right: number; top: number; bottom: number },
  ) {
    const now = this.clock();
    const { unit: step } = camera;
    const ray = (x: number, y: number): V3 =>
      unit([(x - camera.x) / step, (camera.y - y) / step, -FAR]);
    hand.eye = EYE;
    // Pressed: all of them at once, outward.
    if (now - this.pressed < 0.13) {
      hand.ray = ray(this.x, this.y);
      hand.reach = 0.26;
      hand.fright = 1;
      hand.wind = [0, 0, 0];
      return;
    }
    if (this.on) {
      const [u, v] = [this.speed[0] / step, -this.speed[1] / step];
      const fast = Math.hypot(u, v);
      const { touch } = this;
      const fright = smooth(0.12, 1.7, fast) * (touch ? 1.3 : 1);
      if (fright > 0.01) {
        const k = Math.min(0.8, 3 / fast);
        hand.ray = ray(
          mix(this.was[0], this.x, part),
          mix(this.was[1], this.y, part),
        );
        // (A finger is in the way of what it does: so it does more.)
        const [least, most] = touch ? [0.14, 0.34] : [0.075, 0.23];
        hand.reach = mix(least, most, smooth(0.2, 6, fast));
        hand.fright = fright;
        hand.wind = [u * k, v * k, 0];
        return;
      }
    }
    const k = (now - this.gust) / 1.05;
    if (k < 1) {
      const { left, right, top, bottom } = over;
      hand.ray = ray(
        mix(left - 40, right + 40, k),
        mix(bottom, top, 0.32 + 0.4 * k + 0.1 * Math.sin(k * 6.5)),
      );
      hand.reach = 0.17 * Math.sin(Math.PI * Math.max(0, k)) ** 0.5;
      hand.fright = 0.95;
      hand.wind = [1.5, 0.75, 0];
      return;
    }
    hand.reach = 0;
  }
}
