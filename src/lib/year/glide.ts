import { mix, smooth } from "@/lib/fledge/math";

/** A number on its way to being another. */
export class Glide {
  private from: number;
  private since = 0;
  private long = 0;

  constructor(public to: number) {
    this.from = to;
  }

  at(now: number) {
    if (this.long <= 0) return this.to;
    return mix(
      this.from,
      this.to,
      smooth(0, 1, (now - this.since) / this.long),
    );
  }

  go(to: number, long: number, now: number) {
    if (to === this.to) return;
    this.from = this.at(now);
    this.to = to;
    this.since = now;
    this.long = long;
  }

  done(now: number) {
    return now >= this.since + this.long;
  }
}
