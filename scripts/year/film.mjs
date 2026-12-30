#!/usr/bin/env node
// Photographs the film of the year, a frame at a time, and puts it together
// with its music, to be posted somewhere. (What is in it is in src/data/film.ts;
// anyone can watch it being flown live at /2026/film.)
//
//   pnpm dev                            (or build and start: it only needs the page)
//   pnpm year:film                      (needs ffmpeg on the PATH, and playwright
//                                        somewhere node can find it)
//
//   --url http://localhost:3000         where the site is running
//   --out 2026.mp4
//   --music public/sound/2026.m4a        none, if there isn't one yet
//   --at 12.5,40                        only these moments, as pictures, in --out
//                                       (which is then a folder); and no film
//   --from 60 --until 75                only this much of it
//   --draft                             small, and without the blur
//   --part 1/4                          only every fourth frame, to do the rest at
//                                       the same time in other terminals; then
//                                       --join to put it together
//
// Its clock is its own: it moves on when it is told to, by as much as it is
// told, and so it comes out smooth however slow the machine is.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { parseArgs } from "node:util";

const { chromium } = createRequire(import.meta.url)("playwright");

const { values: args } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    out: { type: "string", default: "2026.mp4" },
    frames: { type: "string" },
    music: { type: "string", default: "public/sound/2026.m4a" },
    at: { type: "string" },
    from: { type: "string", default: "0" },
    until: { type: "string" },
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

/** Four wide and five tall: the most of a phone that a post can have. */
const WIDTH = 540;
const HEIGHT = 675;
const SHARP = args.draft ? 1 : 2;
const FPS = 30;
/** The shutter is open for nearly half the time, the way it is in a film. */
const SHUTTER = 0.4 / FPS;
const COPIES = args.draft ? 1 : 6;

/** What is done to the frames on the way into the film. */
const LOOKS = [
  // (A draft is an odd number tall, and films can't be.)
  "crop=trunc(iw/2)*2:trunc(ih/2)*2",
  "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int",
  // A smooth sky comes out in stripes, with only so many colors to be made of:
  // so it is smoothed where there are more of them, and dithered back down.
  "format=yuv420p10le",
  "deband=1thr=0.012:2thr=0.012:3thr=0.012:range=22:blur=1",
  "scale=sws_dither=ed",
  "format=yuv420p",
].join(",");

const name = (k) => path.join(FRAMES, `${String(k).padStart(5, "0")}.jpg`);

async function shoot() {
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
  page.on("pageerror", (e) => {
    console.error(e);
    process.exit(1);
  });
  await page.goto(`${args.url}/2026/film`);
  await page.waitForFunction(() => window.__reel, null, { timeout: 60000 });
  // (The player's buttons are not in the film; nor is the one that Next puts in the corner in development.)
  await page.addStyleTag({
    content:
      ".film-back, .film-bar, nextjs-portal { display: none !important }",
  });
  await page.evaluate(() => document.fonts.ready);
  const long = await page.evaluate(() => window.__reel.long);
  const take = async (at, to) => {
    await page.evaluate(
      ([at, open, copies]) => window.__reel.shoot(at, open, copies),
      [at, SHUTTER, COPIES],
    );
    await page.screenshot({
      path: to,
      type: "jpeg",
      quality: args.draft ? 85 : 98,
    });
  };
  if (args.at) {
    await mkdir(OUT, { recursive: true });
    for (const at of args.at
      .split(",")
      .map(Number)
      .sort((a, b) => a - b))
      await take(at, path.join(OUT, `${at.toFixed(2).padStart(6, "0")}.jpg`));
  } else {
    await mkdir(FRAMES, { recursive: true });
    const last = Math.round(Math.min(long, Number(args.until ?? long)) * FPS);
    const began = Date.now();
    let made = 0;
    for (let k = Math.round(Number(args.from) * FPS); k < last; k++) {
      if (k % PARTS !== PART - 1 || existsSync(name(k))) continue;
      await take(k / FPS, name(k));
      if (++made % 50 === 0)
        console.log(
          `${k} of ${last}, ${((Date.now() - began) / made / 1000).toFixed(2)} s each`,
        );
    }
  }
  await browser.close();
  return long;
}

async function join() {
  const there = (await readdir(FRAMES))
    .filter((f) => f.endsWith(".jpg"))
    .sort();
  const first = Number(there[0].slice(0, 5));
  const missing = there.findIndex(
    (f, i) => Number(f.slice(0, 5)) !== first + i,
  );
  if (missing >= 0) throw new Error(`Frame ${first + missing} isn't there`);
  const music = existsSync(args.music) ? path.resolve(args.music) : null;
  const done = spawnSync(
    "ffmpeg",
    // prettier-ignore
    [
      "-y", "-v", "error",
      "-framerate", String(FPS), "-start_number", String(first), "-i", path.join(FRAMES, "%05d.jpg"),
      ...(music ? ["-ss", String(first / FPS), "-i", music] : []),
      "-vf", LOOKS,
      "-c:v", "libx264", "-preset", "slow", "-crf", args.draft ? "22" : "16",
      "-maxrate", "18M", "-bufsize", "18M", "-aq-mode", "3",
      "-x264-params", "chroma-qp-offset=-4", "-profile:v", "high",
      "-g", String(FPS * 2), "-flags", "+cgop", "-colorspace", "bt709", "-color_primaries", "bt709",
      "-color_trc", "bt709",
      ...(music ? ["-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-t", String(there.length / FPS)] : []),
      "-movflags", "+faststart", OUT,
    ],
    { stdio: "inherit" },
  );
  if (done.error || done.status !== 0)
    throw new Error("ffmpeg could not put it together");
  console.log(OUT);
}

if (!args.join) await shoot();
if (!args.at && (args.join || PARTS === 1)) await join();
