#!/usr/bin/env node
// Films Fledge, the game at the foot of the About page: one bird, all the way
// from the page to the sunset, in a single shot of under a minute; and then the
// address of the site. (Where it flies, and from where it is watched, is in
// take.mjs.)
//
//   pnpm dev
//   pnpm fledge:film                    (needs ffmpeg on the PATH, and
//                                        playwright somewhere node can find it)
//
//   --url http://localhost:3000         where the site is running (it has to be
//                                       the dev server: the camera gets in by
//                                       window.__fledge, in game.tsx)
//   --out fledge.mp4
//   --draft                             small, and ten frames a second
//   --half                              every other frame, for half as many a second
//                                       in half the time; again without it, and it
//                                       fills in the rest
//   --part 1/2                          only the first half of the frames, to do
//                                       the rest at the same time in another
//                                       terminal; then --join to put it together
//
// Nothing is filmed as it happens. The clock is stopped, and moved on by one
// frame each time the last one has been photographed, so it comes out smooth
// however slow the machine is.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

import { BEAT, choreograph, LAST, TAKE } from "./take.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

const { values: args } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    out: { type: "string", default: "fledge.mp4" },
    frames: { type: "string" },
    draft: { type: "boolean", default: false },
    half: { type: "boolean", default: false },
    part: { type: "string", default: "1/1" },
    join: { type: "boolean", default: false },
  },
});
const OUT = path.resolve(args.out);
const FRAMES = path.resolve(
  args.frames ?? OUT.replace(/\.mp4$/, "") + "-frames",
);
const [PART, PARTS] = args.part.split("/").map(Number);

/* The window it is filmed in, and how many pixels there are to one of its. */
const WIDTH = 1280;
const HEIGHT = 720;
const SHARP = args.draft ? 0.5 : 1.5;
const FPS = args.draft ? 10 : 60;
/** The flight is worked out this often, whatever is filmed of it. */
const STEPS = 60;

/* --- the running order -------------------------------------------------------- */

/** On the page, before the bird is clicked. */
const OPENING = 1.7;
/** How long it is followed for, from there. */
const FLIGHT = LAST * BEAT;
/**
 * Some of the picture comes from the frames before it. So that nobody sees
 * where one part was joined to the next, each starts this much early.
 */
const EARLY = 0.5;

// Then it goes home, the way the game does: up out of the picture, and the
// world comes undone behind it until there is only paper. The address is typed
// on that. All in seconds, from when there is nothing else there.
const ADDRESS = "derekmeegan.com/fledge";
const LETTER = 0.055;
const READ = 1.6;
const TYPES = ADDRESS.length * LETTER;

/* --- the set ------------------------------------------------------------------- */

/** Takes over the page's clock: runs in it before anything else does. */
function director() {
  const real = {
    ask: window.requestAnimationFrame.bind(window),
    drop: window.cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  let mine = false;
  let time = 0;
  let id = 1e6;
  const waiting = new Map();
  const timers = new Map();
  const { setTimeout: later, clearTimeout: never } = window;
  window.setTimeout = (f, ms = 0, ...rest) => {
    if (!mine) return later.call(window, f, ms, ...rest);
    timers.set(++id, { at: time + ms, go: () => f(...rest) });
    return id;
  };
  window.clearTimeout = (i) => timers.delete(i) || never.call(window, i);
  window.requestAnimationFrame = (f) => {
    if (!mine) return real.ask(f);
    waiting.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = (i) => waiting.delete(i) || real.drop(i);
  performance.now = () => (mine ? time : real.now());
  const ages = new WeakMap();
  window.__film = {
    take() {
      time = real.now();
      mine = true;
    },
    give() {
      mine = false;
      for (const f of waiting.values()) real.ask(f);
      for (const t of timers.values()) later.call(window, t.go, 0);
      waiting.clear();
      timers.clear();
    },
    /** Moves everything on: what is drawn, and what the stylesheet moves. */
    step(ms) {
      time += ms;
      for (const [i, t] of timers)
        if (t.at <= time) {
          timers.delete(i);
          t.go();
        }
      const now = [...waiting.values()];
      waiting.clear();
      for (const f of now) f(time);
      for (const a of document.getAnimations()) {
        if (!ages.has(a)) {
          a.pause();
          ages.set(a, 0);
        }
        const age = ages.get(a) + ms;
        ages.set(a, age);
        const end = Number(a.effect.getComputedTiming().endTime);
        if (age >= end) a.finish();
        else a.currentTime = age;
      }
    },
  };
}

async function open() {
  const browser = await chromium.launch({
    args: [
      "--ignore-gpu-blocklist",
      "--enable-unsafe-swiftshader",
      "--force-color-profile=srgb",
    ],
  });
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: SHARP,
  });
  page.on("pageerror", (e) => console.error("page:", e.message));
  await page.addInitScript(director);
  await page.goto(new URL("/fledge", args.url).href, { waitUntil: "load" });
  await page.addStyleTag({
    content: `
      .birds-scouts, nextjs-portal, .fledge-top, .fledge-hint, .fledge-leave,
      .fledge-sound
        { display: none !important }
      html { scrollbar-width: none }
      #film-hand { position: fixed; left: 0; top: 0; z-index: 50; width: 22px }
      #film-title { position: fixed; inset: 0; z-index: 90; display: grid;
        place-content: center; visibility: hidden; font-size: 2.75rem;
        background: hsl(var(--background));
        line-height: 1.1; font-weight: 600; letter-spacing: -.02em }
      #film-title span { position: absolute; font-weight: 300 }
      #film-title i { visibility: hidden; font-style: normal }`,
  });
  await page.evaluate(() => document.fonts.ready);
  return { browser, page };
}

/** The bird is clicked, and the game is up and holding still. */
async function launch(page) {
  await page.evaluate(() => {
    // The line that types itself is never the same twice, and would stand up
    // differently each time. (It is off the top of the picture by now.)
    for (const line of document.querySelectorAll(
      "[aria-hidden]:has(> .animate-pulse)",
    ))
      line.style.visibility = "hidden";
    window.__film.give();
    document.querySelector(".fledge-perch").click();
  });
  await page.waitForFunction(() => window.__fledge, null, { timeout: 300000 });
  await page.evaluate(choreograph, TAKE);
}

/* --- when everything happens ------------------------------------------------------ */

/**
 * The whole flight, flown through once with nobody filming, for what there is
 * to hear on the way; and to be sure that there is nothing in the way of it, or
 * of the camera.
 */
async function scout() {
  const { browser, page } = await open();
  await page.evaluate(() => window.scrollTo(0, 1e6));
  await page.waitForTimeout(500);
  await launch(page);
  const flown = await page.evaluate(
    ({ steps, lasts }) => {
      const { flight, fly, around } = window.__fledge;
      const heard = [];
      const bumps = [];
      const push = flight.happened.push.bind(flight.happened);
      flight.happened.push = (...all) => {
        for (const h of all) heard.push({ ...h, at: flight.time });
        return push(...all);
      };
      let strokes = 0;
      let told = -1;
      while (flight.time < lasts) {
        fly(1 / steps);
        const stroke = Math.floor(flight.beat / (Math.PI * 2) + 0.2);
        if (stroke !== strokes && flight.flap > 0.4)
          heard.push({ what: "wing", power: flight.power, at: flight.time });
        strokes = stroke;
        if (flight.time - told > 0.1) {
          told = flight.time;
          heard.push({ what: "air", now: around(flight), at: flight.time });
        }
        if (
          flight.time > 4 &&
          (flight.blocked(...flight.at, 0.6) ||
            flight.blocked(...flight.watch.eye, 0.8))
        )
          bumps.push(flight.time);
      }
      const { caught, total } = flight;
      return { heard, bumps, caught, total, home: window.__fledge.HOME };
    },
    { steps: STEPS, lasts: FLIGHT },
  );
  await browser.close();
  if (flown.bumps.length)
    throw new Error(`Into something at ${flown.bumps[0].toFixed(1)} s`);
  const goes = OPENING + FLIGHT;
  const typed = goes + flown.home;
  const lasts = typed + TYPES + READ;
  console.log(
    `${flown.caught} of ${flown.total} lights; film ${lasts.toFixed(1)} s`,
  );
  return { ...flown, goes, typed, lasts };
}

/* --- the pictures ------------------------------------------------------------------ */

const ease = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

async function shoot(plan) {
  await mkdir(FRAMES, { recursive: true });
  const { browser, page } = await open();
  const all = Math.round(plan.lasts * FPS);
  const from = Math.round((all * (PART - 1)) / PARTS);
  const to = Math.round((all * PART) / PARTS);
  const name = (n) => path.join(FRAMES, `${String(n).padStart(5, "0")}.jpg`);
  let n = 0;
  let shot = 0;
  const began = Date.now();
  const wanted = (k) => !(args.half && k % 2) && !existsSync(name(k));
  // The first that is not there already.
  let first = from;
  while (first < to && !wanted(first)) first++;
  /** One frame: `draw` puts it up, if it is one that is wanted or nearly. */
  const frame = async (draw) => {
    if (n >= first - EARLY * FPS && n < to && (n < first || wanted(n)))
      if (!(args.half && n % 2)) await draw?.();
    if (n >= first && n < to && wanted(n)) {
      await page.screenshot({ path: name(n), type: "jpeg", quality: 97 });
      if (++shot % 50 === 0)
        console.log(
          `${n + 1} of ${from}-${to}, ${((Date.now() - began) / shot / 1000).toFixed(1)} s each`,
        );
    }
    n++;
  };
  const tick = () => page.evaluate((ms) => window.__film.step(ms), 1000 / FPS);

  // Down to the foot of the page, and over to the bird.
  await page.evaluate(() => {
    const hand = document.createElement("div");
    hand.id = "film-hand";
    hand.innerHTML = `<svg viewBox="0 0 22 32"><path d="M2 1.6v23.2l5.6-5.1 3.6 8.6 4.1-1.8-3.6-8.3h7.6z" fill="#111" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    const title = document.createElement("div");
    title.id = "film-title";
    document.body.append(hand, title);
    window.scrollTo(0, 1e6);
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__film.take());
  const foot = await page.evaluate(() => window.scrollY);
  const bird = await page.evaluate(() => {
    const box = document.querySelector(".fledge-perch").getBoundingClientRect();
    return { x: box.left + box.width * 0.7, y: box.top + 34 };
  });
  const place = (t) =>
    page.evaluate(
      ({ y, x, top, press }) => {
        window.scrollTo(0, y);
        document.getElementById("film-hand").style.transform =
          `translate(${x}px, ${top}px) scale(${press})`;
      },
      {
        y: foot - 620 * (1 - ease(t / 1.15)),
        x: bird.x + 260 * (1 - ease((t - 0.5) / 0.95)) - 4,
        top: bird.y - 190 * (1 - ease((t - 0.5) / 0.95)) - 6,
        press: t > OPENING - 0.16 ? 0.88 : 1,
      },
    );
  while (n < Math.round(OPENING * FPS)) {
    await place(n / FPS);
    await tick();
    await frame();
  }
  await launch(page);
  // (Its wings are open by now; and the picture that comes up is the page.)
  await page.evaluate(() => {
    window.__film.take();
    document.getElementById("film-hand").remove();
    window.__fledge.show();
  });

  /** Flies and films, up to here in the film. */
  const fly = async (until) => {
    while (n < Math.round(until * FPS)) {
      await page.evaluate(
        ([times, steps]) => {
          for (let i = 0; i < times; i++) window.__fledge.fly(1 / steps);
        },
        [STEPS / FPS, STEPS],
      );
      await tick();
      await frame(() =>
        page.evaluate((k) => {
          // (Which grain it has, and which part of the clouds is painted, go by
          // which pair of frames it is in: half of them come out as all do.)
          const pair = k >> 1;
          Object.assign(window.__fledge.world, {
            frame: pair,
            strip: pair % 8,
          });
          window.__fledge.draw();
        }, n),
      );
    }
  };
  await fly(plan.goes);

  // Away, and undone; whatever is over the picture goes at once.
  await page.evaluate(() => {
    document.querySelector(".fledge").dataset.going = "";
    window.__fledge.flight.leave();
  });
  // (Not quite to the end of that, where the game would go.)
  await fly(plan.typed - 0.06);

  // And the address.
  await page.evaluate(() => {
    document.querySelector(".fledge").style.display = "none";
    document.getElementById("film-title").style.visibility = "visible";
  });
  while (n < all) {
    const t = n / FPS - plan.typed;
    const letters = Math.max(0, Math.floor(t / LETTER));
    await page.evaluate(
      ({ text, rest, caret }) => {
        // (All of it is there from the start, so that it is typed in place.)
        document.getElementById("film-title").innerHTML =
          `<div>${text}<span style="opacity:${caret}">|</span><i>${rest}</i></div>`;
      },
      {
        text: ADDRESS.slice(0, letters),
        rest: ADDRESS.slice(letters),
        caret: t < TYPES || ((t - TYPES) / 1.06) % 1 < 0.5 ? 1 : 0,
      },
    );
    await tick();
    await frame();
  }
  await browser.close();
}

/* --- the music ----------------------------------------------------------------------- */

async function record(plan) {
  const { browser, page } = await open();
  await page.evaluate(() => window.scrollTo(0, 1e6));
  await page.waitForTimeout(500);
  await launch(page);
  const sound = await page.evaluate(
    async ({ heard, starts, goes, lasts }) => {
      const rate = 48000;
      const ctx = new OfflineAudioContext(2, Math.ceil(lasts * rate), rate);
      const music = new window.__fledge.Music(ctx, ctx.destination, starts);
      music.joined(starts - 0.12);
      music.off(starts + 0.05);
      let i = 0;
      const upTo = (t) => {
        while (i < heard.length && heard[i].at < t) {
          const h = heard[i++];
          music.run(Math.min(h.at, goes - 0.01));
          if (h.what === "caught") music.caught(h.at);
          else if (h.what === "joined") music.joined(h.at);
          else if (h.what === "gate") music.gate(h.at, h.wave);
          else if (h.what === "hit") music.hit(h.at);
          else if (h.what === "wing") music.wing(h.at, h.power);
          else if (h.what === "air") music.weather(h.at, h.now);
          else if (h.what === "goes") music.home(h.at);
          else if (h.what === "letter") music.wing(h.at, 1.5);
        }
        music.run(Math.min(t, goes - 0.01));
      };
      // A second at a time, so that it only has to hold what is playing.
      upTo(1.5);
      for (let k = 1; k < Math.floor(lasts); k++)
        ctx.suspend(k).then(() => {
          upTo(k + 1.5);
          ctx.resume();
        });
      music.fade(lasts - 0.9, 0, 0.8);
      const made = await ctx.startRendering();
      const [l, r] = [made.getChannelData(0), made.getChannelData(1)];
      const both = new Int16Array(l.length * 2);
      const clip = (v) => Math.max(-1, Math.min(1, v)) * 32767;
      for (let j = 0; j < l.length; j++) {
        both[j * 2] = clip(l[j]);
        both[j * 2 + 1] = clip(r[j]);
      }
      const bytes = new Uint8Array(both.buffer);
      let text = "";
      for (let j = 0; j < bytes.length; j += 32768)
        text += String.fromCharCode(...bytes.subarray(j, j + 32768));
      return btoa(text);
    },
    {
      heard: [
        ...plan.heard.map((h) => ({ ...h, at: h.at + OPENING })),
        { what: "goes", at: plan.goes },
        ...[...ADDRESS].map((_, i) => ({
          what: "letter",
          at: plan.typed + (i + 1) * LETTER,
        })),
        // And from somewhere, a last word.
        { what: "joined", at: plan.typed + TYPES + 0.35 },
      ],
      starts: OPENING,
      goes: plan.goes,
      lasts: plan.lasts,
    },
  );
  await browser.close();
  const file = path.join(FRAMES, "music.pcm");
  await writeFile(file, Buffer.from(sound, "base64"));
  return file;
}

function join(music) {
  const done = spawnSync(
    "ffmpeg",
    // prettier-ignore
    [
      "-y", "-v", "error",
      "-framerate", String(args.half ? FPS / 2 : FPS), "-pattern_type", "glob",
      "-i", path.join(FRAMES, args.half ? "*[02468].jpg" : "*.jpg"),
      "-f", "s16le", "-ar", "48000", "-ac", "2", "-i", music,
      "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
      "-c:v", "libx264", "-preset", "slow", "-crf", args.draft ? "24" : "16",
      "-maxrate", "24M", "-bufsize", "48M", "-profile:v", "high",
      "-g", String(FPS * 2), "-colorspace", "bt709", "-color_primaries", "bt709",
      "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k",
      "-af", "loudnorm=I=-15:TP=-1.2:LRA=11", "-ar", "48000",
      "-shortest", "-movflags", "+faststart", OUT,
    ],
    { stdio: "inherit" },
  );
  if (done.status) throw new Error("ffmpeg could not put it together");
}

/* -------------------------------------------------------------------------------------- */

const plan = await scout();
if (!args.join) await shoot(plan);
if (args.join || PARTS === 1) {
  const there = (await readdir(FRAMES)).filter((f) =>
    (args.half ? /[02468]\.jpg$/ : /\.jpg$/).test(f),
  );
  const all = Math.ceil(Math.round(plan.lasts * FPS) / (args.half ? 2 : 1));
  if (there.length < all)
    throw new Error(`Only ${there.length} of ${all} frames are there`);
  join(await record(plan));
  console.log(OUT);
}
