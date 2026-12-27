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

/**
 * Says one thing after another, each because of something in the last few. It
 * is told what has been said so far, as it reads now, so with every change
 * made to it by hand. It is who speaks when Claude cannot be reached.
 */
export class Rambler {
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

  /** Another way to have said a phrase. */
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

/** What Claude is told when something has been done by hand. */
export const HAPPENED: Record<Answer, (it: string) => string> = {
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
