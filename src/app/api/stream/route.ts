import { after } from "next/server";

import { No } from "@/lib/stream/host";
import { host } from "@/lib/stream/keep";
import { mayChange } from "@/lib/stream/writer";

export const maxDuration = 45;

const no = (status: number) => new Response(null, { status });
const isEntry = (at: string) => /^\d{1,15}-\d{1,9}$/.test(at);

const later = (next: (() => Promise<void>) | null) => {
  if (next)
    after(() =>
      next().catch((error) => console.error("The stream stopped:", error)),
    );
};

/** What is new in the stream: see lib/stream/host.ts. */
export async function GET(request: Request) {
  if (!host) return no(503);
  const query = new URL(request.url).searchParams;
  const since = query.get("since") ?? "0-0";
  const who = query.get("who") ?? "here";
  if (!isEntry(since) || (who !== "here" && who !== "idle" && who !== "still"))
    return no(400);
  try {
    const { news, next } = await host.news(since, who);
    later(next);
    return Response.json(news, {
      // People who are up to date all ask the same thing, so for a second
      // one answer does for all of them, however many there are.
      headers: { "Cache-Control": "public, max-age=0, s-maxage=1" },
    });
  } catch (error) {
    console.error("The stream could not be read:", error);
    return no(503);
  }
}

/** Something done to it. */
export async function POST(request: Request) {
  if (!host) return no(503);
  // For this page's own use, not for other sites.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host"))
    return no(403);
  const visitor =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "somebody";
  try {
    const text = await request.text();
    if (text.length > 20_000) return no(413);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return no(400);
    }
    if (!isEntry(String(body?.since))) return no(400);
    if (!(await mayChange(visitor))) return no(429);
    const { news, next } = await host.act(body.op, body.since);
    later(next);
    return Response.json(news, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof No)
      return no(
        { bad: 400, gone: 409, late: 410, unfit: 422, full: 429 }[error.why],
      );
    console.error("The stream could not be changed:", error);
    return no(503);
  }
}
