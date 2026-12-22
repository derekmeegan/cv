import { add, best, open } from "@/lib/fledge/scores";

/** The best of them. A few seconds old will do, however many are asking. */
export async function GET() {
  if (!open) return Response.json({ rows: null });
  try {
    return Response.json(
      { rows: await best() },
      {
        headers: {
          "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30",
        },
      },
    );
  } catch (error) {
    console.error(error);
    return Response.json({ rows: null }, { status: 502 });
  }
}

/** One more. */
export async function POST(request: Request) {
  if (!open)
    return Response.json({ sorry: "There is no board." }, { status: 404 });
  const said = await request.text();
  let sent: unknown = null;
  try {
    if (said.length < 500) sent = JSON.parse(said);
  } catch {
    // Then it is not one of ours.
  }
  if (!sent || typeof sent !== "object")
    return Response.json({ sorry: "That is not a score." }, { status: 400 });
  const from =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "";
  try {
    const done = await add(sent as Record<string, unknown>, from);
    return Response.json(done, {
      status: "status" in done ? done.status : 200,
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { sorry: "The board is not answering. Try again?" },
      { status: 502 },
    );
  }
}
