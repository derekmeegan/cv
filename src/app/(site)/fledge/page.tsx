import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { FLEDGE_OPEN } from "@/constants/fledge";
import { PROFILE } from "@/constants/profile";

import About from "../page";

// The About page by another address: one to send people who are here for the
// game. Launch (components/fledge/launch.tsx) sees where it is, and goes down
// to the bird that starts it.
export const metadata: Metadata = {
  title: `Fledge | ${PROFILE.name}`,
  description:
    "A bird at the foot of the About page. Send it off, and the page tips over and turns, a gate at a time, from ink on paper into San Francisco at sunset.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default function Fledge() {
  // Links to it are still out there, so while it is off they go somewhere.
  if (!FLEDGE_OPEN) redirect("/");
  return <About />;
}
