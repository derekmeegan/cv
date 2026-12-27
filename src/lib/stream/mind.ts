import { bare, isMark, isThing, moodOf, motifOf, type Motif } from "./lexicon";

/**
 * The stream itself, and what it adds up to.
 *
 * Everything there is to know is kept on the words: how much each one weighs,
 * and where the thing it paints was put, if somebody moved it. The picture is
 * worked out from them (`sceneAt`), so a change to a word is a change to the
 * picture, a change to the picture is written down as a change to a word, and
 * scrolling back to an old word brings back the picture it was in.
 */
export interface Token {
  id: string;
  text: string;
  turns: string[];
  /** Words that were said in one breath share one. */
  phrase: string;
  /** 1 as it was said, more if made to matter, 0 if struck out. */
  weight: number;
  /** It came of a hand, not of the stream. */
  hand: boolean;
  /** Typed in by a person: painted as lettering if it is no known thing. */
  typed: boolean;
  /** When it is said, in milliseconds, by the stream's own clock. */
  at: number;
  /** Where its thing was put, as parts of the picture's width and height. */
  place?: Spot;
  /** Where its thing is if nobody has put it anywhere (see settle.ts). */
  home?: Spot;
}

export interface Spot {
  x: number;
  y: number;
}

export const HEAVIEST = 3;

/* --- how much is held ------------------------------------------------------ */

export const GRIPS = ["letter", "word", "phrase", "sentence"] as const;
export type Grip = (typeof GRIPS)[number];

/** The first and last word of whatever is held at `at`. */
export function span(tokens: Token[], at: number, grip: Grip) {
  let from = at;
  let to = at;
  if (grip === "phrase") {
    const same = (i: number) =>
      tokens[i]?.phrase === tokens[at].phrase && !isMark(tokens[i].text);
    while (same(from - 1)) from--;
    while (same(to + 1)) to++;
  } else if (grip === "sentence") {
    const stops = (i: number) => /[.?!]$/.test(tokens[i].text);
    while (from > 0 && !stops(from - 1)) from--;
    while (to < tokens.length - 1 && !stops(to)) to++;
  }
  return { from, to };
}

/* --- what the words add up to ---------------------------------------------- */

export interface Seen {
  /** Its motif, or for lettering "word:" and the word. */
  key: string;
  motif?: Motif;
  /** The word that put it there. */
  id: string;
  text: string;
  /** 0 to about 1, more if it was made to matter. */
  strength: number;
  scale: number;
  place?: Spot;
  home?: Spot;
}

export interface Scene {
  seen: Seen[];
  /** How much of midnight, dawn, noon and dusk there is. */
  hours: [number, number, number, number];
  storm: number;
  tint: { rgb: [number, number, number]; amount: number };
}

const PLACES_AT_ONCE = 3;
const THINGS_AT_ONCE = 6;
const LETTERINGS_AT_ONCE = 2;
/** How many words back the picture reaches. */
export const REACH = 110;
const SMALL_WORDS =
  /^(the|a|an|and|or|but|so|of|to|in|on|at|it|is|was|be|i|you|he|she|we|they|not|no|by|for|with|as|if|that|this)$/;

/** What a word puts in the picture: a motif, or itself, or nothing. */
export function keyOf(word: { text: string; typed?: boolean }) {
  const motif = motifOf(word.text);
  if (motif) return motif;
  const lettering =
    word.typed && !moodOf(word.text) && !SMALL_WORDS.test(bare(word.text));
  return lettering ? `word:${bare(word.text)}` : null;
}

export function sceneAt(tokens: Token[], at: number): Scene {
  const seen = new Map<string, Seen>();
  const hours: Scene["hours"] = [0.05, 0.1, 0.35, 0.1];
  let storm = 0;
  let stormOf = 0.6;
  const tint = [0, 0, 0];
  let tinted = 0;

  let age = 0;
  for (let i = at; i >= 0 && age < REACH; i--) {
    const { id, text, weight, place, home } = tokens[i];
    if (isMark(text)) continue;
    age++;
    const motif = motifOf(text);
    const key = keyOf(tokens[i]);
    if (key) {
      const lasts = motif && isThing(motif) ? 26 : 38;
      const strength = weight * Math.exp(-age / lasts);
      const already = seen.get(key);
      if (!already) {
        const scale = Math.max(0.4, weight) ** 0.75;
        seen.set(key, {
          ...{ key, motif, id, text, strength, scale },
          ...{ place, home },
        });
      } else {
        already.place ??= place;
        already.home ??= home;
        if (strength > already.strength)
          Object.assign(already, {
            id,
            text,
            strength,
            scale: Math.max(0.4, weight) ** 0.75,
          });
      }
    }

    const mood = moodOf(text);
    if (mood) {
      const pull = weight * Math.exp(-age / 16);
      if (mood.hour !== undefined) hours[mood.hour * 4] += pull;
      if (mood.storm !== undefined) {
        storm += mood.storm * pull;
        stormOf += pull;
      }
      if (mood.tint) {
        mood.tint.forEach((v, c) => (tint[c] += v * pull));
        tinted += pull;
      }
    }
  }

  const all = [...seen.values()]
    .filter((s) => s.strength > 0.12)
    .sort((a, b) => b.strength - a.strength);
  const isPlace = (s: Seen) => !!s.motif && !isThing(s.motif);
  const total = hours.reduce((a, b) => a + b, 0);
  return {
    seen: [
      ...all.filter(isPlace).slice(0, PLACES_AT_ONCE),
      ...all.filter((s) => s.motif && !isPlace(s)).slice(0, THINGS_AT_ONCE),
      ...all.filter((s) => !s.motif).slice(0, LETTERINGS_AT_ONCE),
    ],
    hours: hours.map((h) => h / total) as Scene["hours"],
    storm: storm / stormOf,
    tint: {
      rgb: tint.map((v) => (tinted ? v / tinted : 0)) as [
        number,
        number,
        number,
      ],
      amount: Math.min(0.55, tinted * 0.6),
    },
  };
}
