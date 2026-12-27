import type { Metadata } from "next";

import { SiteNav } from "@/components/site-nav";
import { Stream } from "@/components/stream/stream";
import { PROFILE } from "@/constants/profile";

import "@/components/stream/stream.css";

export const metadata: Metadata = {
  title: `Stream | ${PROFILE.name}`,
  description:
    "A stream of words that does not end, and a painting of whatever it is saying. Take hold of either one and the other changes.",
};

export default function StreamPage() {
  return (
    <main className="str-page">
      {/* Same box as the other pages' layout, so the nav does not move. */}
      <div className="container mx-auto flex-none p-4 pb-0 md:p-16 md:pb-0">
        <div className="mx-auto w-full max-w-column">
          <SiteNav />
        </div>
      </div>
      <h1 className="str-sr-only">Stream</h1>
      <Stream />
    </main>
  );
}
