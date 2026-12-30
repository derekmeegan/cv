"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";

import { SHOTS } from "@/data/film";
import { Pace } from "@/lib/fledge/pace";
import { Air, look, MOST } from "@/lib/year/air";
import { Everyone } from "@/lib/year/everyone";
import { Film, picturesFor, shapeOf, type Shown } from "@/lib/year/film";
import { Words } from "@/lib/year/words";

import "@/lib/year/film.css";

/**
 * The film of the year, flown live: the same birds as on the page, told what to
 * do by the same clock as the music. (The video is photographed from this, one
 * frame at a time: see scripts/year/film.mjs.)
 */

const MUSIC = "/sound/2026.m4a";
const LONG = SHOTS.reduce((sum, shot) => sum + shot.long, 0);
/** More than this many pixels to one of the page's is wasted on birds. */
const FINE = 2;

declare global {
  interface Window {
    __reel?: {
      long: number;
      shoot: (at: number, open?: number, copies?: number) => void;
    };
  }
}

interface Reel {
  canvas: HTMLCanvasElement;
  air: Air;
  film: Film;
  pictures: Record<string, Shown>;
  words: Words;
}

async function load(
  canvas: HTMLCanvasElement,
  box: HTMLElement,
): Promise<Reel | null> {
  const gl = look(canvas);
  if (!gl) return null;
  const air = new Air(gl);
  const shape = shapeOf(canvas.clientWidth, canvas.clientHeight);
  const pictures = await picturesFor(SHOTS, air, shape);
  const film = new Film(air, new Everyone(gl), SHOTS, pictures);
  return { canvas, air, film, pictures, words: new Words(box) };
}

/** Moves the flock on to a moment, and says what there is to see just then. */
function until({ film }: Reel, at: number) {
  while (film.time + film.beat <= at + 1e-6) film.step();
  return film.look(Math.max(0, at - film.time));
}

function draw(reel: Reel, at: number) {
  reel.air.draw(reel.film.all, until(reel, at));
  reel.words.show(reel.film.says(at));
}

/** From the top. (It can only ever fly forward.) */
function rewind(reel: Reel) {
  const { gl } = reel.air;
  reel.film.all.delete();
  reel.film = new Film(reel.air, new Everyone(gl), SHOTS, reel.pictures);
}

function fit({ canvas, air }: Reel, detail: number) {
  const { clientWidth: wide, clientHeight: tall } = canvas;
  const most = Math.sqrt(MOST / Math.max(1, wide * tall));
  const sharp = Math.min(window.devicePixelRatio, FINE, most) * detail;
  canvas.width = Math.round(wide * sharp);
  canvas.height = Math.round(tall * sharp);
  air.resize(canvas.width, canvas.height);
}

/** For the camera: any moment of it, with the shutter open for so long. */
const camera = (reel: Reel): Window["__reel"] => ({
  long: reel.film.long,
  shoot(when, open = 0, copies = 1) {
    const { air, film, words } = reel;
    film.all.exact = true;
    if (copies < 2) return draw(reel, when);
    // (That is so many looks, added up. With us on the move, more of them, or they
    // show; and for a moment after, while whoever is near us is still going by.)
    const rush = Math.max(film.rush(when), film.rush(when - 0.35));
    const many = copies + Math.min(14, Math.round(rush * 7));
    for (let i = 0; i < many; i++)
      air.expose(film.all, until(reel, when + (open * i) / many), 1 / many);
    air.close(film.look(0).glare);
    words.show(film.says(when));
  },
});

/** How long the buttons stay once nobody is reaching for them, in ms. */
const NEAR = 2400;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

type State = "loading" | "ready" | "playing" | "paused" | "over" | "cannot";

export function FilmPlayer() {
  const screen = React.useRef<HTMLDivElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const line = React.useRef<HTMLSpanElement>(null);
  const reel = React.useRef<Reel | null>(null);
  const music = React.useRef<HTMLAudioElement | null>(null);
  const at = React.useRef(0);
  const [state, setState] = React.useState<State>("loading");
  const [quiet, setQuiet] = React.useState(false);
  // How much this machine can manage, found out as it goes.
  const [pace] = React.useState(() => new Pace());

  // It has a canvas of its own, which goes when we do, with everything on it.
  React.useEffect(() => {
    const canvas = document.createElement("canvas");
    screen.current!.append(canvas);
    const heard = (music.current = new Audio(MUSIC));
    heard.preload = "auto";
    let turn = 0;
    const resized = () => {
      if (!reel.current) return;
      fit(reel.current, pace.detail);
      draw(reel.current, at.current);
    };
    const begin = async () => {
      const mine = ++turn;
      const made = await load(canvas, box.current!).catch(() => null);
      if (mine !== turn) return;
      if (!made) return setState("cannot");
      reel.current = made;
      window.__reel = camera(made);
      resized();
      setState("ready");
    };
    const drop = () => {
      turn++;
      reel.current = null;
      delete window.__reel;
    };
    // (A phone may want its memory for something else; and give it back. Then
    // it is from the top: they can only ever fly forward.)
    const lost = (e: Event) => {
      e.preventDefault();
      drop();
      at.current = heard.currentTime = 0;
      setState("loading");
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", begin);
    window.addEventListener("resize", resized);
    void begin();
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", begin);
      window.removeEventListener("resize", resized);
      drop();
      heard.pause();
      look(canvas)?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, [pace]);

  // While it plays there is nothing round it, until a mouse moves, or a key.
  const page = React.useRef<HTMLElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const still = React.useRef(0);
  const stir = () => {
    page.current!.dataset.near = "";
    clearTimeout(still.current);
    still.current = window.setTimeout(
      () => delete page.current?.dataset.near,
      NEAR,
    );
  };

  // While it plays: the music keeps time, if there is any, and the birds keep up.
  React.useEffect(() => {
    if (state !== "playing") return;
    let last = 0;
    let id = 0;
    const frame = (now: number) => {
      // (For a moment, as it goes, there may be a frame still to come, and nothing for it.)
      const [made, along] = [reel.current, line.current];
      if (!made || !along) return;
      const dt = last ? Math.min((now - last) / 1000, 0.25) : 0;
      last = now;
      at.current += dt;
      const heard = music.current;
      if (heard && !heard.paused && heard.currentTime > 0) {
        const late = heard.currentTime - at.current;
        // (Its clock is a coarse one, so it is only leaned on, unless they have come apart.)
        at.current += Math.abs(late) > 0.2 ? Math.max(late, -dt) : late * 0.06;
      }
      if (dt && pace.took(dt)) fit(made, pace.detail);
      draw(made, Math.min(at.current, LONG));
      along.style.transform = `scaleX(${Math.min(1, at.current / LONG)})`;
      if (at.current >= LONG) return setState("over");
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    void music.current?.play().catch(() => {});
    const away = () => document.hidden && setState("paused");
    document.addEventListener("visibilitychange", away);
    const heard = music.current;
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", away);
      heard?.pause();
    };
  }, [state, pace]);

  const play = () => {
    if (state === "over") {
      rewind(reel.current!);
      at.current = 0;
      if (music.current) music.current.currentTime = 0;
    }
    setState(state === "playing" ? "paused" : "playing");
  };
  const hush = () => {
    if (music.current) music.current.muted = !quiet;
    setQuiet(!quiet);
  };

  const on = state === "playing";
  return (
    <main
      ref={page}
      className="film film-page"
      data-state={state}
      onPointerMove={(e) => e.pointerType === "mouse" && stir()}
      onKeyDown={stir}
    >
      <h1 className="sr-only">2026, the film</h1>
      <div
        ref={screen}
        aria-hidden
        onClick={() => {
          if (state === "loading" || state === "cannot") return;
          play();
          // (So that a key, from here on, is a key on this.)
          button.current?.focus({ preventScroll: true });
        }}
      />
      <div ref={box} className="film-words" aria-hidden />
      <ol className="sr-only">
        {SHOTS.flatMap(({ says = [] }, i) =>
          says.map(([from, , words]) => <li key={`${i} ${from}`}>{words}</li>),
        )}
      </ol>

      <Link href="/2026" className="film-back">
        <ArrowLeft aria-hidden /> <span>All of it</span>
      </Link>
      <noscript>
        <p className="film-sorry">
          It is flown live, and that takes JavaScript. Everything in it is{" "}
          <a href="/2026">on the page</a>.
        </p>
      </noscript>
      {state === "cannot" ? (
        <p className="film-sorry">
          It is flown live, by your graphics card, and this browser won’t let
          it. Everything in it is <Link href="/2026">on the page</Link>.
        </p>
      ) : (
        <div className="film-bar">
          <button
            type="button"
            ref={button}
            onClick={play}
            disabled={state === "loading"}
            className="film-play"
          >
            {on ? (
              <Pause aria-hidden />
            ) : state === "over" ? (
              <RotateCcw aria-hidden />
            ) : (
              <Play aria-hidden />
            )}
            <span>
              {on
                ? "Pause"
                : state === "loading"
                  ? "Loading"
                  : state === "over"
                    ? "Again"
                    : state === "paused"
                      ? "Go on"
                      : `Play, ${clock(LONG)}`}
            </span>
          </button>
          <button
            type="button"
            onClick={hush}
            aria-label={quiet ? "Turn the sound on" : "Turn the sound off"}
          >
            {quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </button>
          {state === "over" && <Link href="/2026#sources">Sources</Link>}
          <span ref={line} className="film-line" aria-hidden />
        </div>
      )}
    </main>
  );
}
