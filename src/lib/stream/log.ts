import type { Answer } from "./fragments";
import { isMark } from "./lexicon";
import type { Spot, Token } from "./mind";

/**
 * There is one stream, and this is what is kept of it: not the words as they
 * stand but everything that was ever done, in the order it happened. Whoever
 * has the same list has the same words (`fold`), so nothing else needs to be
 * agreed on, and two people can change things at once. Of two changes to one
 * word, the later is the one that shows.
 */
export interface Word {
  text: string;
  turns?: string[];
  hand?: boolean;
  typed?: boolean;
  weight?: number;
  place?: Spot;
  home?: Spot;
}

/** What was done, and to what, for whoever is writing to take up. */
export type Did = [Answer, string];

export type Op = { id: string } & (
  | {
      /** The stream goes on, in place of whatever was to be said after `at`. */
      k: "say";
      at: number;
      words: Word[];
      /** The last entry that its writer knew of. */
      upto: string;
    }
  /** Words changed where they stand. */
  | { k: "set"; words: Record<string, Partial<Word>>; did?: Did }
  /** All from one word to another, with others in their place. */
  | { k: "swap"; from: string; to: string; words: Word[]; did?: Did }
  /** Words put in at the moment `at`. */
  | { k: "put"; at: number; words: Word[]; did?: Did }
  /** Everything after a word forgotten. */
  | { k: "cut"; after: string }
  | { k: "undo"; of: string }
  /** The paint rubbed: x, y, dx, dy, one after another. */
  | { k: "smear"; rubs: number[]; did?: Did }
);

/** An entry's place in the list is "milliseconds-number", as Redis has it. */
export type Entry = [string, Op];

export const timeOf = (entry: string) => Number(entry.split("-")[0]);
export function isAfter(a: string, b: string) {
  const [at, an] = a.split("-").map(Number);
  const [bt, bn] = b.split("-").map(Number);
  return at === bt ? an > bn : at > bt;
}

/** Eight letters that nobody else will come up with. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) =>
    (n % 36).toString(36),
  ).join("");

/* --- how long things last ----------------------------------------------------- */

/** Words a second, and how long a comma and a full stop are, in words. */
const PACE = 2.6;
const COMMA = 0.7;
const STOP = 1.8;

/** How long until the next word, in milliseconds. */
export function lasts(text: string) {
  const words = isMark(text)
    ? /[.?!]/.test(text)
      ? STOP
      : COMMA
    : 0.7 + text.length * 0.06;
  return Math.round((words / PACE) * 1000);
}
export const endOf = (token: Token) => token.at + lasts(token.text);

/** Passages that are kept to look back over, and words. */
const PASSAGES = 40;
const WORDS = 1200;

/** Without what is too old to matter. */
export function recent(entries: Entry[]): Entry[] {
  let passages = 0;
  for (let i = entries.length - 1; i > 0; i--)
    if (entries[i][1].k === "say" && ++passages === PASSAGES)
      return entries.slice(i);
  return entries;
}

/* --- what it all comes to ------------------------------------------------------- */

const token = (word: Word, id: string, phrase: string, at: number): Token => ({
  ...{ id, phrase, at },
  text: word.text,
  turns: word.turns ?? [],
  weight: word.weight ?? 1,
  hand: word.hand ?? false,
  typed: word.typed ?? false,
  place: word.place,
  home: word.home,
});

/** The words, said and still to be said, after all that was done to them. */
export function fold(ops: Op[]): Token[] {
  const undone = new Set<string>();
  for (const op of ops) if (op.k === "undo") undone.add(op.of);

  let tokens: Token[] = [];
  const find = (id: string) => tokens.findIndex((t) => t.id === id);
  for (const op of ops) {
    if (undone.has(op.id)) continue;
    if (op.k === "say") {
      while (tokens.length && tokens[tokens.length - 1].at >= op.at)
        tokens.pop();
      let { at } = op;
      let phrase = 0;
      op.words.forEach((word, i) => {
        // Two stops in a row, or one before anything was said, is a slip.
        const last = tokens[tokens.length - 1];
        if (isMark(word.text) && (!last || isMark(last.text))) return;
        tokens.push(token(word, `${op.id}.${i}`, `${op.id}/${phrase}`, at));
        if (isMark(word.text)) phrase++;
        at += lasts(word.text);
      });
    } else if (op.k === "set") {
      tokens = tokens.map((t) =>
        Object.hasOwn(op.words, t.id) ? { ...t, ...op.words[t.id] } : t,
      );
    } else if (op.k === "swap") {
      const [from, to] = [find(op.from), find(op.to)];
      if (from < 0 || to < from) continue;
      const { at, phrase } = tokens[from];
      const words = op.words.map((word, i) =>
        token(word, `${op.id}.${i}`, phrase, at),
      );
      tokens = [...tokens.slice(0, from), ...words, ...tokens.slice(to + 1)];
    } else if (op.k === "put") {
      let i = tokens.length;
      while (i > 0 && tokens[i - 1].at > op.at) i--;
      const comma = (id: string) =>
        token({ text: "," }, `${op.id}.${id}`, op.id, op.at);
      const [before, after] = [tokens[i - 1], tokens[i]];
      tokens = [
        ...tokens.slice(0, i),
        ...(before && !isMark(before.text) ? [comma("a")] : []),
        ...op.words.map((w, n) => token(w, `${op.id}.${n}`, op.id, op.at)),
        ...(after && !isMark(after.text) ? [comma("b")] : []),
        ...tokens.slice(i),
      ];
    } else if (op.k === "cut") {
      const i = find(op.after);
      if (i >= 0) tokens = tokens.slice(0, i + 1);
    }
  }
  return tokens.slice(-WORDS);
}
