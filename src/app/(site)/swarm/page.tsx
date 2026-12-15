import type { Metadata } from "next";

import { PROFILE } from "@/constants/profile";

import About from "../page";

// The About page by another address: one that sends for the swarm
// (components/swarm/swarm.tsx sees where it is). Anywhere else on the site
// it is sent for by typing the word.
export const metadata: Metadata = {
  title: `Swarm | ${PROFILE.name}`,
  description:
    "A hundred sub-agents, one cell each, and the run that made them played back to a drop.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: true },
};

export default About;
