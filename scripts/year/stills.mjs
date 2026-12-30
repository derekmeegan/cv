#!/usr/bin/env node
// Takes the pictures of the flock itself that are on /2026: the one it opens
// with, which is there before the flock can be, and starts from; and, for
// wherever nothing flies, the last bird, and the side of a photograph that is
// coming apart into birds. Again if the flock ever looks any different, or flies
// any differently (src/lib/year/opening.ts, everyone.ts, air.ts).
//
//   pnpm dev                 (it has to be the dev server: the camera gets in by
//                             window.__flock, in src/lib/year/page.ts)
//   pnpm year:stills         (needs playwright somewhere node can find it)
//
//   --url http://localhost:3000
//
// They are on white, and multiplied by whatever sky they are put on: which comes
// to the same as cutting out every bird, in a quarter of the size. (The side of a
// photograph is a mask.)

import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)("playwright");

const { values: args } = parseArgs({
  options: { url: { type: "string", default: "http://localhost:3000" } },
});
const OUT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../public/images/2026",
);

/** Taken this much bigger than it is kept, so that small birds are smooth. */
const FINER = 2;

const STILLS = [
  {
    name: "flock",
    wide: 1800,
    tall: 1200,
    keep: [
      ["flock-900.avif", 900, 32],
      ["flock-1800.avif", 1800, 30],
      ["flock-1200.webp", 1200, 40],
    ],
  },
  // (With nothing round it.)
  {
    name: "bird",
    wide: 640,
    tall: 640,
    trim: true,
    keep: [["bird.webp", 560, 80]],
  },
];

/** (In the page.) What there is of a photograph whose left side is all birds. */
function fray({ wide, tall }) {
  const { page, lens, LOOK } = window.__flock;
  const { gl, air, all } = page;
  const flock = new all.constructor(gl);
  // Evenly over a picture; but near the side fewer and fewer of them, and small.
  const [across, down] = [83, 100];
  const places = new Float32Array(across * down * 7);
  const room = 0.03;
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < across * down; i++) {
    let x = (((i % across) + 0.5 + roll() * 0.7) / across) * 2 - 1;
    const y =
      ((Math.floor(i / across) + 0.5 + roll() * 0.7) / down) * 2.5 - 1.25;
    const d = 1 + x;
    // (Not in a straight line: see `loosen`, in edges.ts.)
    const deep = 0.44 + 0.07 * Math.sin(y * 2.9 + 1) + 0.04 * Math.sin(y * 7.7);
    if (d < deep) x = -1 + deep * (d / deep) ** 0.5;
    const size = d < deep ? 0.002 : Math.min(room, 0.005 + (d - deep) * 0.065);
    places.set([x, y, 1, size, 1, 1, 1], i * 7);
  }
  flock.form(places, { spread: 0, hurry: 1 });
  for (let i = 0; i < 300; i++) flock.step(1 / 60);

  const { canvas } = gl;
  const was = [canvas.width, canvas.height];
  [canvas.width, canvas.height] = [wide, tall];
  air.resize(wide, tall);
  const light = air.light([1, 1, 1]);
  // As tall as the picture is, and the left half of it.
  const unit = tall / 2.5;
  air.draw(flock, {
    ...lens({ unit, x: unit, y: tall / 2 }, wide, tall),
    ...LOOK,
    top: [0, 0, 0],
    low: [0, 0, 0],
    night: 1,
    open: 1,
    backed: false,
    photo: { texture: light, at: [0, 0, 1, 1.25] },
    near: 0,
    late: 0,
  });
  const url = canvas.toDataURL("image/png");
  gl.deleteTexture(light);
  flock.delete();
  [canvas.width, canvas.height] = was;
  air.resize(...was);
  return url;
}

/**
 * How the last one flies, very near, as at the end of the page (Page.course);
 * and when to photograph it: both wings up, on its way.
 */
const ALONE = {
  course: {
    at: [0, 0.0014, 3.269],
    room: [0.0272, 0.0098, 0.0393],
    sway: [0.0107, 0.0029, 0.0157],
  },
  steps: 1040,
};

/** (In the page.) A photograph of it, on white. */
function take({ name, wide, tall, ALONE }) {
  const { page, OPENING, lens, LOOK } = window.__flock;
  const { gl, air, all } = page;
  const alone = name === "bird";
  // One of our own, so that it has done nothing else.
  const flock = new all.constructor(gl);
  flock.course = alone ? ALONE.course : OPENING.course;
  if (alone) flock.here = 1;
  const { steps } = alone ? ALONE : OPENING;
  for (let i = 0; i < steps; i++) flock.step(1 / 60);

  let some = null;
  let unit = wide / OPENING.span[0];
  let [x, y] = OPENING.middle;
  if (alone) {
    // The last of them, which is always the first in the list.
    some = { share: flock.share(1), rest: 1 };
    unit = (wide * 0.45) / LOOK.body;
    const at = flock.place(0, flock.time);
    const near = 3.4 / (3.4 - at[2]);
    unit /= near;
    [x, y] = [at[0] * near, at[1] * near];
  }

  const { canvas } = gl;
  const was = [canvas.width, canvas.height];
  [canvas.width, canvas.height] = [wide, tall];
  air.resize(wide, tall);
  air.draw(flock, {
    ...lens(
      { unit, x: wide / 2 - x * unit, y: tall / 2 + y * unit },
      wide,
      tall,
    ),
    ...LOOK,
    top: [1, 1, 1],
    low: [1, 1, 1],
    night: 0,
    open: 0,
    some,
    near: 0,
    late: 0,
  });
  const url = canvas.toDataURL("image/png");
  flock.delete();
  [canvas.width, canvas.height] = was;
  air.resize(...was);
  return url;
}

const browser = await chromium.launch({
  args: [
    "--ignore-gpu-blocklist",
    "--enable-unsafe-swiftshader",
    "--force-color-profile=srgb",
  ],
});
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.goto(`${args.url}/2026`);
await page.waitForFunction(() => window.__flock, null, { timeout: 60000 });
await page.evaluate(() => window.__flock.hold());

await mkdir(OUT, { recursive: true });
for (const { name, wide, tall, trim, keep } of STILLS) {
  const size = { wide: wide * FINER, tall: tall * FINER };
  const url = await page.evaluate(take, { name, ...size, ALONE });
  const all = sharp(Buffer.from(url.split(",")[1], "base64")).flatten({
    background: "#fff",
  });
  const taken = await (trim ? all.trim() : all).png().toBuffer();
  for (const [file, width, quality] of keep) {
    const still = sharp(taken).resize(width, null, { kernel: "lanczos3" });
    const { size: bytes } = await (
      file.endsWith("avif")
        ? still.avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
        : still.webp({ quality, effort: 6 })
    ).toFile(path.join(OUT, file));
    console.log(`${file}, ${Math.round(bytes / 1024)} KB`);
  }
}
{
  const [wide, tall] = [480, 1200];
  const url = await page.evaluate(fray, { wide: wide * 2, tall: tall * 2 });
  const taken = sharp(Buffer.from(url.split(",")[1], "base64"));
  const there = await taken
    .removeAlpha()
    .extractChannel(0)
    .resize(wide, tall, { kernel: "lanczos3" })
    .raw()
    .toBuffer();
  const out = Buffer.alloc(wide * tall * 4);
  // (On the right it is all there, to go on from.)
  for (let i = 0; i < there.length; i++) {
    const sure = Math.max(0, ((i % wide) / wide - 0.75) / 0.2);
    out[i * 4 + 3] = Math.min(255, there[i] + 255 * sure);
  }
  const { size: bytes } = await sharp(out, {
    raw: { width: wide, height: tall, channels: 4 },
  })
    .webp({ quality: 40, alphaQuality: 60, effort: 6 })
    .toFile(path.join(OUT, "fray.webp"));
  console.log(`fray.webp, ${Math.round(bytes / 1024)} KB`);
}
await browser.close();
