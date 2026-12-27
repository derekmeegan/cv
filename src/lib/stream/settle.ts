import { bare, isMark, isThing, type Motif } from "./lexicon";
import { keyOf, REACH, type Spot, type Token } from "./mind";
import type { Word } from "./log";
import { MODELS, type Model } from "./things";

/**
 * Where in the picture each new thing goes. It is settled once, when the word
 * is said, and written on the word, so that everybody has it in one place.
 */

/** Only roughly how wide the picture is for its height: they all differ. */
const ASPECT = 1.15;
/** Things last mentioned longer ago than this no longer need the room. */
const FADED = 45;

const LETTERING: Pick<Model, "size" | "wide" | "stands" | "spots"> = {
  size: 0.16,
  wide: 1.5,
  stands: false,
  spots: [
    [0.5, 0.44],
    [0.4, 0.7],
    [0.6, 0.24],
  ],
};

/** Its model, or null for a place or a weather, which is everywhere. */
const modelOf = (key: string) =>
  key.startsWith("word:")
    ? LETTERING
    : isThing(key as Motif)
      ? (MODELS[key as keyof typeof MODELS] ?? null)
      : null;

const reach = (m: typeof LETTERING) => (m.size * (1 + Math.min(m.wide, 2))) / 4;
const middle = (y: number, m: typeof LETTERING) =>
  y - (m.stands ? m.size / 2 : 0);

/** Of the places a thing likes, on either side, the one with most room. */
function spot(key: string, others: Map<string, Spot>): Spot {
  const mine = modelOf(key)!;
  let best: Spot = { x: 0.5, y: 0.5 };
  let most = -Infinity;
  for (const [sx, y] of mine.spots)
    for (const side of [sx, 1 - sx]) {
      const x = side + (Math.random() - 0.5) * 0.06;
      let room = 1.4 + Math.random() * 0.3;
      for (const [other, at] of others) {
        const its = modelOf(other)!;
        const apart = Math.hypot(
          (at.x - x) * ASPECT,
          middle(at.y, its) - middle(y, mine),
        );
        room = Math.min(room, apart / (reach(mine) + reach(its)));
      }
      if (room > most) [most, best] = [room, { x, y }];
    }
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return { x: round(best.x), y: round(best.y) };
}

/** Gives every word that brings in a thing a home, after what came before. */
export function settle(before: Token[], words: Word[]): Word[] {
  const there = new Map<string, { at: Spot; n: number }>();
  let n = 0;
  const seen = (word: Token | Word) => {
    if (isMark(word.text) || !bare(word.text)) return null;
    n++;
    const key = keyOf(word);
    return key && modelOf(key) ? key : null;
  };
  for (const token of before.slice(-REACH - 40)) {
    const key = seen(token);
    const at = token.place ?? token.home;
    // Where somebody put it goes for the mentions of it that come after.
    if (key && at && token.weight > 0) there.set(key, { at, n });
  }
  return words.map((word) => {
    const key = seen(word);
    if (!key) return word;
    const was = there.get(key);
    const others = new Map(
      [...there]
        .filter(([other, o]) => other !== key && n - o.n < FADED)
        .map(([other, o]) => [other, o.at]),
    );
    const home =
      word.home ?? (was && n - was.n < REACH ? was.at : spot(key, others));
    there.set(key, { at: word.place ?? home, n });
    return { ...word, home };
  });
}
