import type { Metadata, Viewport } from "next";
import { FilmPlayer } from "@/components/year/film-player";
import { PROFILE } from "@/constants/profile";

const TITLE = "2026, the film";
const DESCRIPTION =
  "Two minutes with 8,300 starlings. Each of them is a million people, and some of the longest things we have ever waited for happened this year.";
const ADDRESS = "/2026/film";

export const metadata: Metadata = {
  title: `${TITLE} | ${PROFILE.name}`,
  description: DESCRIPTION,
  alternates: { canonical: ADDRESS },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: ADDRESS,
    siteName: PROFILE.name,
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

/** It opens in the dark. */
export const viewport: Viewport = { themeColor: "#010103" };

export default function Page() {
  return <FilmPlayer />;
}
