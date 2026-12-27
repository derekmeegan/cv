import { ANSWERS, THOUGHTS, type Answer } from "./fragments";
import { bare, isMark, motifOf, type Motif } from "./lexicon";

/** A word on its way into the stream. */
export interface Said {
  text: string;
  /** What else it could have been. */
  turns?: string[];
  /** It answers something that was done by hand. */
  hand?: boolean;
}

/**
 * Whatever writes the stream. It is told what has been said so far, as it
 * reads now (so with every change made to it by hand), and gives the next
 * few words. A model can take the place of `Rambler` by doing the same.
 */
export interface Voice {
  next(soFar: string[]): Said[];
  /** Another way to have said a phrase. */
  instead(phrase: string[], soFar: string[]): Said[];
  answer(kind: Answer, it: string): void;
}

const pick = <T>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)];

/** One line of fragments.ts, with its choices made. */
function speak(line: string, hand = false): Said[] {
  // A choice can be of several words, so split on spaces outside braces.
  const parts = line.match(/(?:\{[^}]*\}|[^\s{])+/g) ?? [];
  const made = new Map<string, string>();
  return parts.flatMap((part) => {
    const choice = /^(.*)\{([^}]*)\}(.*)$/.exec(part);
    if (!choice) return [{ text: part, hand }];
    const options = [...new Set(choice[2].split("|"))];
    const chosen = made.get(choice[2]) ?? pick(options);
    made.set(choice[2], chosen);
    const words = (choice[1] + chosen + choice[3]).split(" ");
    if (words.length > 1) return words.map((text) => ({ text, hand }));
    const others = options.filter((o) => o !== chosen && !o.includes(" "));
    return [{ text: words[0], turns: others, hand }];
  });
}

const thoughts = THOUGHTS.map((line) => {
  const about = new Set<Motif>();
  for (const word of line.split(/[^\p{L}']+/u)) {
    const motif = motifOf(word);
    if (motif) about.add(motif);
  }
  return { line, about };
});

/** Says one thing after another, each because of something in the last few. */
export class Rambler implements Voice {
  private used: number[] = [];
  private owed: Said[][] = [];
  private sinceStop = 0;

  answer(kind: Answer, it: string) {
    const line = pick(ANSWERS[kind]).replaceAll("{it}", bare(it) || it);
    // Only the latest thing done is worth remarking on.
    this.owed = [speak(line, true)];
  }

  next(soFar: string[]): Said[] {
    const said = this.owed.shift() ?? speak(this.think(soFar));
    const last = soFar[soFar.length - 1];
    if (last === undefined) {
      this.sinceStop = 1;
      return said;
    }
    if (/[.?!]$/.test(last)) {
      this.sinceStop = 1;
      return said;
    }
    return [...this.join(said), ...said];
  }

  instead(phrase: string[], soFar: string[]): Said[] {
    return speak(this.think([...soFar, ...phrase]));
  }

  /** How one thought gets to the next: a comma, a stop, or a "because". */
  private join(said: Said[]): Said[] {
    const starts = bare(said[0].text);
    const joined = /^(and|so|what|who|if|listen|no|now)$/.test(starts);
    this.sinceStop++;
    if (this.sinceStop > 2 && Math.random() < 0.3 + this.sinceStop * 0.12) {
      this.sinceStop = 1;
      return [{ text: "." }];
    }
    if (joined || Math.random() < 0.4) return [{ text: "," }];
    const word = pick(["and", "and", "and", "but", "because", "so", "or"]);
    const turns = ["and", "but", "because", "so", "or", "until"].filter(
      (w) => w !== word,
    );
    return word === "and" && Math.random() < 0.5
      ? [{ text: word, turns }]
      : [{ text: "," }, { text: word, turns }];
  }

  /** The thought with most to do with what was just said, more or less. */
  private think(soFar: string[]): string {
    const on = new Map<Motif, number>();
    soFar.slice(-26).forEach((word, i, recent) => {
      const motif = motifOf(word);
      if (motif) on.set(motif, (i + 1) / recent.length);
    });
    let best = 0;
    let bestScore = -Infinity;
    thoughts.forEach(({ about }, i) => {
      if (this.used.includes(i)) return;
      let score = Math.random() * 1.5;
      for (const motif of about) score += (on.get(motif) ?? 0) * 0.8;
      if (score > bestScore) [best, bestScore] = [i, score];
    });
    this.used.push(best);
    if (this.used.length > thoughts.length * 0.8) this.used.shift();
    return thoughts[best].line;
  }
}

/* --- Claude ---------------------------------------------------------------- */

/** What Claude is told when something has been done by hand. */
const HAPPENED: Record<Answer, (it: string) => string> = {
  up: (it) => `"${it}" was lifted higher.`,
  down: (it) => `"${it}" was pulled down lower.`,
  left: (it) => `"${it}" was moved to the left.`,
  right: (it) => `"${it}" was moved to the right.`,
  grow: (it) => `"${it}" was made much bigger.`,
  shrink: (it) => `"${it}" was made smaller.`,
  erase: (it) => `"${it}" was rubbed out.`,
  place: (it) => `"${it}" was put into the world out of nowhere.`,
  smear: () => "Everything was smeared sideways, as if by a sleeve or a wind.",
  change: (it) => `What was said before was changed to "${it}".`,
};

/** Gets the next passage from Claude, a piece at a time. */
export type Ask = (
  soFar: string,
  done: string[],
  signal: AbortSignal,
  hear: (piece: string) => void,
) => Promise<void>;

/** By way of the server, which is how the site does it (see writer.ts). */
export const askServer: Ask = async (soFar, done, signal, hear) => {
  const answer = await fetch("/api/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ soFar, done }),
    signal,
  });
  if (!answer.ok || !answer.body) throw new Error(`${answer.status}`);
  const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { done: over, value } = await reader.read();
    if (over) return;
    hear(value);
  }
};

/** Words kept ready, so that there is never a wait between passages. */
const READY = 26;
/** How long to go without Claude after it could not be reached. */
const SULK_MS = 60_000;
/** How long a silence can be before it is filled some other way. */
const SILENCE_MS = 6000;
/** With nobody touching anything for this long, nobody may be there. */
const ALONE_MS = 10 * 60_000;

/**
 * Claude. When it cannot be reached, or is slow, or nobody seems to be there
 * to read it, the rambler carries on by itself.
 */
export class Claude implements Voice {
  private alone = new Rambler();
  private ready: string[] = [];
  private done: string[] = [];
  private asking: AbortController | null = null;
  private asked = 0;
  /** The rambler has spoken since, so the answer starts afresh. */
  private late = false;
  private sulkUntil = 0;
  private stirred = Date.now();

  constructor(private from: Ask = askServer) {}

  /** Somebody is there. */
  stir() {
    this.stirred = Date.now();
  }

  answer(kind: Answer, it: string) {
    this.done.push(HAPPENED[kind](it.slice(0, 120)));
    this.alone.answer(kind, it);
    this.forget();
  }

  /** Drops what it was about to say, because it no longer follows. */
  forget() {
    this.asking?.abort();
    this.asking = null;
    this.ready = [];
  }

  instead(phrase: string[], soFar: string[]) {
    return this.alone.instead(phrase, soFar);
  }

  next(soFar: string[]): Said[] {
    const now = Date.now();
    const away = now < this.sulkUntil || now - this.stirred > ALONE_MS;
    if (!this.asking && !away && this.ready.length < READY)
      void this.ask([...soFar, ...this.ready]);

    // One breath at a time: up to and with the next mark.
    const stop = this.ready.findIndex((w, i) => i > 0 && isMark(w));
    if (stop > 0 || (!this.asking && this.ready.length)) {
      const count = stop > 0 ? stop + 1 : this.ready.length;
      return this.ready.splice(0, count).map((text) => ({ text }));
    }
    if (this.asking) {
      if (this.ready.length || now - this.asked < SILENCE_MS) return [];
      this.late = true;
    }
    return this.alone.next(soFar);
  }

  private async ask(soFar: string[]) {
    const asking = (this.asking = new AbortController());
    const done = [...this.done];
    this.asked = Date.now();
    this.late = false;
    let rest = "";
    let any = false;
    const take = (until: number) => {
      const words = wordsOf(rest.slice(0, until));
      rest = rest.slice(until);
      if (!words.length) return;
      if (!any && this.late) this.ready.push(".");
      any = true;
      this.ready.push(...words);
    };
    try {
      await this.from(
        write(soFar.slice(-300)),
        done,
        asking.signal,
        (piece) => {
          if (asking.signal.aborted) return;
          rest += piece;
          // The last word may still be on its way.
          take(rest.search(/\S*$/));
        },
      );
      if (asking.signal.aborted) return;
      take(rest.length);
      if (!any) throw new Error("It had nothing to say");
      this.done = this.done.filter((line) => !done.includes(line));
    } catch {
      if (!asking.signal.aborted) this.sulkUntil = Date.now() + SULK_MS;
    } finally {
      if (this.asking === asking) this.asking = null;
    }
  }
}

/** Text, as the words and marks it is made of. */
export function wordsOf(text: string): string[] {
  return (
    text
      .replace(/\s*[–—]+\s*/g, ", ")
      .match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*|[.,;:?!]+/gu) ?? []
  );
}

/** And back again. */
export const write = (words: string[]) =>
  words.reduce((all, w) => all + (isMark(w) || !all ? w : ` ${w}`), "");
