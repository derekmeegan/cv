import { PAGE } from "./course";
import { dice } from "./math";

/**
 * The page, made into ground.
 *
 * What is on the About page is read off it as it stands (whatever the
 * window's size, and whatever it happens to say): every word, where it is and
 * what it is set in, and the few boxes and pictures. It is drawn again, once,
 * exactly where it was, and laid flat; and the outline of every letter is
 * traced, so that the words can be stood up.
 */

export interface Word {
  /** Its box, in the page's own pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The size it is set in. */
  size: number;
  text: string;
  /** How high it will stand, in the world. */
  tall: number;
  seed: number;
}

export interface Page {
  /** The words, on nothing. */
  type: HTMLCanvasElement;
  /** Everything else, on white. */
  rest: HTMLCanvasElement;
  words: Word[];
  /** The column in its own pixels: where, how big, and where the bird sat. */
  left: number;
  width: number;
  height: number;
  perch: { x: number; y: number };
  /** World units to one of its pixels. */
  scale: number;
  /** Where the name at the top is, in the world, from the middle. */
  name: { x: number; z: number };
  /** Page pixels to the world. */
  place: (x: number, y: number) => [x: number, z: number];
}

const INVISIBLE = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CANVAS"]);

function hidden(el: Element) {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility !== "visible") return true;
  // Words that are only there to be read aloud.
  return style.position === "absolute" && el.clientWidth <= 1;
}

/** A number of its own for each word, whatever else is on the page. */
function numberOf(text: string, y: number) {
  // (From a thousand: that is a page with a good way through it.)
  let n = 1000 + Math.round(y);
  for (const c of text) n = Math.imul(n, 31) + c.codePointAt(0)!;
  return dice(n)();
}

/** Reads the page and draws it. `perch` is the thing the bird is sitting on. */
export async function readPage(
  root: HTMLElement,
  perch: { x: number; y: number },
  most: number,
): Promise<Page> {
  const dx = window.scrollX;
  const dy = window.scrollY;
  const width = document.documentElement.clientWidth;
  const height = Math.ceil(perch.y + 140);
  const scale = PAGE / perch.y;
  const middle = width / 2;

  // Sharp enough to be flown over, and no bigger than can be drawn.
  const column = root.getBoundingClientRect();
  const left = Math.floor(column.left + dx - 24);
  const wide = Math.ceil(column.width + 48);
  const sharp = Math.min(
    3,
    most / height,
    most / wide,
    Math.sqrt(10e6 / (wide * height)),
  );
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = Math.floor(wide * sharp);
    c.height = Math.floor(height * sharp);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.setTransform(sharp, 0, 0, sharp, -left * sharp, 0);
    return [c, ctx] as const;
  };
  const [type, ink] = canvas();
  const [rest, pen] = canvas();
  pen.fillStyle = "#fff";
  pen.fillRect(left, 0, wide, height);

  const words: Word[] = [];
  const pictures: Promise<void>[] = [];
  let name = { x: middle, y: 0 };

  const box = (el: Element, style: CSSStyleDeclaration) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = r.left + dx;
    const y = r.top + dy;
    const edge = parseFloat(style.borderTopWidth) || 0;
    const ring = /0px 0px 0px (\d+)px/.exec(
      style.boxShadow.replace(/rgba?\([^)]*\) 0px 0px 0px 0px,?/g, ""),
    );
    const line = edge || Number(ring?.[1] ?? 0);
    const round = Math.min(
      parseFloat(style.borderTopLeftRadius) || 0,
      r.width / 2,
    );
    const colour = style.backgroundColor;
    if (!/, 0\)$|transparent/.test(colour) && line) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.roundRect(x, y, r.width, r.height, round);
      pen.fill();
    }
    if (line) {
      const out = edge ? line / 2 : -line / 2;
      pen.strokeStyle = edge ? style.borderTopColor : "#e5e7eb";
      pen.lineWidth = line;
      pen.beginPath();
      pen.roundRect(
        x + out,
        y + out,
        r.width - 2 * out,
        r.height - 2 * out,
        round,
      );
      pen.stroke();
    }
  };

  const visit = (el: Element) => {
    if (INVISIBLE.has(el.tagName) || el.hasAttribute("data-fledge")) return;
    if (hidden(el)) return;
    const style = getComputedStyle(el);
    if (el instanceof HTMLImageElement) {
      const r = el.getBoundingClientRect();
      if (!el.naturalWidth || !r.width) return;
      const k = Math.max(
        r.width / el.naturalWidth,
        r.height / el.naturalHeight,
      );
      const sw = r.width / k;
      const sh = r.height / k;
      pen.save();
      pen.beginPath();
      const around = el.parentElement
        ? parseFloat(getComputedStyle(el.parentElement).borderTopLeftRadius)
        : 0;
      pen.roundRect(r.left + dx, r.top + dy, r.width, r.height, around || 0);
      pen.clip();
      pen.drawImage(
        el,
        (el.naturalWidth - sw) / 2,
        (el.naturalHeight - sh) / 2,
        sw,
        sh,
        r.left + dx,
        r.top + dy,
        r.width,
        r.height,
      );
      pen.restore();
      return;
    }
    if (el instanceof SVGElement) {
      const r = el.getBoundingClientRect();
      const copy = el.cloneNode(true) as SVGElement;
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.setAttribute("width", String(r.width * sharp));
      copy.setAttribute("height", String(r.height * sharp));
      copy.setAttribute("style", `color:${style.color};fill:${style.fill}`);
      const image = new Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
      pictures.push(
        image
          .decode()
          .then(() =>
            pen.drawImage(image, r.left + dx, r.top + dy, r.width, r.height),
          )
          .catch(() => {}),
      );
      return;
    }
    box(el, style);
    // The line down the side of a list of roles is not an element.
    const before = getComputedStyle(el, "::before");
    if (before.content !== "none" && before.position === "absolute") {
      const r = el.getBoundingClientRect();
      pen.fillStyle = before.backgroundColor;
      pen.fillRect(
        r.left + dx + parseFloat(before.left) - 0.5,
        r.top + dy + parseFloat(before.top),
        parseFloat(before.width),
        parseFloat(before.height),
      );
    }
    for (const node of el.childNodes) {
      if (node instanceof Element) visit(node);
      else if (node.nodeType === Node.TEXT_NODE) write(node as Text, el, style);
    }
  };

  const range = document.createRange();
  const write = (node: Text, el: Element, style: CSSStyleDeclaration) => {
    const size = parseFloat(style.fontSize);
    ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ink.fillStyle = style.color;
    ink.textBaseline = "alphabetic";
    for (const found of node.data.matchAll(/\S+/g)) {
      const text = found[0];
      range.setStart(node, found.index);
      range.setEnd(node, found.index + text.length);
      const r = range.getClientRects()[0];
      if (!r || !r.width) continue;
      const m = ink.measureText(text);
      const x = r.left + dx;
      const y = r.top + dy + m.fontBoundingBoxAscent;
      ink.fillText(text, x, y);
      if (el.tagName === "H1") name = { x: x + r.width / 2, y };
      words.push({
        x: x - m.actualBoundingBoxLeft - 1,
        y: y - m.actualBoundingBoxAscent - 1,
        w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 2,
        h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 2,
        size,
        text,
        tall: 0,
        seed: numberOf(text, y),
      });
    }
  };

  visit(root);
  await Promise.all(pictures);

  return {
    type,
    rest,
    words,
    left,
    width: wide,
    height,
    perch,
    scale,
    name: { x: (name.x - middle) * scale, z: (name.y - perch.y) * scale },
    place: (x, y) => [(x - middle) * scale, (y - perch.y) * scale],
  };
}

/* --- standing the words up ------------------------------------------------ */

export interface Letters {
  /** Walls: see WALL in letters.ts for what the numbers are. */
  walls: Float32Array<ArrayBuffer>;
  roofs: Float32Array<ArrayBuffer>;
  /** Walls and roofs run up the page; how many are before each word's. */
  rows: { z: number; wall: number; roof: number }[];
  /** How high the letters are at a place in the world. */
  heightAt: (x: number, z: number) => number;
}

export const WALL_FLOATS = 12;
export const ROOF_FLOATS = 6;

/** Traces every letter on the page. */
export function trace(page: Page): Letters {
  const { type, scale, left } = page;
  const sharp = type.width / page.width;
  const ctx = type.getContext("2d", { willReadFrequently: true })!;
  const words = [...page.words].sort((a, b) => b.y - a.y);
  const walls: number[] = [];
  const roofs: number[] = [];
  const rows: Letters["rows"] = [];
  // Heights, a page pixel at a time, for flying into.
  const [cornerX, cornerZ] = page.place(left, 0);
  const across = Math.ceil(page.width);
  const heights = new Float32Array(across * Math.ceil(page.height));

  for (const word of words) {
    const x0 = Math.max(0, Math.floor((word.x - left) * sharp));
    const y0 = Math.max(0, Math.floor(word.y * sharp));
    const w = Math.min(type.width - x0, Math.ceil(word.w * sharp));
    const h = Math.min(type.height - y0, Math.ceil(word.h * sharp));
    if (w < 3 || h < 3) continue;
    const { data } = ctx.getImageData(x0, y0, w, h);
    const toX = (px: number) => left + (px + 0.5 + x0) / sharp;
    const toY = (py: number) => (py + 0.5 + y0) / sharp;
    const [cx, cz] = page.place(word.x + word.w / 2, word.y + word.h / 2);
    rows.push({
      z: cz,
      wall: walls.length / WALL_FLOATS,
      roof: roofs.length / ROOF_FLOATS,
    });
    const [rx, rz] = page.place(word.x, word.y);
    roofs.push(rx, rz, word.w * scale, word.h * scale, word.tall, word.seed);

    for (let y = 0; y < Math.floor(word.h); y++)
      for (let x = 0; x < Math.floor(word.w); x++) {
        const px = Math.min(w - 1, Math.round((x + 0.5) * sharp));
        const py = Math.min(h - 1, Math.round((y + 0.5) * sharp));
        if (data[(py * w + px) * 4 + 3] < 100) continue;
        const at =
          Math.floor(word.y + y) * across + Math.floor(word.x - left + x);
        if (at >= 0 && at < heights.length) heights[at] = word.tall;
      }

    for (const loop of outlines(data, w, h)) {
      const points = simplify(loop, 0.34);
      const n = points.length / 2;
      if (n < 3) continue;
      // Which way each side faces, then each corner: rounded where the
      // letter is round, sharp where it is not.
      const facing: number[] = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ex = points[j * 2] - points[i * 2];
        const ey = points[j * 2 + 1] - points[i * 2 + 1];
        facing.push(Math.atan2(-ex, ey));
      }
      const between = (a: number, b: number) => {
        const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        return Math.abs(d) < 0.75 ? a + d / 2 : null;
      };
      let along = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [ax, az] = page.place(toX(points[i * 2]), toY(points[i * 2 + 1]));
        const [bx, bz] = page.place(toX(points[j * 2]), toY(points[j * 2 + 1]));
        const run = Math.hypot(bx - ax, bz - az);
        const here = facing[i];
        const a = between(facing[(i + n - 1) % n], here) ?? here;
        const b = between(here, facing[j]) ?? here;
        walls.push(ax, az, bx, bz, a, b, word.tall, word.seed);
        walls.push(cx, cz, along, along + run);
        along += run;
      }
    }
  }

  return {
    walls: new Float32Array(walls),
    roofs: new Float32Array(roofs),
    rows,
    heightAt(x, z) {
      const px = Math.floor((x - cornerX) / scale);
      const py = Math.floor((z - cornerZ) / scale);
      if (px < 0 || px >= across || py < 0) return 0;
      return heights[py * across + px] ?? 0;
    },
  };
}

/** The edges of whatever is in a picture, as loops of points: x, y, x, y… */
function outlines(data: Uint8ClampedArray, w: number, h: number) {
  // A border of nothing all the way round, so that every loop closes.
  const W = w + 2;
  const H = h + 2;
  const at = (x: number, y: number) =>
    x < 1 || y < 1 || x > w || y > h ? 0 : data[((y - 1) * w + x - 1) * 4 + 3];
  const EDGE = 127.5;
  // Each square of four pixels is crossed from one of its sides to another.
  // Sides are numbered: the one along the top of (x, y) is 2(yW + x), the
  // one down its left is one more.
  const next = new Map<number, number>();
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W - 1; x++) {
      const k =
        (at(x, y) > EDGE ? 1 : 0) |
        (at(x + 1, y) > EDGE ? 2 : 0) |
        (at(x + 1, y + 1) > EDGE ? 4 : 0) |
        (at(x, y + 1) > EDGE ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const top = 2 * (y * W + x);
      const lft = top + 1;
      const rgt = 2 * (y * W + x + 1) + 1;
      const bot = 2 * ((y + 1) * W + x);
      switch (k) {
        case 1:
          next.set(lft, top);
          break;
        case 2:
          next.set(top, rgt);
          break;
        case 3:
          next.set(lft, rgt);
          break;
        case 4:
          next.set(rgt, bot);
          break;
        case 5:
          next.set(lft, top);
          next.set(rgt, bot);
          break;
        case 6:
          next.set(top, bot);
          break;
        case 7:
          next.set(lft, bot);
          break;
        case 8:
          next.set(bot, lft);
          break;
        case 9:
          next.set(bot, top);
          break;
        case 10:
          next.set(top, rgt);
          next.set(bot, lft);
          break;
        case 11:
          next.set(bot, rgt);
          break;
        case 12:
          next.set(rgt, lft);
          break;
        case 13:
          next.set(rgt, top);
          break;
        case 14:
          next.set(top, lft);
          break;
      }
    }
  const loops: number[][] = [];
  while (next.size) {
    const first = next.keys().next().value as number;
    const loop: number[] = [];
    let side: number | undefined = first;
    while (side !== undefined && next.has(side)) {
      const onward: number = next.get(side)!;
      next.delete(side);
      const cell = side >> 1;
      const x = cell % W;
      const y = (cell - x) / W;
      const down = side & 1;
      const a = at(x, y);
      const b = down ? at(x, y + 1) : at(x + 1, y);
      const t = (EDGE - a) / (b - a || 1);
      loop.push(x - 1 + (down ? 0 : t), y - 1 + (down ? t : 0));
      side = onward;
    }
    if (loop.length >= 6) loops.push(loop);
  }
  return loops;
}

/** The same loop in fewer points, none of it out by more than `off`. */
function simplify(loop: number[], off: number) {
  const n = loop.length / 2;
  const keep = new Uint8Array(n);
  // From the first point to the one furthest from it, and back.
  let far = 0;
  let most = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(loop[i * 2] - loop[0], loop[i * 2 + 1] - loop[1]);
    if (d > most) {
      most = d;
      far = i;
    }
  }
  keep[0] = keep[far] = 1;
  const stack = [
    [0, far],
    [far, n],
  ];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = loop[a * 2];
    const ay = loop[a * 2 + 1];
    const ex = loop[(b % n) * 2] - ax;
    const ey = loop[(b % n) * 2 + 1] - ay;
    const len = Math.hypot(ex, ey) || 1;
    let worst = off;
    let split = -1;
    for (let i = a + 1; i < b; i++) {
      const d =
        Math.abs((loop[i * 2] - ax) * ey - (loop[i * 2 + 1] - ay) * ex) / len;
      if (d > worst) {
        worst = d;
        split = i;
      }
    }
    if (split < 0) continue;
    keep[split] = 1;
    stack.push([a, split], [split, b]);
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++)
    if (keep[i]) out.push(loop[i * 2], loop[i * 2 + 1]);
  return out;
}
