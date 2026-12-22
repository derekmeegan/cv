import type { Flight, Wish } from "./flight";
import { clamp, ease } from "./math";

/**
 * Steering, with whatever is to hand: the keys, a mouse or a finger. All of
 * them come to the same thing, a place in the way through to be making for;
 * how it gets there is up to the bird (flight.ts).
 */

/** As far out as may be asked for. */
const EDGE = 1.05;
/** How far ahead of itself the keys put it, across and up: so, how fast. */
const LEAD = [16, 9];
/** The least that a key does, however short the tap, in world units. */
const TAP = [3.5, 2.2];
/** Let go, and it straightens up in about this long, in seconds. */
const COAST = 0.2;
/** How far a finger takes it, in world units a pixel. */
const DRAG = [0.3, 0.17];
/** But never further ahead of the bird than this. */
const LEASH = [28, 18];
/** Things to press and to write in, which are not for steering with. */
const OTHER = "button, form";
/** The mouse gets it back from the keys once it has moved this far, in pixels. */
const MEANT = 40;

const KEYS: Record<string, string> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  a: "left",
  d: "right",
  w: "up",
  s: "down",
  " ": "hurry",
  Shift: "hurry",
};

/** Less near the middle, and as much as ever at the edges. */
const gentle = (v: number) => v * (0.55 + 0.45 * Math.min(1, v * v));

interface Finger {
  x: number;
  y: number;
  /** When it came down, and how far it has been since. */
  at: number;
  went: number;
}

export class Steering {
  readonly wish: Wish = { x: 0, y: 0, hurry: false };
  private keys = new Set<string>();
  /** For each way, across and up: how hard a key is being leant on... */
  private push = [0, 0];
  /** ...and which way, and from where. */
  private held: ({ way: number; from: number } | null)[] = [null, null];
  /** Where the mouse was when the keys took over from it. */
  private mouse: { x: number; y: number } | null = null;
  private keyed = false;
  private pressed = false;
  private fingers = new Map<number, Finger>();
  /** What the finger has moved since it was last asked, in pixels. */
  private moved = [0, 0];
  private tapped = { x: 0, y: 0, at: -1e4 };
  private twice = -1;
  private stops: (() => void)[] = [];

  constructor(
    place: HTMLElement,
    /** What else there are keys for. */
    private say: { leave: () => void; hush: () => void },
  ) {
    const on = <E extends Event>(
      to: EventTarget,
      name: string,
      what: (event: E) => void,
      how?: AddEventListenerOptions,
    ) => {
      to.addEventListener(name, what as EventListener, how);
      this.stops.push(() =>
        to.removeEventListener(name, what as EventListener, how),
      );
    };
    on(window, "keydown", this.down);
    on(window, "keyup", this.up);
    on(window, "pointermove", this.point);
    on(place, "pointerdown", this.press);
    on(window, "pointerup", this.lift);
    on(window, "pointercancel", this.lift);
    // Nothing on the page underneath is to move, nor (from the edge of an
    // iPhone) is the page before it to come back.
    const still = (event: Event) => {
      if (!(event.target as Element).closest(OTHER)) event.preventDefault();
    };
    on(place, "touchstart", still, { passive: false });
    on(place, "touchmove", still, { passive: false });
    on(place, "wheel", still, { passive: false });
    on(place, "contextmenu", still);
  }

  stop() {
    for (const stop of this.stops.splice(0)) stop();
  }

  /** Lets go of everything: whoever it was has looked away. */
  rest() {
    this.keys.clear();
    this.fingers.clear();
    this.pressed = false;
    this.twice = -1;
  }

  /** What is being asked for, `dt` seconds on from the last time. */
  ask(dt: number, flight: Flight): Wish {
    const { wish, keys } = this;
    const is = (key: string) => Number(keys.has(key));
    const ways = [is("right") - is("left"), is("up") - is("down")];
    const room = flight.room;
    const here = flight.where();
    const soon = flight.where(COAST);
    const aim = [wish.x, wish.y];

    for (const i of [0, 1]) {
      const way = ways[i];
      const was = this.held[i];
      if (way) {
        // It leans into it, and is only ever a little way from being there.
        if (was?.way !== way) this.held[i] = { way, from: here[i] };
        this.push[i] += (way - this.push[i]) * ease(4, dt);
        aim[i] = here[i] + (this.push[i] * LEAD[i]) / room[i];
      } else if (was) {
        // Let go: it stays where it has got to.
        const least = was.from + (was.way * TAP[i]) / room[i];
        aim[i] =
          was.way > 0 ? Math.max(soon[i], least) : Math.min(soon[i], least);
        this.held[i] = null;
        this.push[i] = 0;
      }
      if (this.moved[i]) {
        // A finger moves it by as much as it moves, from anywhere.
        const leash = LEASH[i] / room[i];
        aim[i] = clamp(
          aim[i] + (this.moved[i] * DRAG[i]) / room[i],
          here[i] - leash,
          here[i] + leash,
        );
        this.moved[i] = 0;
      }
    }
    wish.x = clamp(aim[0], -EDGE, EDGE);
    wish.y = clamp(aim[1], -EDGE, EDGE);
    wish.hurry =
      keys.has("hurry") ||
      this.pressed ||
      this.fingers.size > 1 ||
      this.fingers.has(this.twice);
    return wish;
  }

  /* --- the keys ------------------------------------------------------------ */

  private down = (event: KeyboardEvent) => {
    if (event.key === "Escape") return this.say.leave();
    if (event.target instanceof HTMLInputElement) return;
    if (event.key.toLowerCase() === "m" && !event.repeat && !event.metaKey)
      return this.say.hush();
    const name = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
    if (!name || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLButtonElement && event.key === " ") return;
    event.preventDefault();
    this.keys.add(name);
    if (name === "hurry") return;
    this.keyed = true;
    this.mouse = null;
  };

  private up = (event: KeyboardEvent) => {
    const name = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
    if (name) this.keys.delete(name);
  };

  /* --- the mouse, and fingers ------------------------------------------------ */

  private point = (event: PointerEvent) => {
    const { clientX: x, clientY: y } = event;
    if (event.pointerType === "touch") {
      const finger = this.fingers.get(event.pointerId);
      if (!finger) return;
      // (The first one down steers, and the next if that is lifted.)
      const [first] = this.fingers.keys();
      if (first === event.pointerId) {
        this.moved[0] += x - finger.x;
        this.moved[1] -= y - finger.y;
      }
      finger.went += Math.hypot(x - finger.x, y - finger.y);
      finger.x = x;
      finger.y = y;
      return;
    }
    // A knock of the table is not steering, with a hand on the keys.
    if (this.keyed) {
      this.mouse ??= { x, y };
      if (Math.hypot(x - this.mouse.x, y - this.mouse.y) < MEANT) return;
      if (this.held[0] || this.held[1]) return;
      this.keyed = false;
    }
    const { innerWidth: w, innerHeight: h } = window;
    const across = Math.min(w * 0.42, h * 0.72);
    this.wish.x = clamp(gentle((x - w / 2) / across), -EDGE, EDGE);
    this.wish.y = clamp(gentle((h * 0.52 - y) / (h * 0.42)), -EDGE, EDGE);
  };

  private press = (event: PointerEvent) => {
    if ((event.target as Element).closest(OTHER)) return;
    if (event.pointerType !== "touch") {
      this.pressed = true;
      return;
    }
    const { clientX: x, clientY: y, timeStamp: at } = event;
    // Tapped, and then held: hurry. (Lifting a finger to drag again is not.)
    const { tapped } = this;
    if (at - tapped.at < 300 && Math.hypot(x - tapped.x, y - tapped.y) < 60)
      this.twice = event.pointerId;
    this.fingers.set(event.pointerId, { x, y, at, went: 0 });
  };

  private lift = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      this.pressed = false;
      return;
    }
    const finger = this.fingers.get(event.pointerId);
    this.fingers.delete(event.pointerId);
    if (finger && event.timeStamp - finger.at < 250 && finger.went < 12)
      this.tapped = { x: finger.x, y: finger.y, at: event.timeStamp };
  };
}
