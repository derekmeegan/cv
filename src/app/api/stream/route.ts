import { allowed, LONGEST, open, write } from "@/lib/stream/writer";

export const maxDuration = 45;

const no = (status: number) => new Response(null, { status });

/** The next few words of the stream: see lib/stream/writer.ts. */
export async function POST(request: Request) {
  if (!open) return no(503);
  // For this page's own use, not a way to Claude for other sites.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host"))
    return no(403);

  let soFar: string;
  let done: string[];
  try {
    const body = await request.json();
    soFar = String(body.soFar ?? "").slice(-LONGEST);
    done = (Array.isArray(body.done) ? body.done : [])
      .slice(-4)
      .map((line: unknown) => String(line).slice(0, 200));
  } catch {
    return no(400);
  }

  const visitor =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "somebody";
  try {
    if (!(await allowed(visitor))) return no(429);
  } catch (error) {
    // Better no Claude than one that nobody is counting.
    console.error("The stream could not be counted:", error);
    return no(503);
  }
  return new Response(write(soFar, done, request.signal), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
