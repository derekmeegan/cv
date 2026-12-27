/**
 * The site's database, spoken to over HTTP. It is Upstash's, from the Storage
 * tab in Vercel, which puts these in the environment by itself. Without them
 * (`redisOpen` is false) whatever uses it does without.
 */
const PLACE = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
export const redisOpen = Boolean(PLACE && TOKEN);

export type Command = (string | number)[];

export async function redis(commands: Command[]) {
  const answer = await fetch(`${PLACE}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!answer.ok) throw new Error(`The database said ${answer.status}`);
  const all = (await answer.json()) as { result?: unknown; error?: string }[];
  return all.map(({ result, error }) => {
    if (error) throw new Error(error);
    return result;
  });
}
