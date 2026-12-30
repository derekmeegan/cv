import { css, type Sky } from "./ink";

/**
 * What is round the page: the bars a phone puts there, and what shows if the
 * page is pulled down past its end. They have the sky's color too, for as long
 * as there is one behind everything.
 */
export class Surround {
  private page = document.documentElement;
  private bar = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  private was = {
    page: this.page.style.backgroundColor,
    bar: this.bar?.content,
  };

  to({ top }: Sky) {
    const color = `rgb(${css(top).split(" ").join(", ")})`;
    this.page.style.backgroundColor = color;
    if (this.bar) this.bar.content = color;
  }

  /** As it was. */
  done() {
    this.page.style.backgroundColor = this.was.page;
    if (this.bar && this.was.bar !== undefined) this.bar.content = this.was.bar;
  }
}
