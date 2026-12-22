import { open, ticket } from "@/lib/fledge/scores";

/** One for each flight, as it takes off: see lib/fledge/scores.ts. */
export function POST() {
  return Response.json({ ticket: open ? ticket() : null });
}
