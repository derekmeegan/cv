import type { Metadata } from "next";

import { About } from "@/components/about";
import { PROFILE } from "@/constants/profile";

// The About page by another address, and the only one with the game on it: a
// link for people who are here for that. Launch (components/fledge/launch.tsx) sees where it is, and goes down
// to the bird that starts it.
export const metadata: Metadata = {
  title: `Fledge | ${PROFILE.name}`,
  description:
    "A bird at the foot of the page. Send it off, and the page tips over and turns, a gate at a time, from ink on paper into San Francisco at sunset.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function Fledge() {
  return <About fledge />;
}
