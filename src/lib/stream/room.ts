import { type Entry, fold, isAfter, type Op, recent } from "./log";
import { Host, type News, No } from "./host";
import type { Token } from "./mind";
import { type Ask, MemoryLog, type Watching } from "./teller";

/**
 * This page's side of the stream: the list as far as it has got here, and
 * what was done on this page that has not got there yet.
 */
export interface Way {
  news(since: string, who: Watching): Promise<News>;
  act(op: Op, since: string): Promise<News>;
}

const NOS: Record<number, No["why"]> = {
  ...{ 400: "bad", 409: "gone", 410: "late", 422: "unfit", 429: "full" },
};
const REMARKS: Record<No["why"], string> = {
  bad: "That did not get through.",
  gone: "Somebody else got to that word first.",
  late: "That was too long ago to change now.",
  unfit: "Not that, please. Everybody sees this.",
  full: "That is a lot at once. Give it a few minutes.",
};

async function heard(answer: Response): Promise<News> {
  const why = NOS[answer.status];
  if (why) throw new No(why);
  if (!answer.ok) throw new Error(`${answer.status}`);
  return answer.json();
}

/** To the server, where everybody is. */
export const together: Way = {
  news: async (since, who) =>
    heard(await fetch(`/api/stream?since=${since}&who=${who}`)),
  act: async (op, since) =>
    heard(
      await fetch("/api/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, since }),
      }),
    ),
};

/** To nobody: a stream of this page's own, for when there is no server. */
export function alone(ask: Ask | null = null): Way {
  const host = new Host(new MemoryLog(), ask, async () => true);
  const now = async (going: ReturnType<Host["news"]>) => {
    const { news, next } = await going;
    void next?.();
    return news;
  };
  return {
    news: (since, who) => now(host.news(since, who)),
    act: (op, since) => now(host.act(op, since)),
  };
}

/** How often to ask what is new, in milliseconds. */
const OFTEN = 1500;
const SELDOM = 5000;
const SOON = 500;
/** With nothing touched for this long, it is only a page left open. */
const IDLE_MS = 30 * 60_000;
/** How long something may take to get there before it is given up. */
const TRIES = 3;

export class Room {
  /** Still being done, so nobody else has it yet. */
  doing: Op | null = null;
  playing = true;
  /** The page has a stream to itself. */
  byItself: boolean;

  private entries: Entry[] = [];
  private pending: Op[] = [];
  private sending = false;
  private ahead = -Infinity;
  private touched = Date.now();
  private timer = 0;
  private asking = false;
  private closed = false;

  constructor(
    private way: Way,
    /** Called with what others have done, or null for anything else. */
    private onNews: (theirs: Op[]) => void,
    private onNo: (why: string) => void,
  ) {
    this.byItself = way !== together;
    document.addEventListener("visibilitychange", this.soon);
    this.soon();
  }

  close() {
    this.closed = true;
    window.clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.soon);
  }

  /** Everybody's clock, or very nearly. */
  now() {
    return Date.now() + (this.ahead === -Infinity ? 0 : this.ahead);
  }

  /** All the words, with those that are still to come. */
  words(): Token[] {
    return fold([
      ...this.entries.map(([, op]) => op),
      ...this.pending,
      ...(this.doing ? [this.doing] : []),
    ]);
  }

  get log() {
    return this.entries;
  }

  /** Somebody is there. */
  stir() {
    const was = this.who();
    this.touched = Date.now();
    if (was === "idle") this.soon();
  }

  do(op: Op) {
    this.pending.push(op);
    void this.send();
  }

  /** Asks now, and not when it would have. */
  soon = () => {
    window.clearTimeout(this.timer);
    if (!this.closed && !document.hidden)
      this.timer = window.setTimeout(this.ask, 0);
  };

  private who(): Watching {
    if (!this.playing) return "still";
    return Date.now() - this.touched > IDLE_MS ? "idle" : "here";
  }

  private failed = 0;
  private ask = async () => {
    if (this.asking) return;
    this.asking = true;
    const who = this.who();
    try {
      this.hear(await this.way.news(this.since(), who));
      this.failed = 0;
    } catch (error) {
      this.failed++;
      if (!this.entries.length && this.failed > 1 && !this.byItself) {
        console.warn("The stream could not be reached:", error);
        this.way = alone();
        this.byItself = true;
        this.failed = 0;
      }
    }
    this.asking = false;
    if (this.closed || document.hidden) return;
    window.clearTimeout(this.timer);
    // With nothing to show yet, there is no time to lose.
    const often = this.entries.length ? OFTEN : SOON;
    this.timer = window.setTimeout(
      this.ask,
      who === "here" || often === SOON
        ? often * Math.min(8, 1 + this.failed)
        : SELDOM,
    );
  };

  private since() {
    return this.entries[this.entries.length - 1]?.[0] ?? "0-0";
  }

  private hear({ now, entries }: News) {
    // An answer can only be late, so the furthest ahead is the nearest.
    this.ahead = Math.max(this.ahead, now - Date.now());
    const last = this.since();
    const fresh = entries.filter(([at]) => isAfter(at, last));
    if (!fresh.length || this.closed) return;
    const first = !this.entries.length;
    this.entries = recent([...this.entries, ...fresh]);
    const mine = new Set(this.pending.map((op) => op.id));
    const known = new Set(fresh.map(([, op]) => op.id));
    this.pending = this.pending.filter((op) => !known.has(op.id));
    this.onNews(
      first
        ? []
        : fresh.flatMap(([, op]) =>
            op.k === "say" || mine.has(op.id) ? [] : [op],
          ),
    );
  }

  /** One after another, in the order they were done. */
  private async send() {
    if (this.sending) return;
    this.sending = true;
    for (let tries = 0; this.pending.length && !this.closed; ) {
      const [op] = this.pending;
      try {
        this.hear(await this.way.act(op, this.since()));
        this.pending = this.pending.filter((o) => o !== op);
        tries = 0;
      } catch (error) {
        const why = error instanceof No ? error.why : null;
        if (!why && ++tries < TRIES) {
          await new Promise((done) => setTimeout(done, 800 * tries));
          continue;
        }
        tries = 0;
        this.pending = this.pending.filter((o) => o !== op);
        this.onNews([]);
        this.onNo(REMARKS[why ?? "bad"]);
      }
    }
    this.sending = false;
  }
}
