import type { Metadata } from "next";

import { Birds } from "@/components/birds/birds";
import { SiteNav } from "@/components/site-nav";
import { PROFILE } from "@/constants/profile";

import "./birds.css";

export const metadata: Metadata = {
  title: `Birds | ${PROFILE.name}`,
  description:
    "A flock going round in a loose figure eight, the way one did over a Trader Joe's in San Francisco. Some sit a few laps out on the wires.",
};

export default function BirdsPage() {
  return (
    <main className="birds-page">
      <Birds />
      {/* Same box as the other pages' layout, so the nav does not move. */}
      <div className="birds-nav container mx-auto p-4 pb-0 md:p-16 md:pb-0">
        <div className="mx-auto w-full max-w-column">
          <SiteNav />
        </div>
      </div>
      <h1 className="birds-sr-only">Birds</h1>
    </main>
  );
}
