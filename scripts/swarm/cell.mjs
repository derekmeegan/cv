// The swarm's foreman: every agent that writes a cell (src/components/swarm/
// cells/cNNN.ts) signs in with it and has its cell checked by it.
//
//   node scripts/swarm/cell.mjs claim 042    sign in: when this agent started
//   node scripts/swarm/cell.mjs check 042    type-check the cell, then run it
//   node scripts/swarm/cell.mjs all          check every cell there is
//
// A cell is run against a canvas that draws nothing and counts everything:
// what was called, with what, how often and how long it took. Each claim and
// each check is written down in scripts/swarm/log/NNN.jsonl, and that record
// is what the show plays back (scripts/swarm/roll.mjs).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const SWARM = path.join(ROOT, "src/components/swarm");
const CELLS = path.join(SWARM, "cells");
const LOG = path.join(ROOT, "scripts/swarm/log");
const TMP = path.join(ROOT, "node_modules/.cache/swarm");

/* --- the limits ----------------------------------------------------------- */

const MAX_PAINTS = 400;
const MAX_SEGMENTS = 6000;
const MAX_SELF_DRAWS = 4;
const MAX_LINES = 220;
const MAX_AVERAGE_MS = 6;
// One slow frame can be the machine's doing (a hundred agents share it):
// it is the third slowest that has to be under this.
const MAX_FRAME_MS = 60;

const FORBIDDEN_WORDS = [
  [/\bdocument\b/, "document"],
  [/\bwindow\b/, "window"],
  [/\bglobalThis\b/, "globalThis"],
  [/\bnavigator\b/, "navigator"],
  [/\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b/, "timers"],
  [/\bfetch\s*\(/, "fetch"],
  [
    /\bnew\s+Image\b|\bOffscreenCanvas\b|\bPath2D\b/,
    "Image/OffscreenCanvas/Path2D",
  ],
  [/\beval\s*\(|\bnew\s+Function\b/, "eval"],
  [/\bimport\s*\(|\brequire\s*\(/, "dynamic import/require"],
  [/\blocalStorage\b|\bsessionStorage\b/, "storage"],
  [/\bperformance\b|\bDate\b/, "clocks (use f.t and f.dt)"],
];

/* --- a canvas that only counts -------------------------------------------- */

const PAINTS = new Set([
  "fill",
  "stroke",
  "fillRect",
  "strokeRect",
  "clearRect",
  "fillText",
  "strokeText",
  "drawImage",
]);
const SEGMENTS = new Set([
  "moveTo",
  "lineTo",
  "arc",
  "arcTo",
  "bezierCurveTo",
  "quadraticCurveTo",
  "rect",
  "roundRect",
  "ellipse",
  "closePath",
]);
const TRANSFORMS = new Set(["translate", "rotate", "scale", "transform"]);
const OTHER = new Set([
  "beginPath",
  "save",
  "restore",
  "clip",
  "setLineDash",
  "getLineDash",
  "measureText",
  "createLinearGradient",
  "createRadialGradient",
  "createConicGradient",
  "getTransform",
]);
const BANNED = new Map([
  ["getImageData", "no getImageData"],
  ["putImageData", "no putImageData"],
  ["createImageData", "no createImageData"],
  ["createPattern", "no createPattern"],
  ["setTransform", "no setTransform: the show's own scale lives there"],
  ["resetTransform", "no resetTransform: the show's own scale lives there"],
  ["reset", "no reset"],
  ["filter", "no ctx.filter"],
  ["shadowBlur", "no shadows"],
  ["shadowColor", "no shadows"],
  ["shadowOffsetX", "no shadows"],
  ["shadowOffsetY", "no shadows"],
]);
const DEFAULTS = {
  fillStyle: "#000000",
  strokeStyle: "#000000",
  lineWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  miterLimit: 10,
  lineDashOffset: 0,
  font: "10px sans-serif",
  textAlign: "start",
  textBaseline: "alphabetic",
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  imageSmoothingEnabled: true,
  imageSmoothingQuality: "low",
  direction: "inherit",
};
const BLENDS = new Set(
  "source-over source-in source-out source-atop destination-over destination-in destination-out destination-atop lighter copy xor multiply screen overlay darken lighten color-dodge color-burn hard-light soft-light difference exclusion hue saturation color luminosity".split(
    " ",
  ),
);

const COLOUR =
  /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|hsl)a?\([^()]+\)|[a-z]+)$/i;
const colourOk = (value) =>
  typeof value === "string" &&
  COLOUR.test(value.trim()) &&
  !/NaN|undefined|Infinity|null/.test(value);

class Fault extends Error {}

function fakeCanvas() {
  const GRADIENT = Symbol("gradient");
  const surface = { width: 0, height: 0 };
  let state = { ...DEFAULTS };
  let stack = [];
  const count = { paints: 0, segments: 0, selfDraws: 0 };
  const words = new Set();
  let firstPaint = null;

  const finite = (name, args, upTo = args.length) => {
    for (let i = 0; i < upTo; i++)
      if (typeof args[i] !== "number" || !Number.isFinite(args[i]))
        throw new Fault(
          `ctx.${name}(${args.map(String).join(", ")}): argument ${i + 1} is not a finite number`,
        );
  };
  const gradient = () => ({
    [GRADIENT]: true,
    addColorStop(offset, colour) {
      if (!Number.isFinite(offset) || offset < 0 || offset > 1)
        throw new Fault(
          `addColorStop(${offset}, ...): the offset must be 0..1 (a browser throws)`,
        );
      if (!colourOk(colour))
        throw new Fault(
          `addColorStop(..., ${JSON.stringify(colour)}): not a colour (a browser throws)`,
        );
    },
  });

  const call = (name, args) => {
    if (PAINTS.has(name)) {
      count.paints++;
      if (!firstPaint) firstPaint = { name, args: args.slice(0, 4) };
    }
    if (SEGMENTS.has(name)) count.segments++;
    switch (name) {
      case "save":
        stack.push({ ...state });
        return;
      case "restore":
        if (stack.length) state = stack.pop();
        else throw new Fault("ctx.restore() without a save()");
        return;
      case "clip":
        if (!stack.length)
          throw new Fault(
            "ctx.clip() outside save()/restore(): it never comes off",
          );
        return;
      case "beginPath":
      case "closePath":
      case "fill":
      case "stroke":
        return;
      case "moveTo":
      case "lineTo":
      case "rect":
      case "bezierCurveTo":
      case "quadraticCurveTo":
        finite(name, args);
        return;
      case "fillRect":
      case "strokeRect":
      case "clearRect":
        finite(name, args, 4);
        return;
      case "arc":
        finite(name, args, 5);
        if (args[2] < 0)
          throw new Fault(
            `ctx.arc: radius ${args[2]} is negative (a browser throws)`,
          );
        return;
      case "arcTo":
        finite(name, args, 5);
        if (args[4] < 0)
          throw new Fault(
            `ctx.arcTo: radius ${args[4]} is negative (a browser throws)`,
          );
        return;
      case "ellipse":
        finite(name, args, 7);
        if (args[2] < 0 || args[3] < 0)
          throw new Fault(
            "ctx.ellipse: a radius is negative (a browser throws)",
          );
        return;
      case "roundRect": {
        finite(name, args, 4);
        const radii = [args[4] ?? 0].flat();
        for (const r of radii)
          if (typeof r !== "number" || !Number.isFinite(r) || r < 0)
            throw new Fault(
              `ctx.roundRect: radius ${r} is not a number >= 0 (a browser throws)`,
            );
        return;
      }
      case "translate":
      case "rotate":
      case "scale":
      case "transform":
        finite(name, args);
        if (!stack.length)
          throw new Fault(
            `ctx.${name}() outside save()/restore(): it would add up frame after frame`,
          );
        return;
      case "fillText":
      case "strokeText": {
        finite(name, args.slice(1), Math.min(3, args.length - 1));
        const text = String(args[0]);
        if (/NaN|undefined|\[object/.test(text))
          throw new Fault(
            `ctx.${name}(${JSON.stringify(text)}): that text looks like a bug`,
          );
        if (words.size < 400) words.add(text.slice(0, 60));
        return;
      }
      case "measureText": {
        const px = parseFloat(/([\d.]+)px/.exec(state.font)?.[1] ?? "10");
        return {
          width: String(args[0]).length * px * 0.6,
          actualBoundingBoxAscent: px * 0.8,
          actualBoundingBoxDescent: px * 0.2,
          actualBoundingBoxLeft: 0,
          actualBoundingBoxRight: String(args[0]).length * px * 0.6,
          fontBoundingBoxAscent: px * 0.9,
          fontBoundingBoxDescent: px * 0.25,
        };
      }
      case "setLineDash":
        if (
          !Array.isArray(args[0]) ||
          args[0].some((n) => !Number.isFinite(n) || n < 0)
        )
          throw new Fault("ctx.setLineDash wants a list of numbers >= 0");
        return;
      case "getLineDash":
        return [];
      case "createLinearGradient":
        finite(name, args, 4);
        return gradient();
      case "createRadialGradient":
        finite(name, args, 6);
        if (args[2] < 0 || args[5] < 0)
          throw new Fault(
            "createRadialGradient: a radius is negative (a browser throws)",
          );
        return gradient();
      case "createConicGradient":
        finite(name, args, 3);
        return gradient();
      case "getTransform":
        return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      case "drawImage":
        if (args[0] !== surface)
          throw new Fault("ctx.drawImage: only ctx.canvas itself may be drawn");
        if (++count.selfDraws > MAX_SELF_DRAWS)
          throw new Fault(
            `ctx.drawImage(ctx.canvas) more than ${MAX_SELF_DRAWS} times in a frame`,
          );
        finite(name, args.slice(1));
        return;
      default:
        throw new Fault(`ctx.${name} is not something a cell may call`);
    }
  };

  const set = (name, value) => {
    switch (name) {
      case "fillStyle":
      case "strokeStyle":
        if (!(value && value[GRADIENT]) && !colourOk(value))
          throw new Fault(
            `ctx.${name} = ${JSON.stringify(value)}: not a colour`,
          );
        break;
      case "lineWidth":
      case "miterLimit":
      case "lineDashOffset":
        if (typeof value !== "number" || !Number.isFinite(value))
          throw new Fault(`ctx.${name} = ${value}: not a finite number`);
        break;
      case "globalAlpha":
        if (typeof value !== "number" || !(value >= 0 && value <= 1))
          throw new Fault(
            `ctx.globalAlpha = ${value}: a browser ignores anything outside 0..1, so clamp it`,
          );
        break;
      case "globalCompositeOperation":
        if (!BLENDS.has(value))
          throw new Fault(
            `ctx.globalCompositeOperation = ${JSON.stringify(value)}: no such mode`,
          );
        break;
      case "font":
        if (
          typeof value !== "string" ||
          !/\d(\.\d+)?px /.test(value) ||
          /NaN|undefined/.test(value)
        )
          throw new Fault(
            `ctx.font = ${JSON.stringify(value)}: give it as "600 12.5px family"`,
          );
        break;
      default:
    }
    state[name] = value;
  };

  const ctx = new Proxy(
    {},
    {
      get(_, name) {
        if (typeof name === "symbol") return undefined;
        if (name === "canvas") return surface;
        if (BANNED.has(name))
          throw new Fault(`ctx.${name}: ${BANNED.get(name)}`);
        if (name in DEFAULTS) return state[name];
        if (
          PAINTS.has(name) ||
          SEGMENTS.has(name) ||
          TRANSFORMS.has(name) ||
          OTHER.has(name)
        )
          return (...args) => call(name, args);
        throw new Fault(
          `ctx.${name} does not exist, or is not something a cell may use`,
        );
      },
      set(_, name, value) {
        if (typeof name === "symbol") return true;
        if (BANNED.has(name))
          throw new Fault(`ctx.${name}: ${BANNED.get(name)}`);
        if (!(name in DEFAULTS))
          throw new Fault(
            `ctx.${name} cannot be set: it does not exist, or is not allowed`,
          );
        set(name, value);
        return true;
      },
    },
  );

  return {
    ctx,
    words,
    /** A new frame on a canvas this big: what the last one came to. */
    frame(w, h) {
      surface.width = Math.round(w * 2);
      surface.height = Math.round(h * 2);
      count.paints = 0;
      count.segments = 0;
      count.selfDraws = 0;
      firstPaint = null;
    },
    after() {
      const left = stack.length;
      const out = {
        paints: count.paints,
        segments: count.segments,
        firstPaint,
        alpha: state.globalAlpha,
        blend: state.globalCompositeOperation,
      };
      if (left) {
        stack = [];
        state = { ...DEFAULTS };
        throw new Fault(
          `${left} save() without a restore() by the end of the frame`,
        );
      }
      return out;
    },
  };
}

/* --- reading a cell ------------------------------------------------------- */

const pad = (n) => String(n).padStart(3, "0");
const fileOf = (id) =>
  path.join(CELLS, id === "example" ? "example.ts" : `c${id}.ts`);

function note(id, entry) {
  fs.mkdirSync(LOG, { recursive: true });
  fs.appendFileSync(
    path.join(LOG, `${id}.jsonl`),
    JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n",
  );
}

function lint(source) {
  const faults = [];
  const lines = source.split("\n").length;
  if (lines > MAX_LINES)
    faults.push(`${lines} lines: the limit is ${MAX_LINES}`);
  const imports = [...source.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map(
    (m) => m[1],
  );
  for (const from of imports)
    if (from !== "../kit")
      faults.push(`imports from "${from}": only "../kit" is allowed`);
  if (!/export\s+default\s+cell\s*;/.test(source))
    faults.push("does not end with `export default cell;`");
  // Words in comments and strings are no harm: look at the code alone.
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
  for (const [pattern, name] of FORBIDDEN_WORDS)
    if (pattern.test(code))
      faults.push(`uses ${name}: a cell has only its canvas`);
  return faults;
}

function typeCheck(file) {
  const program = ts.createProgram([file], {
    target: ts.ScriptTarget.ES2021,
    lib: ["lib.dom.d.ts", "lib.dom.iterable.d.ts", "lib.esnext.d.ts"],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    strictPropertyInitialization: false,
    noEmit: true,
    skipLibCheck: true,
    isolatedModules: true,
    esModuleInterop: true,
    types: [],
  });
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const text = ts.flattenDiagnosticMessageText(d.messageText, " ");
    if (!d.file) return `type error: ${text}`;
    const { line } = d.file.getLineAndCharacterOfPosition(d.start ?? 0);
    return `type error, ${path.basename(d.file.fileName)}:${line + 1}: ${text}`;
  });
}

let loads = 0;
async function load(id) {
  const dir = path.join(TMP, `${id}-${process.pid}-${loads++}`);
  fs.mkdirSync(dir, { recursive: true });
  const turn = (from, to) => {
    const out = ts.transpileModule(fs.readFileSync(from, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    fs.writeFileSync(
      path.join(dir, to),
      out.replace(/from\s+["']\.\.\/kit["']/g, 'from "./kit.mjs"'),
    );
  };
  turn(path.join(SWARM, "kit.ts"), "kit.mjs");
  turn(fileOf(id), "cell.mjs");
  try {
    return (await import(pathToFileURL(path.join(dir, "cell.mjs")).href))
      .default;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* --- running it: a short show, in boxes of every shape -------------------- */

const ACTS = [
  { w: 160, h: 100, frames: 150, heat: [0, 0.6] },
  { w: 64, h: 40, frames: 60, heat: [0.6, 0.8] },
  { w: 1440, h: 900, frames: 150, heat: [1, 1] },
  { w: 390, h: 844, frames: 90, heat: [1, 0.4] },
  { w: 44, h: 88, frames: 40, heat: [0.2, 0] },
  { w: 2400, h: 1200, frames: 40, heat: [0, 1] },
];

function run(cell, seed) {
  const faults = [];
  const warnings = [];
  const canvas = fakeCanvas();
  let t = 0;
  let worst = 0;
  const slowest = [0, 0, 0];
  let spent = 0;
  let frames = 0;
  let mostPaints = 0;
  let mostSegments = 0;
  let unpainted = 0;
  for (const act of ACTS) {
    for (let i = 0; i < act.frames; i++) {
      // Now and then a frame is late, as frames are.
      const dt = i % 11 === 10 ? 0.1 : 1 / 60;
      t += dt;
      const beat = (t * 140) / 60;
      const f = {
        t,
        dt,
        w: act.w,
        h: act.h,
        beat,
        kick: (1 - (beat % 1)) ** 3,
        wob:
          0.5 +
          0.5 * Math.sin(beat * Math.PI * (1 + (Math.floor(beat / 4) % 3))),
        heat: act.heat[0] + ((act.heat[1] - act.heat[0]) * i) / act.frames,
        seed,
      };
      canvas.frame(act.w, act.h);
      const began = performance.now();
      let made;
      try {
        cell.draw(canvas.ctx, f);
        made = canvas.after();
      } catch (error) {
        const where = `box ${act.w}x${act.h}, frame ${i}, t=${t.toFixed(2)}`;
        faults.push(
          error instanceof Fault
            ? `${error.message} (${where})`
            : `it threw: ${error?.stack?.split("\n").slice(0, 3).join(" | ") ?? error} (${where})`,
        );
        return { faults, warnings };
      }
      const took = performance.now() - began;
      // The first frame in a new box is when things get made: let it be slow.
      if (i > 0) {
        worst = Math.max(worst, took);
        if (took > slowest[2]) {
          slowest[2] = took;
          slowest.sort((a, b) => b - a);
        }
        spent += took;
        frames++;
      }
      mostPaints = Math.max(mostPaints, made.paints);
      mostSegments = Math.max(mostSegments, made.segments);
      const where = `box ${act.w}x${act.h}, frame ${i}`;
      if (made.paints === 0) unpainted++;
      if (made.paints > MAX_PAINTS)
        faults.push(
          `${made.paints} fills/strokes/texts in one frame: the limit is ${MAX_PAINTS} (${where})`,
        );
      if (made.segments > MAX_SEGMENTS)
        faults.push(
          `${made.segments} path segments in one frame: the limit is ${MAX_SEGMENTS} (${where})`,
        );
      if (made.alpha !== 1 || made.blend !== "source-over")
        faults.push(
          `left globalAlpha=${made.alpha}, globalCompositeOperation=${made.blend} at the end of a frame: save and restore (${where})`,
        );
      const first = made.firstPaint;
      if (
        i === 0 &&
        first &&
        !(
          (first.name === "fillRect" || first.name === "drawImage") &&
          (first.name === "drawImage" ||
            (first.args[2] >= act.w * 0.98 && first.args[3] >= act.h * 0.98))
        )
      )
        warnings.push(
          `the first thing painted in ${act.w}x${act.h} was ${first.name}, not a fillRect over the whole box: nobody clears the canvas for you`,
        );
      if (faults.length) return { faults, warnings };
    }
  }
  if (unpainted) faults.push(`${unpainted} frames painted nothing at all`);
  const average = spent / Math.max(1, frames);
  if (average > MAX_AVERAGE_MS)
    faults.push(
      `${average.toFixed(1)} ms a frame on average: the limit is ${MAX_AVERAGE_MS}`,
    );
  if (slowest[2] > MAX_FRAME_MS)
    faults.push(
      `frames took up to ${worst.toFixed(0)} ms: the limit is ${MAX_FRAME_MS}`,
    );
  return {
    faults,
    warnings: [...new Set(warnings)].slice(0, 3),
    stats: {
      paints: mostPaints,
      segments: mostSegments,
      ms: +average.toFixed(2),
      worst: +worst.toFixed(1),
    },
    words: [...canvas.words],
  };
}

async function check(id) {
  const file = fileOf(id);
  if (!fs.existsSync(file))
    return { faults: [`${path.relative(ROOT, file)} is not there yet`] };
  const source = fs.readFileSync(file, "utf8");
  const faults = [...lint(source), ...typeCheck(file)];
  if (faults.length) return { faults };
  let cell;
  try {
    cell = await load(id);
  } catch (error) {
    return { faults: [`it would not load: ${error?.message ?? error}`] };
  }
  if (!cell || typeof cell.draw !== "function")
    return { faults: ["the default export is not a Cell with a draw()"] };
  if (
    typeof cell.title !== "string" ||
    !cell.title.trim() ||
    cell.title.length > 40
  )
    faults.push("title: 1 to 40 characters");
  if (
    typeof cell.note !== "string" ||
    !cell.note.trim() ||
    cell.note.length > 120
  )
    faults.push("note: 1 to 120 characters");
  if (faults.length) return { faults };
  // Slow may be the machine and not the cell (a hundred agents share it):
  // a cell whose only fault is its speed is run twice more before it fails.
  let ran;
  for (let go = 0; go < 3; go++) {
    if (go) cell = await load(id);
    ran = run(cell, id === "example" ? 0 : Number(id));
    if (
      !ran.faults.length ||
      !ran.faults.every((fault) => / ms[ :]/.test(fault))
    )
      break;
  }
  return {
    ...ran,
    title: cell.title,
    note: cell.note,
    lines: source.split("\n").length,
  };
}

/* --- the three things it is asked ----------------------------------------- */

const [, , what, which] = process.argv;
const idOf = (given) => {
  if (given === "example") return given;
  const n = Number(given);
  if (!Number.isInteger(n) || n < 0 || n > 99) {
    console.error("Which cell? A number from 0 to 99.");
    process.exit(2);
  }
  return pad(n);
};

if (what === "claim") {
  const id = idOf(which);
  note(id, { what: "claim" });
  const kit = fs.readFileSync(path.join(SWARM, "kit.ts"), "utf8");
  console.log(
    `Agent ${id}: signed in. Your cell is src/components/swarm/cells/c${id}.ts\n`,
  );
  console.log(kit.slice(0, kit.indexOf("/** What a cell is told")));
} else if (what === "check") {
  const id = idOf(which);
  const result = await check(id);
  const ok = result.faults.length === 0;
  note(id, {
    what: "check",
    ok,
    faults: result.faults.slice(0, 5),
    stats: result.stats,
    title: result.title,
    note: result.note,
    lines: result.lines,
    words: result.words?.slice(0, 80),
  });
  if (ok) {
    console.log(`PASS  c${id}  "${result.title}"`);
    console.log(
      `      at most ${result.stats.paints} paints and ${result.stats.segments} segments a frame, ${result.stats.ms} ms a frame`,
    );
  } else {
    console.log(`FAIL  c${id}`);
    for (const fault of result.faults.slice(0, 8)) console.log(`  - ${fault}`);
  }
  for (const warning of result.warnings ?? [])
    console.log(`  (warning) ${warning}`);
  process.exit(ok ? 0 : 1);
} else if (what === "all") {
  const ids = fs
    .readdirSync(CELLS)
    .map((name) => /^c(\d{3})\.ts$/.exec(name)?.[1])
    .filter(Boolean)
    .sort();
  let bad = 0;
  for (const id of ids) {
    const result = await check(id);
    const ok = result.faults.length === 0;
    if (!ok) bad++;
    console.log(
      ok
        ? `PASS  c${id}  ${String(result.stats.paints).padStart(3)}p ${String(result.stats.segments).padStart(4)}s ${String(result.stats.ms).padStart(5)}ms  ${result.title}`
        : `FAIL  c${id}  ${result.faults[0]}`,
    );
    if (which === "--words" && result.words?.length)
      console.log(`        words: ${result.words.slice(0, 30).join(" · ")}`);
  }
  console.log(`\n${ids.length - bad} of ${ids.length} pass.`);
  process.exit(bad ? 1 : 0);
} else {
  console.error(
    "node scripts/swarm/cell.mjs claim NNN | check NNN | all [--words]",
  );
  process.exit(2);
}
