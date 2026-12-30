import { lerp3, smooth, type V3 } from "@/lib/fledge/math";
import { called, NOW } from "./ago";
import type { Said } from "./film";

const DARK: V3 = [16, 18, 24];
const LIGHT: V3 = [244, 242, 234];
/** How long a word takes to come, and how soon the next one starts to. There is
 * a picture to look at as well, and not long for either. */
const COMES = 0.22;
const NEXT = 0.025;

/**
 * The words on the film: what year it is, or how many years later; and what
 * there is to say about it.
 *
 * All of it is worked out afresh for whatever moment it is asked to show, and
 * nothing in it is an animation of the browser's, so that a frame of the film
 * has the same words on it whoever is watching, and however fast.
 */
export class Words {
  private date = document.createElement("p");
  private lines = document.createElement("p");
  private sign = document.createElement("p");
  private words: HTMLElement[] = [];
  private said = "";

  constructor(box: HTMLElement) {
    this.date.className = "film-date";
    this.lines.className = "film-says";
    this.sign.className = "film-signed";
    box.replaceChildren(this.date, this.lines, this.sign);
  }

  show({ date, shown, night, says, signed }: Said) {
    const color = `rgb(${lerp3(DARK, LIGHT, smooth(0.3, 0.7, night)).join(" ")})`;
    this.write(date);
    this.date.style.color =
      this.lines.style.color =
      this.sign.style.color =
        color;
    this.date.style.opacity = String(shown);
    this.sign.textContent = signed?.words ?? "";
    this.sign.style.opacity = String(signed?.shown ?? 0);
    if ((says?.words ?? "") !== this.said)
      this.set((this.said = says?.words ?? ""));
    if (!says) return;
    this.lines.classList.toggle("is-high", says.high);
    const leaving = smooth(0, 0.22, says.left);
    this.words.forEach((word, i) => {
      const come = says.first ? 1 : smooth(0, COMES, says.since - i * NEXT);
      word.style.opacity = String(come * leaving);
      word.style.transform = `translateY(${((1 - come) * 0.28).toFixed(3)}em)`;
    });
  }

  private write(date: Said["date"]) {
    if (!date) this.date.textContent = "";
    else if ("words" in date) this.date.textContent = date.words;
    else if ("later" in date) {
      // It counts up to the number of years, in as much room as that will need.
      const [now, all] = [date.later, date.of].map((n) =>
        Math.round(n).toLocaleString("en-US"),
      );
      this.date.innerHTML = `<b class="film-count"><i>${all}</i><span>${now}</span></b> <small>years later</small>`;
    } else {
      const on = date.year - NOW;
      if (on > 0 && on < 1) {
        // The once, one year turns into the next the way the figures on a meter do.
        const [is, next] = [String(NOW), String(NOW + 1)];
        const wheel = `<span style="transform:translateY(${(-on).toFixed(4)}em)"><i>${is.slice(-1)}</i><i>${next.slice(-1)}</i></span>`;
        this.date.innerHTML = `${is.slice(0, -1)}<b class="film-wheel">${wheel}</b>`;
      } else this.date.textContent = called(date.year);
    }
  }

  private set(words: string) {
    this.words = words.split("\n").flatMap((line, i) => {
      const row = line.split(" ").map((word) => {
        const span = document.createElement("span");
        span.textContent = word;
        return span;
      });
      return i ? [document.createElement("br"), ...row] : row;
    });
    this.lines.replaceChildren(...this.words.flatMap((word) => [word, " "]));
  }
}
