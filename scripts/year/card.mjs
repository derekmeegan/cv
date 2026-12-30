#!/usr/bin/env node
// Makes the picture that goes with a link to /2026: everything on the page, in
// the order it is in there, and the year. Again if anything is added, or taken
// away (it wants twelve across and five down, six of which are the year's).
//
//   pnpm dev                 (or build and start: it only borrows the typeface)
//   pnpm year:card           (needs playwright somewhere node can find it)
//
//   --url http://localhost:3000

import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { DONE, NEXT } from "../../src/data/2026.ts";

const { chromium } = createRequire(import.meta.url)("playwright");

const { values: args } = parseArgs({
  options: { url: { type: "string", default: "http://localhost:3000" } },
});
const OUT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../src/app/2026/opengraph-image.jpg",
);

const [ACROSS, DOWN] = [12, 5];
/** Where the year goes. */
const YEAR = { left: 4, top: 1, wide: 3, tall: 2 };

const ids = [...DONE, ...NEXT].map(({ id }) => id);
const room = ACROSS * DOWN - YEAR.wide * YEAR.tall;
if (ids.length !== room)
  throw new Error(`There are ${ids.length} of them, and room for ${room}`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(`${args.url}/2026`, { waitUntil: "networkidle" });
await page.evaluate(
  async ({ ids, ACROSS, DOWN, YEAR }) => {
    const card = document.createElement("div");
    card.className = document.body.className;
    card.style.cssText = `position:fixed;inset:0;z-index:99999;background:#fff;display:grid;grid-template:repeat(${DOWN},1fr)/repeat(${ACROSS},1fr)`;
    card.innerHTML =
      `<div style="grid-area:${YEAR.top + 1}/${YEAR.left + 1}/span ${YEAR.tall}/span ${YEAR.wide};display:grid;place-content:center;font-weight:700;font-size:112px;letter-spacing:-0.045em;color:#111418">2026</div>` +
      ids
        .map(
          (id) =>
            `<img src="/images/2026/${id}.webp" style="width:100%;height:100%;object-fit:cover">`,
        )
        .join("");
    // (Next has a button of its own there, in development.)
    document.querySelector("nextjs-portal")?.remove();
    // (Not in the page itself, which would put itself back.)
    document.documentElement.append(card);
    await document.fonts.ready;
    await Promise.all([...card.querySelectorAll("img")].map((i) => i.decode()));
  },
  { ids, ACROSS, DOWN, YEAR },
);
const card = await page.screenshot({ type: "jpeg", quality: 88 });
await browser.close();
await writeFile(OUT, card);
console.log(`${path.basename(OUT)}, ${Math.round(card.length / 1024)} KB`);
