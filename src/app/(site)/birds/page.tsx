import type { Metadata } from "next";

import { About } from "@/components/about";
import { PROFILE } from "@/constants/profile";

// The About page by another address: one that sends for the birds. Scouts
// (components/birds/scouts.tsx) sees where it is, and they come at once and
// go down to the flock without waiting to be clicked.
export const metadata: Metadata = {
  title: `Birds | ${PROFILE.name}`,
  description:
    "A flock going round in a loose figure eight, the way one did over a Trader Joe's in San Francisco, at the foot of the About page.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function Birds() {
  return <About />;
}
