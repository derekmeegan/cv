import { alive, back, called } from "./ago";
import { EVERYONE } from "./everyone";

/**
 * So many birds, in words. Nobody counted most of us: up to about 1950 it is an
 * estimate, and is not to look like anything else.
 */
export function flockOf(birds: number) {
  if (birds === 1) return "Perhaps 1 bird";
  if (birds < 20) return `Perhaps ${birds} birds`;
  if (birds >= 2500) return `${birds.toLocaleString("en-US")} birds`;
  const about = Number(birds.toPrecision(2)).toLocaleString("en-US");
  return `About ${about} birds`;
}

/**
 * How many of us there were, said while time is going back to when that was. It
 * is a sentence off the page, with a year in it; and it ends up as it began.
 */
export class Tally {
  private said: string;
  private birds: number;
  private year: number | null = null;
  private name = "";
  private now: string;

  constructor(private el: HTMLElement) {
    this.said = this.now = el.textContent ?? "";
    this.birds = Number(el.dataset.roll);
    const found = this.said.match(
      /\b(?:AD (\d+)|([\d,]+) BC|(1\d{3}|20[0-2]\d))\b/,
    );
    if (!found) return;
    const [name, ad, bc, year] = found;
    this.name = name;
    this.year = bc ? -Number(bc.replace(/,/g, "")) : Number(ad ?? year);
  }

  /** How many there were, part of the way back; and says so. */
  at(k: number) {
    const { year, birds } = this;
    if (k >= 1) {
      this.say(this.said);
      return birds;
    }
    const then = year === null ? null : back(year, k);
    const here =
      then === null
        ? Math.round(EVERYONE * (birds / EVERYONE) ** k)
        : Math.max(birds, alive(then));
    this.say(
      `${here.toLocaleString("en-US")} ${here === 1 ? "bird" : "birds"}${this.said
        .slice(this.said.indexOf(":"))
        .replace(this.name, then === null ? this.name : called(then))}`,
    );
    return here;
  }

  private say(words: string) {
    if (words === this.now) return;
    this.now = words;
    this.el.textContent = words;
  }

  /** As it was. */
  done() {
    this.say(this.said);
  }
}
