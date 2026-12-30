import { PLACE } from "./everyone";

/**
 * A picture, as somewhere for every bird to be. scripts/year/pictures.py makes
 * them from photographs: more birds where there is more to see, each with the
 * colour of the photograph just there, and how much of it is nearer to that bird
 * than to any other (its room: what it has to cover when the picture opens).
 *
 * Nine bytes a bird, all of one kind together: x, then y (two bytes each), size,
 * room, red, green, blue. Pictures are all as wide as 2 and as tall as 2.5.
 */

export const TALL = 1.25;

const BYTES = 9;

export function unpack(file: ArrayBuffer) {
  const count = file.byteLength / BYTES;
  if (!Number.isInteger(count)) throw new Error(`A picture for ${count} birds`);
  const far = new DataView(file);
  const small = new Uint8Array(file, count * 4);
  const places = new Float32Array(count * PLACE);
  for (let i = 0; i < count; i++) {
    const at = i * PLACE;
    places[at] = (far.getUint16(i * 2, true) / 65535) * 2 - 1;
    places[at + 1] = (far.getUint16((count + i) * 2, true) / 65535) * 4 - 2;
    places[at + 2] = small[i] / 100;
    places[at + 3] = small[count + i] / 2000;
    for (let c = 0; c < 3; c++)
      places[at + 4 + c] = small[count * (2 + c) + i] / 255;
  }
  return places;
}

const file = (id: string, kind: "birds" | "webp") =>
  `/images/2026/${id}.${kind}`;

/** Where each bird goes, for one of the things on the page. */
export async function birdsFor(id: string, signal?: AbortSignal) {
  const answer = await fetch(file(id, "birds"), { signal });
  if (!answer.ok) throw new Error(`No picture for ${id}: ${answer.status}`);
  return unpack(await answer.arrayBuffer());
}

/** And the photograph itself. */
export const photographOf = (id: string) => file(id, "webp");
