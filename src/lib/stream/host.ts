import { type Answer, ANSWERS } from "./fragments";
import { bare } from "./lexicon";
import {
  type Did,
  type Entry,
  fold,
  isAfter,
  type Op,
  timeOf,
  type Word,
} from "./log";
import { HEAVIEST, type Spot, type Token } from "./mind";
import { type Ask, type Log, Teller, type Watching } from "./teller";
import { wordsOf, write } from "./voice";

/**
 * Has the stream, tells people what is new in it, and lets them change it.
 * The server is one of these. A page that cannot reach the server is its own.
 */
export interface News {
  /** What time it is, for everybody. */
  now: number;
  entries: Entry[];
}

/** Says whether something typed can be shown to everybody. */
export type Screen = (typed: string, around: string) => Promise<boolean>;

/** The most that is kept between two passages, however busy it gets. */
const FULL = 3000;
/** How far back the stream can be taken up again, in milliseconds. */
export const BACK_MS = 120_000;
const LONGEST = 60;

/** Why something was not done. */
export class No extends Error {
  constructor(readonly why: "bad" | "unfit" | "full") {
    super(why);
  }
}

export class Host {
  private teller: Teller;

  constructor(
    private log: Log,
    ask: Ask | null,
    private screen: Screen,
  ) {
    this.teller = new Teller(log, ask);
  }

  /** What is new, and whatever has to be done next, if anything has. */
  async news(since: string, who: Watching) {
    const entries = await this.log.read();
    const news: News = {
      now: Date.now(),
      entries: entries.filter(([at]) => isAfter(at, since)),
    };
    const due = this.teller.isDue(entries, who);
    return { news, next: due ? () => this.teller.tell(who) : null };
  }

  async act(given: unknown, since: string) {
    const entries = await this.log.read();
    if (entries.length > FULL) throw new No("full");
    const op = checked(given, entries);
    // (Sent twice, because the first answer was lost.)
    if (!entries.some(([, { id }]) => id === op.id)) {
      const typed = typedIn(op);
      if (typed) {
        const all = fold([...entries.map(([, o]) => o), op]);
        const mine = (t: Token) =>
          t.id.startsWith(`${op.id}.`) ||
          (op.k === "set" && Object.hasOwn(op.words, t.id));
        const at = all.findIndex(mine);
        const around = all
          .slice(Math.max(0, at - 12), at + LONGEST + 12)
          .filter((t) => t.weight > 0);
        if (!(await this.screen(typed, write(around.map((t) => t.text)))))
          throw new No("unfit");
      }
      await this.log.add(op);
    }
    return this.news(since, "here");
  }
}

const typedIn = (op: Op) =>
  op.k === "swap" || op.k === "put" || op.k === "set"
    ? Object.values(op.words)
        .map((w) => w.text ?? "")
        .filter(Boolean)
        .join(" ")
    : "";

/* --- nothing is taken on trust ---------------------------------------------------- */

type Loose = Record<string, unknown>;
const bad = () => new No("bad");
const loose = (v: unknown): Loose => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw bad();
  return v as Loose;
};
const wordId = (v: unknown) => {
  if (typeof v !== "string" || !/^[a-z0-9]{8}\.[a-z0-9]{1,4}$/.test(v))
    throw bad();
  return v;
};
const within = (v: unknown, lo: number, hi: number) => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw bad();
  return Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000;
};
const spot = (v: unknown): Spot => {
  const { x, y } = loose(v);
  return { x: within(x, 0, 1), y: within(y, 0, 1) };
};

function word(v: unknown): Partial<Word> {
  const { text, weight, typed, place, home } = loose(v);
  const out: Partial<Word> = { hand: true };
  if (text !== undefined) {
    const one = typeof text === "string" ? wordsOf(text) : [];
    if (one.length !== 1 || one[0].length > 40) throw bad();
    out.text = one[0];
  }
  if (weight !== undefined) out.weight = within(weight, 0, HEAVIEST);
  if (typed !== undefined) out.typed = typed === true;
  if (place !== undefined) out.place = spot(place);
  if (home !== undefined) out.home = spot(home);
  // Being weighed or moved does not make it somebody else's word.
  if (!out.text) delete out.hand;
  return out;
}
const words = (v: unknown): Word[] => {
  if (!Array.isArray(v) || !v.length || v.length > LONGEST) throw bad();
  return v.map((one) => {
    const { text, ...rest } = word(one);
    if (!text) throw bad();
    return { text, ...rest };
  });
};

function checked(given: unknown, entries: Entry[]): Op {
  const op = loose(given);
  const { id } = op;
  if (typeof id !== "string" || !/^[a-z0-9]{8}$/.test(id)) throw bad();
  const did = () => {
    if (op.did === undefined) return {};
    if (!Array.isArray(op.did)) throw bad();
    const [kind, it] = op.did;
    if (typeof kind !== "string" || !Object.hasOwn(ANSWERS, kind)) throw bad();
    // Claude hears of it, so it has to be something that was really there.
    const known = new Set([
      ...fold(entries.map(([, o]) => o)).map((t) => bare(t.text)),
      ...wordsOf(typedIn(op as Op)).map(bare),
    ]);
    const said = wordsOf(String(it ?? "").slice(0, 200)).filter((w) =>
      known.has(bare(w)),
    );
    return { did: [kind as Answer, write(said)] as Did };
  };
  switch (op.k) {
    case "set": {
      const all = Object.entries(loose(op.words));
      if (!all.length || all.length > 150) throw bad();
      const set = Object.fromEntries(
        all.map(([at, one]) => [wordId(at), word(one)]),
      );
      return { k: "set", id, words: set, ...did() };
    }
    case "swap":
      return {
        ...{ k: "swap", id, from: wordId(op.from), to: wordId(op.to) },
        ...{ words: words(op.words), ...did() },
      };
    case "put": {
      const now = Date.now();
      const at = within(op.at, now - 5000, now);
      return { k: "put", id, at, words: words(op.words), ...did() };
    }
    case "cut": {
      const after = wordId(op.after);
      const from = fold(entries.map(([, o]) => o)).find((t) => t.id === after);
      if (!from || !canGoBackTo(from, entries)) throw bad();
      return { k: "cut", id, after };
    }
    case "undo": {
      const of = entries.find(([, o]) => o.id === op.of)?.[1];
      if (!of || of.k === "say" || of.k === "undo") throw bad();
      return { k: "undo", id, of: of.id };
    }
    case "smear": {
      if (!Array.isArray(op.rubs) || !op.rubs.length || op.rubs.length > 160)
        throw bad();
      const rubs = op.rubs.map((v) => within(v, -1, 1));
      return { k: "smear", id, rubs, ...did() };
    }
  }
  throw bad();
}

/**
 * Taking the stream up again from an old word would lose everybody all that
 * came after it, so only the last of it can be. The stream may have been
 * asleep, so it is counted from when there was last anything written.
 */
export function canGoBackTo(token: Token, entries: Entry[]) {
  const said = entries.findLast(([, op]) => op.k === "say");
  return !!said && token.at > timeOf(said[0]) - BACK_MS;
}
