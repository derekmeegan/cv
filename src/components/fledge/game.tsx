"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { SHORE, STAGES } from "@/lib/fledge/course";
import { autopilot, Flight, HOME, type Wish } from "@/lib/fledge/flight";
import { context } from "@/lib/fledge/gl";
import * as math from "@/lib/fledge/math";
import { readPage, trace } from "@/lib/fledge/page";
import { Score as Music } from "@/lib/fledge/sound";
import { FINE, LIGHTER, World } from "@/lib/fledge/world";
import { cn } from "@/lib/utils";

import "./fledge.css";

const { clamp, smooth } = math;

const LESS_MOTION = "(prefers-reduced-motion: reduce)";
const BEST = "fledge:best";
const QUIET = "fledge:quiet";
/** How long it takes to put the page back, in milliseconds. */
const GOING = 420;
/** And how long there is to read how it went before it goes home, in seconds. */
const STAYS = 9;
/** From here on the world is dark enough to want white words over it. */
const VIVID = 4;
const CHOOSING = ".fledge-again :is(:hover, :focus-visible)";

/* --- getting ready --------------------------------------------------------- */

interface Set {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  world: World;
  /** It has all been drawn once. */
  warm: boolean;
}
let set: Set | null = null;

/**
 * Builds the world, out of sight. It takes a moment (a second or so, most of
 * it the graphics card's), so it is done before it is asked for if it can be.
 */
export function prepare(): Set | null {
  if (set && !set.gl.isContextLost()) return set;
  set = null;
  const canvas = document.createElement("canvas");
  const gl = context(canvas);
  if (!gl) return null;
  const phone = window.matchMedia("(pointer: coarse)").matches;
  set = {
    canvas,
    gl,
    world: new World(gl, phone ? LIGHTER : FINE),
    warm: false,
  };
  return set;
}

/* -------------------------------------------------------------------------- */

interface Score {
  birds: number;
  caught: number;
  total: number;
  hits: number;
  best: number;
}

/**
 * The game, over the page it starts from. `perch` is where on the page the
 * bird is sitting, and `size` how long it is there, in pixels.
 *
 * Whoever gets to the end is taken home: the bird goes up and away, the world
 * comes undone, and there is the site again, from the top.
 */
export function Game({
  perch,
  size,
  sound,
  onReady,
  onAgain,
  onLeave,
}: {
  perch: { x: number; y: number };
  size: number;
  /** Something to play the music on. (Only a click may ask for one.) */
  sound: AudioContext | null;
  /** The first frame is up: the drawn bird can go. */
  onReady: () => void;
  onAgain: () => void;
  /** `home`: it was flown to the end, and the page is back at its top. */
  onLeave: (home: boolean) => void;
}) {
  const holder = React.useRef<HTMLDivElement>(null);
  const [stage, setStage] = React.useState(0);
  const [caught, setCaught] = React.useState(0);
  const [birds, setBirds] = React.useState(0);
  const [score, setScore] = React.useState<Score | null>(null);
  const [hint, setHint] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  /** Up and away, but not there yet. */
  const [going, setGoing] = React.useState(false);
  const finished = score !== null;
  const [quiet, setQuiet] = React.useState(() => {
    try {
      return localStorage.getItem(QUIET) === "1";
    } catch {
      return false;
    }
  });

  /* Everything goes out through one knob. */
  const volume = React.useMemo(() => {
    if (!sound) return null;
    const g = sound.createGain();
    g.connect(sound.destination);
    return g;
  }, [sound]);
  React.useEffect(() => {
    if (!sound || !volume) return;
    volume.gain.setTargetAtTime(
      quiet || leaving ? 0 : 1,
      sound.currentTime,
      0.09,
    );
  }, [sound, volume, quiet, leaving]);
  const hush = React.useCallback(() => {
    setQuiet((was) => {
      try {
        localStorage.setItem(QUIET, was ? "0" : "1");
      } catch {
        // Nowhere to keep it.
      }
      return !was;
    });
  }, []);

  const leave = React.useCallback(() => setLeaving(true), []);
  const music = React.useRef<Music | null>(null);
  /** The long way back, by way of the sky. */
  const goHome = React.useRef<(() => void) | null>(null);
  const tell = React.useRef({ onReady, onLeave, leave, hush });
  React.useEffect(() => {
    tell.current = { onReady, onLeave, leave, hush };
  });
  React.useEffect(() => {
    if (!leaving) return;
    if (sound) music.current?.back(sound.currentTime, GOING / 1000);
    if (finished) window.scrollTo({ top: 0, behavior: "instant" });
    const timer = window.setTimeout(
      () => tell.current.onLeave(finished),
      GOING,
    );
    return () => window.clearTimeout(timer);
  }, [leaving, sound, finished]);

  React.useEffect(() => {
    const place = holder.current;
    const main = document.querySelector<HTMLElement>("main section");
    const ready = prepare();
    if (!place || !main || !ready) {
      setFailed(true);
      return;
    }
    const { canvas, gl, world } = ready;
    let strokes = 0;
    let told = 0;
    canvas.className = "fledge-canvas";
    place.prepend(canvas);

    let over = false;
    let away = false;
    let frame = 0;
    let last = 0;
    let flight: Flight | null = null;
    let held = false;
    let detail = 1;
    let slow = 0;
    let settled = 0;
    let shown = 0;
    const wish: Wish = { x: 0, y: 0, hurry: false };
    const keys = new Set<string>();

    setStage(0);
    setCaught(0);
    setBirds(0);
    setScore(null);
    setHint(true);
    setGoing(false);

    const fit = () => {
      const sharp = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * sharp);
      canvas.height = Math.round(window.innerHeight * sharp);
      world.resize(canvas.width, canvas.height, detail);
    };

    const news = () => {
      if (!flight) return;
      const now = sound?.currentTime ?? 0;
      for (const h of flight.happened.splice(0)) {
        if (h.what === "caught") {
          setCaught(h.count);
          music.current?.caught(now);
        } else if (h.what === "joined") {
          setBirds(flight.birds);
          music.current?.joined(now);
        } else if (h.what === "hit") {
          setBirds(flight.birds);
          music.current?.hit(now);
        } else if (h.what === "gate") {
          music.current?.gate(now, h.wave);
          setStage(h.wave + 1);
          setHint(false);
        } else if (h.what === "home") tell.current.leave();
        else if (h.what === "end") {
          let best = 0;
          try {
            best = Number(localStorage.getItem(BEST)) || 0;
            if (flight.caught > best)
              localStorage.setItem(BEST, String(flight.caught));
          } catch {
            // Nowhere to keep it.
          }
          setScore({
            birds: flight.birds,
            caught: flight.caught,
            total: flight.total,
            hits: flight.hits,
            best,
          });
        }
      }
    };

    goHome.current = () => {
      if (!flight || away) return;
      if (flight.calm) return tell.current.leave();
      away = true;
      setGoing(true);
      flight.leave();
      const now = sound?.currentTime ?? 0;
      music.current?.joined(now);
      music.current?.home(now);
    };

    const step = (dt: number, asked: Wish) => {
      if (!flight) return;
      flight.step(dt, asked);
      // (Not while someone is about to press something.)
      if (flight.after > STAYS && !place.querySelector(CHOOSING))
        goHome.current?.();
      news();
      hear();
      world.draw(flight, canvas);
    };

    const hear = () => {
      const playing = music.current;
      if (!flight || !playing || !sound) return;
      const now = sound.currentTime;
      playing.run(now + 0.3);
      const stroke = Math.floor(flight.beat / (Math.PI * 2) + 0.2);
      if (stroke !== strokes && flight.flap > 0.4)
        playing.wing(now, flight.power);
      strokes = stroke;
      if (now - told > 0.1) {
        told = now;
        playing.weather(now, around(flight));
      }
    };

    const tick = (now: number) => {
      if (over) return;
      frame = requestAnimationFrame(tick);
      if (held || !flight) return;
      const took = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      const dt = Math.min(1 / 24, took);
      // The arrow keys push the aim about; it drifts back when let go.
      const across = Number(keys.has("right")) - Number(keys.has("left"));
      const up = Number(keys.has("up")) - Number(keys.has("down"));
      if (across || up || keyed) {
        const k = 1 - Math.exp(-dt * 4.2);
        wish.x += (across * 1.05 - wish.x) * k;
        wish.y += (up * 1.05 - wish.y) * k;
      }
      wish.hurry = keys.has("hurry") || pressed;
      step(dt, wish);

      // Draw less, if it cannot keep up.
      if (took < 0.25) slow += (took - slow) * 0.06;
      if (++settled > 50) {
        if (slow > 1 / 47 && detail > 0.42) {
          detail *= 0.84;
          fit();
          settled = 0;
        } else if (slow < 1 / 58 && detail < 0.99 && settled > 420) {
          detail = Math.min(1, detail * 1.12);
          fit();
          settled = 0;
        }
      }
      if (++shown === 2) {
        place.dataset.shown = "";
        tell.current.onReady();
      }
    };

    (async () => {
      while (!world.ready()) {
        await new Promise((r) => setTimeout(r, 30));
        if (over) return;
      }
      const most = Math.min(
        8192,
        gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      );
      const page = await readPage(main, perch, most);
      if (over) return;
      const [cx, cz] = page.place(
        window.scrollX + document.documentElement.clientWidth / 2,
        window.scrollY + window.innerHeight / 2,
      );
      stand(page);
      const letters = trace(page);
      world.lay(page, letters);
      const begin = () =>
        new Flight(
          page,
          { x: cx, z: cz, tall: window.innerHeight * page.scale },
          window.innerWidth / window.innerHeight,
          world.things,
          size * page.scale,
        );
      if (!ready.warm) {
        const rehearsal = begin();
        rehearsal.at = [0, 30, -4600];
        world.warm(rehearsal);
        ready.warm = true;
      }
      fit();
      flight = begin();
      flight.calm = window.matchMedia(LESS_MOTION).matches;
      if (sound && volume) {
        void sound.resume();
        music.current = new Music(sound, volume, sound.currentTime + 0.12);
        music.current.off(sound.currentTime + 0.12);
      }
      if (process.env.NODE_ENV !== "production") {
        // (The film has its own clock: not a moment goes by without it.)
        held = "__film" in window;
        Object.assign(window, {
          __fledge: {
            flight,
            world,
            gl,
            Music,
            HOME,
            autopilot,
            around,
            math,
            hold: () => (held = true),
            fly: (dt: number, asked?: Wish) => {
              flight!.step(dt, asked ?? autopilot(flight!));
              news();
            },
            draw: (fade = 0) => world.draw(flight!, canvas, fade),
            show: () => {
              place.dataset.shown = "";
              tell.current.onReady();
            },
          },
        });
      }
      frame = requestAnimationFrame(tick);
    })().catch((error) => {
      console.error(error);
      setFailed(true);
    });

    /* --- steering ------------------------------------------------------------ */

    let keyed = false;
    let pressed = false;
    let finger: {
      id: number;
      x: number;
      y: number;
      fx: number;
      fy: number;
    } | null = null;
    const NAMES: Record<string, string> = {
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
    const down = (event: KeyboardEvent) => {
      if (event.key === "Escape") return tell.current.leave();
      if (event.key.toLowerCase() === "m" && !event.repeat && !event.metaKey)
        return tell.current.hush();
      const name = NAMES[event.key] ?? NAMES[event.key.toLowerCase()];
      if (!name || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLButtonElement && event.key === " ")
        return;
      event.preventDefault();
      keys.add(name);
      if (name !== "hurry") keyed = true;
    };
    const release = (event: KeyboardEvent) => {
      const name = NAMES[event.key] ?? NAMES[event.key.toLowerCase()];
      if (name) keys.delete(name);
    };
    const point = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        if (!finger || finger.id !== event.pointerId) return;
        // A finger moves the bird by as much as it moves, from anywhere.
        const reach = Math.min(window.innerWidth, window.innerHeight) * 0.3;
        wish.x = clamp(
          finger.fx + (event.clientX - finger.x) / reach,
          -1.1,
          1.1,
        );
        wish.y = clamp(
          finger.fy - (event.clientY - finger.y) / reach,
          -1.1,
          1.1,
        );
        return;
      }
      keyed = false;
      const reach = Math.min(
        window.innerWidth * 0.36,
        window.innerHeight * 0.6,
      );
      wish.x = clamp(
        (event.clientX - window.innerWidth / 2) / reach,
        -1.1,
        1.1,
      );
      wish.y = clamp(
        (window.innerHeight * 0.52 - event.clientY) /
          (window.innerHeight * 0.36),
        -1.1,
        1.1,
      );
    };
    let taps = 0;
    const press = (event: PointerEvent) => {
      if ((event.target as Element).closest("button")) return;
      if (event.pointerType === "touch") {
        if (finger) {
          // A second finger, or a second tap held, hurries it.
          pressed = true;
          return;
        }
        finger = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          fx: wish.x,
          fy: wish.y,
        };
        if (event.timeStamp - taps < 320) pressed = true;
        taps = event.timeStamp;
        keyed = false;
      } else pressed = true;
    };
    const lift = (event: PointerEvent) => {
      pressed = false;
      if (finger?.id === event.pointerId) finger = null;
    };
    const hide = () => {
      last = 0;
      keys.clear();
      pressed = false;
      if (document.hidden) void sound?.suspend();
      else void sound?.resume();
    };
    // The graphics card has been taken away: so is this.
    const lost = () => tell.current.onLeave(false);
    canvas.addEventListener("webglcontextlost", lost);
    const still = (event: Event) => event.preventDefault();

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", release);
    window.addEventListener("pointermove", point);
    place.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    window.addEventListener("resize", fit);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    place.addEventListener("touchmove", still, { passive: false });
    place.addEventListener("wheel", still, { passive: false });
    place.addEventListener("contextmenu", still);

    return () => {
      over = true;
      cancelAnimationFrame(frame);
      music.current?.stop();
      music.current = null;
      goHome.current = null;
      canvas.removeEventListener("webglcontextlost", lost);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", release);
      window.removeEventListener("pointermove", point);
      place.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
      window.removeEventListener("resize", fit);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
      place.removeEventListener("touchmove", still);
      place.removeEventListener("wheel", still);
      place.removeEventListener("contextmenu", still);
      canvas.remove();
    };
  }, [perch, size, sound, volume]);

  return createPortal(
    <div
      ref={holder}
      className={cn("fledge", stage >= VIVID && "fledge-vivid")}
      data-going={going || undefined}
      data-leaving={leaving || undefined}
      role="application"
      aria-label="A bird, flying up out of the page"
    >
      <div className="fledge-top">
        <ol className="fledge-stages">
          {STAGES.map((s, i) => (
            <li key={s.name} data-on={i <= stage || undefined}>
              {s.name}
            </li>
          ))}
        </ol>
        <p className="fledge-count">
          <span>{caught}</span>
          <span>
            {birds} {birds === 1 ? "bird" : "birds"}
          </span>
        </p>
      </div>
      {stage > 0 && !score ? (
        <p key={stage} className="fledge-name" aria-live="polite">
          {STAGES[stage].name}
        </p>
      ) : null}
      {hint && !failed ? (
        <p className="fledge-hint">
          <span className="fledge-mouse">
            Steer with the mouse or the arrow keys. Hold space to go faster.
          </span>
          <span className="fledge-finger">
            Drag anywhere to steer. Double tap and hold to go faster.
          </span>
        </p>
      ) : null}
      {failed ? (
        <p className="fledge-hint">This needs WebGL2, which is not on here.</p>
      ) : null}
      {score ? (
        <div className="fledge-end">
          <h2>
            {score.birds} {score.birds === 1 ? "bird" : "birds"} came with you
          </h2>
          <p>
            {score.caught} of {score.total} lights
            {score.hits
              ? `, ${score.hits} ${score.hits === 1 ? "bump" : "bumps"}`
              : ""}
            {score.best
              ? score.caught > score.best
                ? `. Your best yet: it was ${score.best}.`
                : `. Your best is ${score.best}.`
              : "."}
          </p>
          <p className="fledge-again">
            <button type="button" onClick={onAgain}>
              Fly again
            </button>
            <button type="button" onClick={() => goHome.current?.()}>
              Back to the site
            </button>
          </p>
        </div>
      ) : (
        <button type="button" className="fledge-leave" onClick={leave}>
          Back to the page
        </button>
      )}
      {sound ? (
        <button
          type="button"
          className="fledge-sound"
          aria-pressed={!quiet}
          onClick={hush}
        >
          {quiet ? "Sound off" : "Sound on"}
        </button>
      ) : null}
    </div>,
    document.body,
  );
}

/** How it is where the bird is: for the wind, the water and the town. */
export function around(flight: Flight) {
  const [, high, z] = flight.at;
  return {
    rush: clamp((flight.speed - 40) / 60) * 0.7 + flight.burstNow * 0.5,
    high: Math.max(0, high),
    water: smooth(-SHORE - 160, -SHORE + 40, -z),
    town: smooth(1900, 2250, -z) * (1 - smooth(-SHORE - 60, -SHORE + 240, -z)),
  };
}

/** Decides how high each word will stand. */
function stand(page: Awaited<ReturnType<typeof readPage>>) {
  for (const word of page.words) {
    const [, z] = page.place(word.x + word.w / 2, word.y + word.h / 2);
    const along = clamp(-z / 2100);
    let tall = 3 + 9 * along + 5 * word.seed;
    // Now and then one goes up and up, further on more than here.
    if ((word.seed * 97) % 1 > 0.9 - 0.08 * along)
      tall = 16 + 34 * along + 16 * ((word.seed * 53) % 1);
    if (word.size >= 19) tall = 15 + 15 * along;
    // The first few lines stay low, so that they can still be read.
    tall *= clamp((-z - 60) / 700) * 0.65 + 0.35;
    word.tall = tall;
  }
}
