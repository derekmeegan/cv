import { redis, redisOpen } from "../redis";
import { type Entry, isAfter, type Op, recent } from "./log";
import { Host } from "./host";
import { type Log, MemoryLog } from "./teller";
import { ask, fit, open, OURS } from "./writer";

/** The one stream, on the server. It is a Redis stream, as it happens. */
const LIST = `${OURS}:list`;
const LOCK = `${OURS}:lock`;
/** Longer than a passage can take to write, if whoever had it is gone. */
const LOCK_MS = 45_000;
/** How long before all of it is read again, in case it was thrown away. */
const AFRESH_MS = 60_000;

/** So that most reads are only of what is new. */
class RedisLog implements Log {
  private known: Entry[] = [];
  private fresh = 0;

  async read() {
    const now = Date.now();
    const afresh = now - this.fresh > AFRESH_MS;
    const last = this.known[this.known.length - 1]?.[0];
    const [found] = await redis([
      ["XRANGE", LIST, afresh || !last ? "-" : `(${last}`, "+"],
    ]);
    const entries = (found as [string, string[]][]).map(
      ([at, [, op]]): Entry => [at, JSON.parse(op)],
    );
    if (afresh) {
      this.known = entries;
      this.fresh = now;
    } else {
      // Somebody else may have read the same ones in the meantime.
      const end = this.known[this.known.length - 1]?.[0];
      this.known = [
        ...this.known,
        ...entries.filter(([at]) => !end || isAfter(at, end)),
      ];
    }
    return (this.known = recent(this.known));
  }

  async add(op: Op) {
    const add = ["XADD", LIST, "*", "op", JSON.stringify(op)];
    const first = op.k === "say" && this.known[0]?.[0];
    await redis(first ? [add, ["XTRIM", LIST, "MINID", first]] : [add]);
  }

  async lock() {
    const [got] = await redis([["SET", LOCK, 1, "NX", "PX", LOCK_MS]]);
    if (!got) return null;
    return async () => void (await redis([["DEL", LOCK]]));
  }
}

/**
 * Null where every server would have a stream of its own: on Vercel, with no
 * database. Then each page has its own instead, which is at least steady.
 */
const make = () =>
  redisOpen || !process.env.VERCEL
    ? new Host(
        redisOpen ? new RedisLog() : new MemoryLog(),
        open ? ask : null,
        fit,
      )
    : null;

// (In development each change to the code would begin it again.)
const all = globalThis as { theStream?: Host | null };
export const host = (all.theStream ??= make());
