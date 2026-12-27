import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { FLEDGE_OPEN } from "@/constants/fledge";

import {
  HOUSE,
  initials,
  type Place,
  type Row,
  type Run,
  SHOWN,
} from "./board";
import { course } from "./course";

/**
 * Where the board is kept: a sorted set in Redis, spoken to over HTTP. It is
 * Upstash's, from the Storage tab in Vercel, which puts these in the
 * environment by itself. Without them there is no board.
 */
const PLACE = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
export const open = FLEDGE_OPEN && Boolean(PLACE && TOKEN);

/** (What is tried out in a preview stays there.) */
const OURS = `fledge:${process.env.VERCEL_ENV ?? "development"}`;
const SCORES = `${OURS}:scores`;
/** More than this many and the last of them are let go. */
const KEEP = 50_000;

/** All there is to catch. */
const LIGHTS = course(0, 0).motes.length;
/** It cannot be flown quicker than this; nor would anybody take longer. */
const QUICKEST = 70;
const SLOWEST = 1800;
/** How long a ticket is good for, and how late it may have come, in seconds. */
const GOOD = 6 * 60 * 60;
const LATE = 8;
/** How many may come from one place in ten minutes. */
const MANY = 20;

/** Three letters can still be the wrong three. */
const NOT_HERE = new Set(
  "ASS CNT COK CUM DIK FAG FCK FGT FUC FUK JEW KKK KYS NGA NGR NIG NZI PIS RAP SEX SHT SLT TIT".split(
    " ",
  ),
);

type Command = (string | number)[];

async function redis(commands: Command[]) {
  const answer = await fetch(`${PLACE}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!answer.ok) throw new Error(`The board said ${answer.status}`);
  const all = (await answer.json()) as { result?: unknown; error?: string }[];
  return all.map(({ result, error }) => {
    if (error) throw new Error(error);
    return result;
  });
}

/* --- one number for each, the bigger the better ----------------------------- */

/** By the lights, and then by who was quicker, to a tenth of a second. */
const TENTHS = 100_000;
const score = ({ lights, seconds }: Run) =>
  lights * TENTHS + (TENTHS - 1 - Math.round(seconds * 10));

/**
 * What is kept is "id:ABC", and its score; they come back one after another.
 * One is not kept, and always comes first.
 */
function read(flat: unknown): Row[] {
  const list = flat as string[];
  const rows: Row[] = [HOUSE];
  for (let i = 0; i < list.length; i += 2) {
    const n = Number(list[i + 1]);
    rows.push({
      name: list[i].split(":")[1],
      lights: Math.floor(n / TENTHS),
      seconds: (TENTHS - 1 - (n % TENTHS)) / 10,
    });
  }
  return rows;
}

const BEST: Command = ["ZREVRANGE", SCORES, 0, SHOWN - 1, "WITHSCORES"];

export const best = async () => read((await redis([BEST]))[0]);

/* --- tickets ----------------------------------------------------------------- */

/**
 * A score is only what somebody's browser says it is, and there is no being
 * sure of it. But each has to come with a ticket, given out when the bird took
 * off and good for one score, and to have taken as long as it says it did.
 */
const mark = (what: string) =>
  createHmac("sha256", `${OURS}:${TOKEN}`).update(what).digest("base64url");

export function ticket(now = Date.now()) {
  const what = `${now.toString(36)}.${randomBytes(9).toString("base64url")}`;
  return `${what}.${mark(what)}`;
}

function good(shown: string, seconds: number, now: number) {
  const cut = shown.lastIndexOf(".");
  const what = shown.slice(0, cut);
  const [theirs, ours] = [shown.slice(cut + 1), mark(what)].map(Buffer.from);
  if (theirs.length !== ours.length || !timingSafeEqual(theirs, ours))
    return false;
  const since = (now - parseInt(what, 36)) / 1000;
  return since < GOOD && since > seconds - LATE;
}

/* --- putting one on ------------------------------------------------------------ */

const sorry = (sorry: string, status: number) => ({ sorry, status });

export async function add(
  sent: Record<string, unknown>,
  from: string,
  now = Date.now(),
): Promise<{ rows: Row[]; place: Place } | { sorry: string; status: number }> {
  const { lights, seconds, ticket: shown } = sent;
  const name = initials(String(sent.name ?? ""));
  if (!name) return sorry("It needs a letter or three.", 400);
  if (NOT_HERE.has(name)) return sorry("Some other letters, please.", 400);
  if (
    typeof lights !== "number" ||
    typeof seconds !== "number" ||
    typeof shown !== "string" ||
    !Number.isInteger(lights) ||
    !(lights >= 0 && lights <= LIGHTS) ||
    !(seconds >= QUICKEST && seconds <= SLOWEST) ||
    !good(shown, seconds, now)
  )
    return sorry("That one cannot go on the board.", 400);

  // (Not where it came from, but something that is the same each time.)
  const who = createHash("sha256")
    .update(`${from}${TOKEN}`)
    .digest("base64url");
  const [, tries, unused] = await redis([
    ["SET", `${OURS}:from:${who}`, 0, "EX", 600, "NX"],
    ["INCR", `${OURS}:from:${who}`],
    ["SET", `${OURS}:used:${shown.split(".")[1]}`, 1, "EX", GOOD, "NX"],
  ]);
  if (Number(tries) > MANY) return sorry("That is a lot of scores.", 429);
  if (!unused) return sorry("That one is on the board already.", 409);

  const it = `${randomBytes(6).toString("base64url")}:${name}`;
  const [, above, of, rows] = await redis([
    ["ZADD", SCORES, score({ lights, seconds }), it],
    ["ZREVRANK", SCORES, it],
    ["ZCARD", SCORES],
    BEST,
    ["ZREMRANGEBYRANK", SCORES, 0, -KEEP - 1],
  ]);
  return {
    rows: read(rows),
    place: { at: Number(above) + 2, of: Number(of) + 1 },
  };
}
