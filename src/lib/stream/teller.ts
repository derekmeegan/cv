import {
  type Did,
  endOf,
  type Entry,
  fold,
  isAfter,
  newId,
  type Op,
  recent,
  timeOf,
  type Word,
} from "./log";
import { isMark } from "./lexicon";
import type { Token } from "./mind";
import { settle } from "./settle";
import { HAPPENED, Rambler, wordsOf, write } from "./voice";

/**
 * Keeps the stream going. The words are written a little before they are
 * said, so that everybody has them in time to see each one at one moment.
 * It only writes when somebody is looking (see `Watching`): with nobody
 * there the stream stops, and goes on from there when somebody comes.
 */

/** Where the list is kept: in Redis, or in memory. */
export interface Log {
  /** All that is recent, oldest first. */
  read(): Promise<Entry[]>;
  add(op: Op): Promise<void>;
  /** So that only one at a time writes. Null if somebody else is. */
  lock(): Promise<(() => Promise<void>) | null>;
}

/** Asks Claude for the next passage. */
export type Ask = (soFar: string, done: string[]) => Promise<string>;

/**
 * Somebody who touches things now and then, or a page left open, or one that
 * has been stopped.
 */
export type Watching = "here" | "idle" | "still";

/** How little may be left to say before more is written, in milliseconds. */
const LEFT = { here: 14_000, idle: 9000 };
/** A change is taken up at most this often, */
const HEED_MS = 8000;
/** and no sooner than this after it is noticed, since writing takes a while. */
const NOTICE_MS = 4000;
/** How far past that it may go to finish a phrase. */
const FINISH_MS = 3000;
/** How long to go without Claude after it could not be reached. */
const SULK_MS = 60_000;

interface Plan {
  /** What has been, or will have been, said by then. */
  soFar: Token[];
  did: Did[];
  upto: string;
}

function plan(entries: Entry[], now: number, who: Watching): Plan | null {
  const tokens = fold(entries.map(([, op]) => op));
  const said = entries.findLast(([, op]) => op.k === "say");
  const upto = entries[entries.length - 1]?.[0] ?? "0-0";
  // Something has to be there, even for somebody who has stopped it.
  if (!said) return { soFar: tokens, did: [], upto };
  if (who === "still") return null;

  const heard = said[1].k === "say" ? said[1].upto : "0-0";
  const undone = new Set(
    entries.map(([, op]) => (op.k === "undo" ? op.of : "")),
  );
  const did = entries.flatMap(([at, op]) =>
    "did" in op && op.did && isAfter(at, heard) && !undone.has(op.id)
      ? [op.did]
      : [],
  );
  const last = tokens[tokens.length - 1];
  const end = last ? endOf(last) : 0;
  if (did.length && end > now && now - timeOf(said[0]) > HEED_MS) {
    let i = tokens.findIndex((t) => endOf(t) >= now + NOTICE_MS);
    if (i >= 0) {
      const mark = tokens.findIndex((t, j) => j >= i && isMark(t.text));
      if (mark >= 0 && tokens[mark].at < now + NOTICE_MS + FINISH_MS) i = mark;
      return { soFar: tokens.slice(0, i + 1), did: did.slice(-4), upto };
    }
  }
  if (end - now > LEFT[who]) return null;
  return { soFar: tokens, did: did.slice(-4), upto };
}

export class Teller {
  private rambler = new Rambler();
  private sulkUntil = 0;

  constructor(
    private log: Log,
    private ask: Ask | null,
  ) {}

  /** Whether there is anything to write yet. */
  isDue(entries: Entry[], who: Watching) {
    return plan(entries, Date.now(), who) !== null;
  }

  /** Writes the next passage, if one is due and nobody else is at it. */
  async tell(who: Watching) {
    const done = await this.log.lock();
    if (!done) return;
    try {
      // Somebody may have written it a moment ago.
      const due = plan(await this.log.read(), Date.now(), who);
      if (!due) return;
      const words = await this.words(due, who);
      if (words.length) await this.say(due, words);
    } finally {
      await done();
    }
  }

  private async words({ soFar, did }: Plan, who: Watching): Promise<Word[]> {
    const spoken = soFar.filter((t) => t.weight > 0).map((t) => t.text);
    // Claude is for people, not for a page that was left open.
    if (this.ask && who !== "idle" && Date.now() > this.sulkUntil) {
      try {
        const done = did.map(([kind, it]) => HAPPENED[kind](it));
        const said = wordsOf(await this.ask(write(spoken.slice(-300)), done));
        if (said.length) return said.slice(0, 200).map((text) => ({ text }));
      } catch (error) {
        console.warn("Going on without Claude:", error);
      }
      this.sulkUntil = Date.now() + SULK_MS;
    }
    const last = did[did.length - 1];
    if (last) this.rambler.answer(...last);
    const words: Word[] = [];
    while (words.length < 45)
      words.push(
        ...this.rambler.next([...spoken, ...words.map((w) => w.text)]),
      );
    return words;
  }

  private async say({ soFar, upto }: Plan, words: Word[]) {
    // Things have gone on in the meantime.
    const tokens = fold((await this.log.read()).map(([, op]) => op));
    const soon = Date.now() + 500;
    const meant = soFar[soFar.length - 1];
    let at = meant && tokens.some((t) => t.id === meant.id) ? endOf(meant) : 0;
    if (at < soon) {
      const last = tokens.findLast((t) => t.at <= soon);
      at = Math.max(soon, last ? endOf(last) : 0);
      // It was to follow on from something else, so it starts afresh.
      if (last && last.id !== meant?.id && !isMark(last.text))
        words = [{ text: "." }, ...words];
    }
    const before = tokens.filter((t) => t.at < at);
    await this.log.add({
      ...{ k: "say", id: newId(), at, upto },
      words: settle(before, words),
    });
  }
}

/** A stream that is kept in memory: for one server, or for one page. */
export class MemoryLog implements Log {
  private entries: Entry[] = [];
  private busy = false;

  async read() {
    return this.entries;
  }

  async add(op: Op) {
    const last = this.entries[this.entries.length - 1]?.[0] ?? "0-0";
    const now = Date.now();
    const same = timeOf(last) >= now;
    const at = same
      ? `${timeOf(last)}-${Number(last.split("-")[1]) + 1}`
      : `${now}-0`;
    this.entries = recent([...this.entries, [at, op]]);
  }

  async lock() {
    if (this.busy) return null;
    this.busy = true;
    return async () => void (this.busy = false);
  }
}
