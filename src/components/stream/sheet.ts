import { isMark } from "@/lib/stream/lexicon";
import type { Token } from "@/lib/stream/mind";
import { wordsOf, write } from "@/lib/stream/voice";

/**
 * The words on the page, and the hands in them. Those that can still be
 * changed are in one editable piece of text, so the browser does the caret,
 * the selection, the keyboard of a phone and all it corrects. Whatever it
 * does to the text, this finds which words that was. React stays out of it:
 * words come at the end and others change theirs while somebody is typing,
 * and nothing but what has changed may be touched, or the caret is lost.
 */

/** The words being typed in, as they were found and as they now read. */
export interface Draft {
  ids: string[];
  raw: string;
  /** There is a space before it. */
  apart: boolean;
}

export interface Shown {
  seen: Set<string>;
  theirs: Set<string>;
  /** Under the pointer, in the picture. */
  lit?: string;
}

interface Hands {
  /** Something was typed, or taken out. */
  typed: (draft: Draft) => void;
  /** Whoever it is has gone on to another word, or away. */
  left: () => void;
  /** The caret is in this word now, or in none. */
  at: (id: string | null) => void;
  undo: () => void;
  no: (why: string) => void;
}

interface Piece {
  key: string;
  text: string;
  /** There is a space before it. */
  apart: boolean;
  token?: Token;
  start: number;
}

/** The most that one go at it can replace. */
const MOST = 50;
/** A draft longer than this is let go of from behind. */
const LONG = 8;
const DRAFT = "draft";

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const heavy = (weight: number) =>
  weight === 1 || weight === 0
    ? ["", ""]
    : [
        `${Math.round(clamp(400 + (weight - 1) * 230, 200, 860))}`,
        `${clamp(1 + (weight - 1) * 0.22, 0.8, 1.45)}em`,
      ];

/** The same without anything the stream does not have, like quotes. */
const plain = (raw: string) => write(wordsOf(raw));

export class Sheet {
  draft: Draft | null = null;
  private spans = new Map<string, HTMLElement>();
  private ours = new WeakSet<HTMLElement>();
  private pieces: Piece[] = [];
  /** All that can be changed, as it read when last looked at. */
  private text = "";
  private composing = false;
  private tokens: Token[] = [];
  private first = 0;
  private shown: Shown = { seen: new Set(), theirs: new Set() };
  private stop = new AbortController();

  constructor(
    /** What has set, and what has not. */
    private old: HTMLElement,
    private live: HTMLElement,
    private hands: Hands,
  ) {
    live.contentEditable = "true";
    // Where there is such a thing: no bold, no pasted headings.
    try {
      live.contentEditable = "plaintext-only";
    } catch {}
    const { signal } = this.stop;
    const on = <K extends keyof HTMLElementEventMap>(
      kind: K,
      what: (event: HTMLElementEventMap[K]) => void,
    ) => live.addEventListener(kind, what, { signal });
    on("beforeinput", this.before);
    on("input", this.input);
    on("compositionstart", () => void (this.composing = true));
    on("compositionend", () => {
      this.composing = false;
      this.input();
    });
    on("keydown", (event) => {
      if (event.key === "Escape") live.blur();
    });
    on("blur", () => {
      if (this.composing) {
        this.composing = false;
        this.input();
      }
      this.finish();
      hands.at(null);
    });
    document.addEventListener("selectionchange", this.moved, { signal });
  }

  close() {
    this.stop.abort();
    this.spans.clear();
    this.old.replaceChildren();
    this.live.replaceChildren();
  }

  get focused() {
    return document.activeElement === this.live;
  }

  /** `first` is the first of the words that can still be changed. */
  show(tokens: Token[], first: number, shown: Shown) {
    while (tokens[first] && isMark(tokens[first].text)) first++;
    // Whatever is in hand stays in hand.
    for (const id of this.draft?.ids ?? []) {
      const at = tokens.findIndex((t) => t.id === id);
      if (at >= 0) first = Math.min(first, at);
    }
    Object.assign(this, { tokens, first, shown });
    this.render();
  }

  /** The draft is now these words, which have been put in for it. */
  became(ids: string[]) {
    if (this.draft) this.draft.ids = ids;
  }

  /** Forgets what was being typed. */
  drop() {
    this.draft = null;
  }

  /** Ends the draft, if nothing would be lost from under the caret. */
  settle() {
    if (!this.draft) return;
    const { raw, apart } = this.draft;
    // (A comma would lose the space before it.)
    if (plain(raw) === raw && apart !== /^[.,;:?!]/.test(raw)) this.drop();
  }

  /** Takes hold of a word, so that typing goes in its place. */
  select(id: string) {
    const span = this.spans.get(id);
    span?.scrollIntoView({ block: "nearest" });
    const piece = this.pieces.find((p) => p.key === id);
    if (!piece) return false;
    this.live.focus({ preventScroll: true });
    this.put(piece.start, piece.start + piece.text.length);
    return true;
  }

  /** The caret goes after the last word. */
  end() {
    this.live.focus({ preventScroll: true });
    this.put(this.text.length, this.text.length);
  }

  /** Where the caret is on the screen. */
  caretBox(): DOMRect | null {
    const selection = this.focused ? document.getSelection() : null;
    if (!selection?.rangeCount) return null;
    const node = selection.focusNode;
    const el = node instanceof Element ? node : node?.parentElement;
    return el && el !== this.live ? el.getBoundingClientRect() : null;
  }

  /* --- typing ------------------------------------------------------------------ */

  private before = (event: InputEvent) => {
    const { inputType } = event;
    if (inputType === "historyUndo" || inputType === "historyRedo") {
      event.preventDefault();
      if (inputType === "historyUndo") this.hands.undo();
    } else if (
      inputType === "insertParagraph" ||
      inputType === "insertLineBreak"
    ) {
      // There are no lines here. It is how a phone says that it is done.
      event.preventDefault();
      this.live.blur();
    } else if (inputType.startsWith("format")) event.preventDefault();
  };

  /** Finds out what has just been done to the text, whatever did it. */
  private input = () => {
    // (What a phone is still putting together is not a word yet.)
    if (this.composing) return;
    const now = this.read();
    const was = this.text;
    if (now === was) return this.render();
    // What comes after the caret has not changed.
    const spot = this.caret();
    const caret = spot?.[1] ?? now.length;
    let tail = 0;
    const longest = Math.min(was.length, now.length - caret);
    while (tail < longest && was.at(-1 - tail) === now.at(-1 - tail)) tail++;
    let head = 0;
    const most = Math.min(was.length, now.length) - tail;
    while (head < most && was[head] === now[head]) head++;
    const [from, to] = [head, was.length - tail];

    const touches = (p: Piece) =>
      p.start <= to && p.start + p.text.length >= from;
    let a = this.pieces.findIndex(touches);
    let b = this.pieces.findLastIndex(touches);
    if (a < 0) return this.back("");
    const mine = this.pieces.findIndex((p) => p.key === DRAFT);
    if (mine >= 0 && (mine < a || mine > b)) {
      // That was somewhere else, so what was typed before comes first.
      return this.finish();
    }
    const cut = () => {
      const last = this.pieces[b];
      const end = last.start + last.text.length + now.length - was.length;
      return now.slice(this.pieces[a].start, end);
    };
    let raw = cut();
    // Something has to be left for the rest to hang on to.
    if (!wordsOf(raw).length) {
      if (a > 0) a--;
      else if (b < this.pieces.length - 1) b++;
      raw = cut();
    }
    const words = wordsOf(raw).length;
    const ids = this.pieces
      .slice(a, b + 1)
      .flatMap((p) => (p.key === DRAFT ? this.draft!.ids : [p.key]));
    if (!words) return this.back("Something has to be left.");
    if (ids.length > MOST || words > MOST)
      return this.back("That is a lot at once. Do it in smaller pieces.");

    this.adopt(a, b, raw);
    const { apart, start } = this.pieces[a];
    this.draft = { ids, raw, apart };
    this.render(spot?.map((offset) => offset - start));
    this.hands.typed(this.draft);
    // (A long one is somebody writing: let the first of it be.)
    if (words > LONG && plain(raw) === raw) {
      this.hands.left();
      this.drop();
      this.render();
    }
  };

  /** Puts the text back as it was. */
  private back(why: string) {
    if (why) this.hands.no(why);
    this.render();
  }

  /**
   * If the browser has typed into the word itself, that is where the draft
   * is, and there is nothing to be moved about.
   */
  private adopt(a: number, b: number, raw: string) {
    const spans = this.pieces
      .slice(a, b + 1)
      .map(({ key }) => [key, this.spans.get(key)!] as const);
    const found = spans.find(
      ([, el]) => el?.isConnected && el.textContent === raw,
    );
    for (const [key, el] of spans)
      if (el !== found?.[1]) {
        el?.remove();
        this.spans.delete(key);
      }
    if (!found) return;
    this.spans.delete(found[0]);
    this.spans.set(DRAFT, found[1]);
  }

  private finish() {
    if (!this.draft) return;
    this.hands.left();
    this.drop();
    this.render();
  }

  private moved = () => {
    if (!this.focused || this.composing) return;
    const caret = this.caret();
    if (!caret) return;
    const at = this.pieceAt(caret[1]);
    if (this.draft && at && at.key !== DRAFT) this.finish();
    const id = at?.key === DRAFT ? this.draft?.ids.at(-1) : at?.key;
    this.hands.at(id ?? null);
  };

  /* --- the caret ---------------------------------------------------------------- */

  private read() {
    return (this.live.textContent ?? "").replace(/[\u00a0\n\r\t]/g, " ");
  }

  private pieceAt(offset: number) {
    // Right after a word is still in it.
    return (
      this.pieces.find(
        (p) => p.start <= offset && offset <= p.start + p.text.length,
      ) ?? this.pieces.findLast((p) => p.start <= offset)
    );
  }

  /** Where the selection starts and ends, in letters. */
  private caret(): [number, number] | null {
    const selection = this.focused ? document.getSelection() : null;
    if (!selection?.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if (!this.live.contains(range.startContainer)) return null;
    const upTo = document.createRange();
    upTo.selectNodeContents(this.live);
    upTo.setEnd(range.startContainer, range.startOffset);
    const start = upTo.toString().length;
    return [start, start + range.toString().length];
  }

  private put(from: number, to: number) {
    const spot = (offset: number): [Node, number] => {
      const piece = this.pieceAt(offset);
      const text = piece && this.spans.get(piece.key)?.firstChild;
      if (!text) return [this.live, this.live.childNodes.length];
      const most = text.textContent!.length;
      return [text, clamp(offset - piece.start, 0, most)];
    };
    document.getSelection()?.setBaseAndExtent(...spot(from), ...spot(to));
  }

  /* --- putting it on the page ------------------------------------------------------ */

  /** `spot` is where in the draft the caret goes, if it is not to stay put. */
  private render(spot?: number[]) {
    const { tokens, first, draft } = this;
    if (this.composing) return this.add();
    const caret = spot ?? this.caret();
    const was = this.pieces;
    const before = this.lay(tokens.slice(0, first));
    const after = this.lay(tokens.slice(first), draft);
    const wanted = new Set([...before, ...after].map((p) => p.key));
    for (const [key, el] of this.spans)
      if (!wanted.has(key)) {
        el.remove();
        this.spans.delete(key);
      }
    this.fill(this.old, before, before.length > 0 && after.length > 0);
    this.fill(this.live, after, false);
    this.pieces = after;
    this.text = this.read();

    if (!caret) return;
    // It stays with its word, or if that has gone, with the one before it.
    const stay = (offset: number) => {
      for (let i = was.length - 1; i >= 0; i--) {
        if (was[i].start > offset) continue;
        const is = after.find((p) => p.key === was[i].key);
        if (is) return is.start + offset - was[i].start;
      }
      return offset;
    };
    const draftAt = after.find((p) => p.key === DRAFT)?.start ?? 0;
    const [from, to] = (
      spot?.map((offset) => draftAt + offset) ?? caret.map(stay)
    ).map((offset) => clamp(offset, 0, this.text.length));
    const is = this.caret();
    if (is?.[0] !== from || is[1] !== to) this.put(from, to);
  }

  /** While a word is being put together, only adds what is said after it. */
  private add() {
    const last = this.pieces.at(-1);
    const lastId = last?.key === DRAFT ? this.draft?.ids.at(-1) : last?.key;
    const at = this.tokens.findIndex((t) => t.id === lastId);
    if (at < 0) return;
    for (const token of this.tokens.slice(at + 1)) {
      const apart = !isMark(token.text);
      const { id: key, text } = token;
      const start = this.text.length + Number(apart);
      const piece = { key, text, apart, token, start };
      if (apart) this.live.append(" ");
      this.live.append(this.span(piece));
      this.pieces.push(piece);
      this.text += (apart ? " " : "") + text;
    }
  }

  private lay(tokens: Token[], draft?: Draft | null): Piece[] {
    const pieces: Piece[] = [];
    let start = 0;
    const lay = (key: string, text: string, apart: boolean, token?: Token) => {
      if (apart) start++;
      pieces.push({ key, text, apart, token, start });
      start += text.length;
    };
    const mine = new Set(draft?.ids);
    for (const token of tokens)
      if (!mine.has(token.id))
        lay(
          token.id,
          token.text,
          !!pieces.length && !isMark(token.text),
          token,
        );
      else if (!pieces.some((p) => p.key === DRAFT))
        lay(DRAFT, draft!.raw, !!pieces.length && draft!.apart);
    return pieces;
  }

  private span({ key, text, token }: Piece) {
    let el = this.spans.get(key);
    if (!el) {
      el = document.createElement("span");
      this.ours.add(el);
      this.spans.set(key, el);
    }
    if (el.childNodes.length !== 1 || el.textContent !== text)
      el.textContent = text;
    const mark = !!token && isMark(token.text);
    if (el.className !== (mark ? "" : "str-word"))
      el.className = mark ? "" : "str-word";
    const { seen, theirs, lit } = this.shown;
    const is = {
      id: token?.id,
      hand: !token || token.hand,
      seen: token && !mark && seen.has(token.id),
      theirs: token && theirs.has(token.id),
      lit: token && lit === token.id,
      struck: token && token.weight === 0,
    };
    for (const [name, value] of Object.entries(is)) {
      const to = value ? (value === true ? "" : value) : undefined;
      if (el.dataset[name] === to) continue;
      if (to === undefined) delete el.dataset[name];
      else el.dataset[name] = to;
    }
    const [weight, size] = heavy(token?.weight ?? 1);
    if (el.style.fontWeight !== weight) el.style.fontWeight = weight;
    if (el.style.fontSize !== size) el.style.fontSize = size;
    return el;
  }

  /** Makes a place hold these and nothing else, moving as little as it can. */
  private fill(place: HTMLElement, pieces: Piece[], space: boolean) {
    let next = place.firstChild;
    const drop = () => {
      const gone = next!;
      next = gone.nextSibling;
      gone.remove();
    };
    const gap = () => {
      if (next?.nodeType === Node.TEXT_NODE && next.nodeValue === " ")
        next = next.nextSibling;
      else place.insertBefore(document.createTextNode(" "), next);
    };
    for (const piece of pieces) {
      if (piece.apart) gap();
      const el = this.span(piece);
      // Anything before it that is not one of ours is in the way.
      while (next && next !== el && !this.isOurs(next)) drop();
      if (next === el) next = el.nextSibling;
      else place.insertBefore(el, next);
    }
    if (space) gap();
    while (next) drop();
  }

  private isOurs(node: Node) {
    return node instanceof HTMLElement && this.ours.has(node);
  }
}
