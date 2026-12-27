import Anthropic from "@anthropic-ai/sdk";

import { redis, redisOpen } from "../redis";
import { BRIEF, material } from "./brief";

/**
 * Claude, writing the stream, on the server. It needs ANTHROPIC_API_KEY in
 * the environment; without it the page writes for itself (see voice.ts).
 */
export const open = Boolean(process.env.ANTHROPIC_API_KEY);

const MODEL = "claude-sonnet-5-6";

/** How many passages a day, for everyone together. Each is about 70 words. */
const DAILY = Number(process.env.STREAM_DAILY_PASSAGES) || 1500;
/** And how many for one visitor in ten minutes. */
const MANY = 90;

export const LONGEST = 4000;

const client = open ? new Anthropic({ maxRetries: 1, timeout: 30_000 }) : null;

/* --- not too much of it ----------------------------------------------------- */

const counts = new Map<string, { n: number; until: number }>();

/** Counts one more, and says how many that makes. */
async function count(key: string, seconds: number): Promise<number> {
  if (redisOpen) {
    const [n] = await redis([
      ["INCR", key],
      ["EXPIRE", key, seconds, "NX"],
    ]);
    return Number(n);
  }
  // With no database each server keeps its own count, so this is only rough.
  const now = Date.now();
  if (counts.size > 5000)
    for (const [k, v] of counts) if (v.until < now) counts.delete(k);
  const was = counts.get(key);
  const is =
    was && was.until > now ? was : { n: 0, until: now + seconds * 1000 };
  is.n++;
  counts.set(key, is);
  return is.n;
}

export async function allowed(visitor: string): Promise<boolean> {
  const ours = `stream:${process.env.VERCEL_ENV ?? "development"}`;
  if ((await count(`${ours}:by:${visitor}`, 600)) > MANY) return false;
  const day = new Date().toISOString().slice(0, 10);
  return (await count(`${ours}:on:${day}`, 2 * 86_400)) <= DAILY;
}

/* --- what it says ------------------------------------------------------------ */

export function write(soFar: string, done: string[], signal: AbortSignal) {
  const said = client!.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: BRIEF,
      messages: [
        {
          role: "user",
          content: material(soFar, done),
        },
      ],
    },
    { signal },
  );

  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(out) {
      try {
        for await (const event of said)
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          )
            out.enqueue(encoder.encode(event.delta.text));
        out.close();
      } catch (error) {
        if (!signal.aborted) console.error("The stream stopped:", error);
        // The page takes a broken answer as a sign to write for itself.
        out.error(error);
      }
    },
    cancel() {
      said.abort();
    },
  });
}
