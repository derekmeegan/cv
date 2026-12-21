#!/usr/bin/env node
// Films Fledge, the game at the foot of the About page, in half a minute: from
// the page, through every gate and under the bridge, and away; and then the
// address of the site.
//
//   pnpm dev
//   pnpm fledge:film                    (needs ffmpeg on the PATH, and
//                                        playwright somewhere node can find it)
//
//   --url http://localhost:3000         where the site is running (it has to be
//                                       the dev server: the camera gets in by
//                                       window.__fledge, in game.tsx)
//   --out fledge.mp4
//   --draft                             small, ten frames a second and no lamps:
//                                       for a look at the cut
//   --part 1/2                          only the first half of the frames, or about
//                                       that, to do the rest at the same time in
//                                       another terminal; then --join to put it
//                                       together
//
// Nothing is filmed as it happens. The clock is stopped, and moved on by one
// frame each time the last one has been photographed, so it comes out smooth
// however slow the machine is. The autopilot flies.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

const { chromium } = createRequire(import.meta.url)("playwright");

const { values: args } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    out: { type: "string", default: "fledge.mp4" },
    frames: { type: "string" },
    draft: { type: "boolean", default: false },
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
const FPS = args.draft ? 10 : 30;
/** The flight is worked out this often, whatever is filmed of it. */
const STEPS = 60;

/* --- the cut ----------------------------------------------------------------- */

// The music is at 96 to the minute, and everything is cut to it.
const BEAT = 60 / 96;
/** On the page, before the bird is clicked. */
const OPENING = 1.7;
/** Each: where the flight is when it starts, and for how many beats. */
const cut = ({ gates, at }) => {
  const [depth, light, color, detail, air, sunset] = gates;
  return [
    { from: 0, beats: 6 },
    { from: depth - BEAT, beats: 4 },
    { from: light - BEAT, beats: 4 },
    { from: color - BEAT, beats: 5 },
    { from: detail - BEAT, beats: 5 },
    { from: air - BEAT, beats: 6 },
    { from: sunset - BEAT, beats: 5 },
    { from: at(-5400) - 3 * BEAT, beats: 4 },
    { from: at(-6000), beats: 2 },
  ];
};

// Then it goes home, the way the game does: up out of the picture, and the
// world comes undone behind it until there is only paper. The address is typed
// on that. All in seconds, from when there is nothing else there.
const ADDRESS = "derekmeegan.com";
const LETTER = 0.07;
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
  await page.goto(args.url, { waitUntil: "load" });
  await page.addStyleTag({
    content: `
      nextjs-portal { display: none !important }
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
}

/* --- when everything happens ------------------------------------------------------ */

/**
 * The whole flight, flown through once with nobody filming: when it gets to
 * each gate, and what there is to hear on the way.
 */
async function scout() {
  const { browser, page } = await open();
  await page.evaluate(() => window.scrollTo(0, 1e6));
  await page.waitForTimeout(500);
  await launch(page);
  const flown = await page.evaluate((steps) => {
    const { flight, fly, around, autopilot } = window.__fledge;
    const wishes = [];
    const heard = [];
    const been = [];
    const push = flight.happened.push.bind(flight.happened);
    flight.happened.push = (...all) => {
      for (const h of all) heard.push({ ...h, at: flight.time });
      return push(...all);
    };
    let strokes = 0;
    let told = -1;
    while (!flight.done) {
      wishes.push(autopilot(flight));
      fly(1 / steps, wishes.at(-1));
      been.push([flight.time, flight.at[2], flight.at[0]]);
      const stroke = Math.floor(flight.beat / (Math.PI * 2) + 0.2);
      if (stroke !== strokes && flight.flap > 0.4)
        heard.push({ what: "wing", power: flight.power, at: flight.time });
      strokes = stroke;
      if (flight.time - told > 0.1) {
        told = flight.time;
        heard.push({ what: "air", now: around(flight), at: flight.time });
      }
    }
    const { hits, caught } = flight;
    return { wishes, heard, been, hits, caught, home: window.__fledge.HOME };
  }, STEPS);
  await browser.close();
  const at = (z) => flown.been.find((b) => b[1] <= z)[0];
  const gates = flown.heard.filter((h) => h.what === "gate").map((h) => h.at);
  let clock = OPENING;
  const scenes = cut({ gates, at }).map((s) => {
    const scene = { ...s, starts: clock, lasts: s.beats * BEAT };
    clock += scene.lasts;
    return scene;
  });
  const typed = clock + flown.home;
  const lasts = typed + TYPES + READ;
  console.log(
    `${flown.caught} lights, ${flown.hits} bumps; gates at`,
    gates.map((g) => g.toFixed(1)).join(" "),
    `; film ${lasts.toFixed(1)} s`,
  );
  return { ...flown, scenes, goes: clock, typed, lasts };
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
  // (Parts start where a shot does, so that nobody sees where they were joined.)
  const cuts = plan.scenes.map((s) => Math.round(s.starts * FPS)).slice(1);
  const share = (k) =>
    k % PARTS
      ? cuts.reduce((a, b) =>
          Math.abs(b - (all * k) / PARTS) < Math.abs(a - (all * k) / PARTS)
            ? b
            : a,
        )
      : (all * k) / PARTS;
  const from = share(PART - 1);
  const to = share(PART);
  const name = (n) => path.join(FRAMES, `${String(n).padStart(5, "0")}.jpg`);
  let n = 0;
  let shot = 0;
  const began = Date.now();
  const wanted = () => n >= from && n < to && !existsSync(name(n));
  /** One frame: `draw` puts it up, if it is one that is wanted. */
  const frame = async (draw) => {
    if (wanted()) {
      await draw?.();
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
  await page.evaluate(
    ([wishes, steps]) => {
      window.__film.take();
      document.getElementById("film-hand").remove();
      window.__fledge.show();
      // The same flight again, to the stroke, or the sound would not fit it.
      window.__on = () => window.__fledge.fly(1 / steps, wishes.shift());
    },
    [plan.wishes, STEPS],
  );

  /** Flies and films, up to here in the film. */
  const fly = async (until) => {
    while (n < Math.round(until * FPS)) {
      await page.evaluate((times) => {
        for (let i = 0; i < times; i++) window.__on();
      }, STEPS / FPS);
      await tick();
      await frame(() => page.evaluate(() => window.__fledge.draw()));
    }
  };
  for (const scene of plan.scenes) {
    const [time, x] = await page.evaluate((to) => {
      const { flight } = window.__fledge;
      if (to > flight.time) {
        while (flight.time < to) window.__on();
        window.__fledge.skipped = true;
      }
      return [flight.time, flight.at[0]];
    }, scene.from);
    const there = plan.been.find((b) => b[0] >= time - 1e-6);
    if (time && Math.abs(there[2] - x) > 0.5)
      throw new Error(`Off course at ${time.toFixed(1)} s`);
    await page.waitForTimeout(60);
    await page.evaluate(() => {
      if (window.__fledge.skipped) window.__film.step(20000);
    });
    await fly(scene.starts + scene.lasts);
  }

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
  // What can be heard is what can be seen.
  const heard = [];
  for (const s of plan.scenes)
    for (const h of plan.heard)
      if (h.at >= s.from && h.at < s.from + s.lasts)
        heard.push({ ...h, at: s.starts + h.at - s.from });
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
        ...heard,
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
      "-framerate", String(FPS), "-i", path.join(FRAMES, "%05d.jpg"),
      "-f", "s16le", "-ar", "48000", "-ac", "2", "-i", music,
      "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
      "-c:v", "libx264", "-preset", "slow", "-crf", args.draft ? "24" : "16",
      "-maxrate", "22M", "-bufsize", "44M", "-profile:v", "high",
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
  const there = (await readdir(FRAMES)).filter((f) => f.endsWith(".jpg"));
  const all = Math.round(plan.lasts * FPS);
  if (there.length < all)
    throw new Error(`Only ${there.length} of ${all} frames are there`);
  join(await record(plan));
  console.log(OUT);
}
