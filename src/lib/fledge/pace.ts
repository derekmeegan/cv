import { clamp } from "./math";

/** The least it will draw, across, of what there is room for. */
const LEAST = 0.42;
/** And how much more to try for at a time. */
const MORE = 1.12;

/**
 * Draws less when it cannot keep up, and more again when it can.
 */
export class Pace {
  /** How finely to draw, 0 to 1. */
  detail = 1;
  /** Seconds a frame, more or less. */
  private slow = 1 / 60;
  private frames = 0;
  /** How it was before anything was done about it. */
  private before: { detail: number; slow: number } | null = null;
  /** Something other than the drawing is holding it back. */
  private held = false;
  /** The most it has been found to manage; and whether it is trying more. */
  private top = 1;
  private trying = false;

  /** A frame took this long. True if from now on it should be drawn otherwise. */
  took(seconds: number) {
    // (It was looking the other way.)
    if (seconds > 0.25) return false;
    this.slow += (seconds - this.slow) * 0.06;
    if (++this.frames < 45) return false;
    const { slow, before, detail } = this;
    const late = slow > (this.held ? 1 / 26 : 1 / 47);
    if (late) {
      // A quarter of the work, and no quicker for it: a phone that is saving
      // its battery draws thirty a second and no more, however little there
      // is to draw. So it may as well be drawn properly.
      if (before && detail < before.detail * 0.6 && slow > before.slow * 0.94) {
        this.held = slow < 1 / 27;
        this.before = null;
        if (this.held) return this.draw(before.detail);
      }
      if (detail <= LEAST) return false;
      // It was fine until it was asked for more: so, no more than that.
      if (this.trying) {
        this.trying = false;
        this.top = detail / MORE;
        return this.draw(this.top);
      }
      this.before ??= { detail, slow };
      return this.draw(detail * clamp(Math.sqrt(1 / 58 / slow), 0.6, 0.88));
    }
    this.before = null;
    if (slow < 1 / 58 && detail < this.top && this.frames > 420) {
      this.trying = true;
      return this.draw(Math.min(detail * MORE, this.top));
    }
    if (this.frames > 420) this.trying = false;
    return false;
  }

  private draw(detail: number) {
    this.detail = clamp(detail, LEAST, 1);
    this.frames = 0;
    return true;
  }
}
