import type { Air } from "./air";
import { birdsFor } from "./picture";

/**
 * The pictures: where every bird goes for each, and the photographs behind
 * them. Nothing is fetched until it is about to be wanted, and only the last few
 * photographs are kept: on the graphics card each is ten megabytes.
 */

const PHOTOS = 3;
const PLACES = 8;

/** What there is of something: on its way, or here. */
interface Held<T> {
  coming: Promise<T | null>;
  here?: T;
}

export class Shelf {
  private places = new Map<string, Held<Float32Array>>();
  private photos = new Map<string, Held<WebGLTexture>>();
  private gone = new AbortController();
  /** The one being looked at: it is not put away, however many come after it. */
  using: string | null = null;

  constructor(
    private air: Air,
    private root: HTMLElement,
  ) {}

  /** Takes it down, or sends for it. (What is asked for last is kept longest.) */
  private take<T>(
    from: Map<string, Held<T>>,
    id: string,
    send: () => Promise<T>,
  ) {
    let held = from.get(id);
    if (!held) {
      const now: Held<T> = {
        coming: send().then(
          (it) => {
            // Put away again while it was on its way.
            if (from.get(id) !== now) return null;
            return (now.here = it);
          },
          () => {
            // It can be asked for again.
            if (from.get(id) === now) from.delete(id);
            return null;
          },
        ),
      };
      held = now;
    }
    from.delete(id);
    from.set(id, held);
    return held;
  }

  placesFor(id: string) {
    const held = this.take(this.places, id, () =>
      birdsFor(id, this.gone.signal),
    );
    for (const old of this.places.keys()) {
      if (this.places.size <= PLACES) break;
      this.places.delete(old);
    }
    return held;
  }

  photoFor(id: string) {
    const held = this.take(this.photos, id, async () => {
      const image = this.root.querySelector<HTMLImageElement>(
        `[data-photo="${CSS.escape(id)}"]`,
      );
      if (!image) throw new Error(`No photograph of ${id}`);
      // The one on the page is the one: it is only that nobody can see it, so
      // the browser may not have thought it worth sending for.
      image.loading = "eager";
      await image.decode();
      // (Nobody wants it any more: it is not worth the room.)
      if (this.gone.signal.aborted || !this.photos.has(id))
        throw new Error("Too late");
      return this.air.photograph(image);
    });
    for (const [old, { here }] of this.photos) {
      if (this.photos.size <= PHOTOS) break;
      if (old === this.using) continue;
      if (here) this.air.gl.deleteTexture(here);
      this.photos.delete(old);
    }
    return held;
  }

  delete() {
    this.gone.abort();
    for (const { here } of this.photos.values())
      if (here) this.air.gl.deleteTexture(here);
    this.photos.clear();
    this.places.clear();
  }
}
