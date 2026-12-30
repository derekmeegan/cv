import type { V3 } from "@/lib/fledge/math";

import type { Air } from "./air";
import { EVERYONE, PLACE } from "./everyone";

/**
 * All the pictures at once, as one picture. There is nothing made for this
 * ahead of time: it is worked out from the small photographs on the page, and
 * from where the page has put them. Everyone is shared out among them, so each
 * is made of a couple of hundred birds.
 */

export interface Sheet {
  places: Float32Array;
  photo: WebGLTexture;
  at: [x: number, y: number, width: number, height: number];
}

/** The most the photographs together may be, across. */
const FINE = 1800;
/** How long they are waited for, in milliseconds. */
const PATIENCE = 3000;

export async function sheetOf(
  air: Air,
  images: HTMLImageElement[],
  /** From the page's pixels, where they are, to where the birds are. */
  onPlane: (x: number, y: number) => [number, number],
  /** Where the top of the window will be, once it is all in it. */
  start: () => number,
  /** The paper, so far down the window. */
  paper: (y: number) => V3,
): Promise<Sheet | null> {
  for (const image of images) image.loading = "eager";
  const enough = new Promise<false>((done) =>
    setTimeout(done, PATIENCE, false),
  );
  const here = await Promise.all(
    images.map((image) =>
      Promise.race([
        image.decode().then(
          () => true,
          () => false,
        ),
        enough,
      ]),
    ),
  );
  // One that is late goes up as itself, when it comes: its birds are left the
  // color of the paper.
  images.forEach((image, i) => image.toggleAttribute("data-late", !here[i]));
  const top = start();
  const boxes = images.map((image) => image.getBoundingClientRect());
  if (!images.length || !boxes[0].width) return null;
  // With paper all round them, and further than an open wing can reach.
  const { width, height } = boxes[0];
  const edge = 6 * Math.sqrt((width * height * images.length) / EVERYONE);
  const [left, right, over, under] = [
    Math.min(...boxes.map((b) => b.left)) - edge,
    Math.max(...boxes.map((b) => b.right)) + edge,
    Math.min(...boxes.map((b) => b.top)) - edge,
    Math.max(...boxes.map((b) => b.bottom)) + edge,
  ];
  const [wide, tall] = [right - left, under - over];

  const fine = Math.min(devicePixelRatio, 2, FINE / wide);
  const canvas = document.createElement("canvas");
  // (None over: a part of a pixel would be a line along the edge.)
  canvas.width = Math.floor(wide * fine);
  canvas.height = Math.floor(tall * fine);
  const flat = canvas.getContext("2d", { willReadFrequently: true });
  if (!flat) return null;
  const sky = flat.createLinearGradient(0, 0, 0, canvas.height);
  for (let k = 0; k <= 1; k += 1 / 8) {
    const c = paper(over - top + k * tall);
    sky.addColorStop(k, `rgb(${c.map((v) => Math.round(v * 255)).join()})`);
  }
  flat.fillStyle = sky;
  flat.fillRect(0, 0, canvas.width, canvas.height);
  flat.imageSmoothingQuality = "high";
  images.forEach((image, i) => {
    // (This is the size it was asked for in, and not that of the file that
    // came: so it is good for nothing but its shape.)
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!here[i] || !w) return;
    const box = boxes[i];
    const [x, y] = [(box.left - left) * fine, (box.top - over) * fine];
    const [across, down] = [box.width * fine, box.height * fine];
    // As the page crops it: over all of its place, and no further.
    const k = Math.max(across / w, down / h);
    flat.save();
    flat.beginPath();
    flat.rect(x, y, across, down);
    flat.clip();
    flat.drawImage(
      image,
      x + (across - w * k) * 0.5,
      y + (down - h * k) * 0.4,
      w * k,
      h * k,
    );
    flat.restore();
  });
  const { data } = flat.getImageData(0, 0, canvas.width, canvas.height);

  const places = new Float32Array(EVERYONE * PLACE);
  const [ax, ay] = onPlane(left, over - top);
  const [bx, by] = onPlane(right, under - top);
  const step = (bx - ax) / wide;
  // A dice of its own, so that it comes out the same each time.
  let seed = 7;
  const roll = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let n = 0;
  boxes.forEach((box, i) => {
    const share =
      Math.floor(((i + 1) * EVERYONE) / boxes.length) -
      Math.floor((i * EVERYONE) / boxes.length);
    const across = Math.ceil(Math.sqrt((share * box.width) / box.height));
    const down = Math.ceil(share / across);
    const gap = box.width / across;
    for (let k = 0; k < share; k++, n++) {
      const row = Math.floor(k / across);
      // (The last row may be short: so it is spread out.)
      const many = row === down - 1 ? share - row * across : across;
      const u = ((k % across) + 0.5 + (roll() - 0.5) * 0.5) / many;
      const v = (row + 0.5 + (roll() - 0.5) * 0.5) / down;
      const x = box.left - left + u * box.width;
      const y = box.top - over + v * box.height;
      const p =
        (Math.min(canvas.height - 1, Math.floor(y * fine)) * canvas.width +
          Math.min(canvas.width - 1, Math.floor(x * fine))) *
        4;
      places.set(
        [
          ax + x * step,
          ay - y * step,
          (gap * step) / 0.0185,
          gap * step * 0.62,
          data[p] / 255,
          data[p + 1] / 255,
          data[p + 2] / 255,
        ],
        n * PLACE,
      );
    }
  });
  return {
    places,
    photo: air.photograph(canvas),
    at: [(ax + bx) / 2, (ay + by) / 2, (bx - ax) / 2, (ay - by) / 2],
  };
}
