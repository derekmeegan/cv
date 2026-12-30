import type { Metadata, Viewport } from "next";
import Link from "next/link";
import * as React from "react";

import { Credits } from "@/components/year/credits";
import { Days } from "@/components/year/days";
import { Lot } from "@/components/year/lot";
import { Opening } from "@/components/year/opening";
import { ThingOf } from "@/components/year/thing";
import { Year, type Entry } from "@/components/year/year";
import { PROFILE } from "@/constants/profile";
import { DONE, NEXT } from "@/data/2026";
import { center, COUNT, numberOf } from "@/lib/year/calendar";
import { DUSK, PAPER, SPACE, wordsOn } from "@/lib/year/ink";
import { apart, scaleOf } from "@/lib/year/scale";
import type { Next, Thing } from "@/types/year";

import "./year.css";

const TITLE = "2026";
const DESCRIPTION =
  "Some very long waits ended this year. 8,300 starlings, one for every million people alive, show you which.";
const ADDRESS = "/2026";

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

const ALL: (Thing | Next)[] = [...DONE, ...NEXT];

/** Those that are over have most of the line; then a gap; then those to come. */
const SPLIT = DONE.length / (ALL.length + 2);
const over = apart(scaleOf(DONE.map((thing) => thing.years)), 1 / 90);
const things: Entry[] = ALL.map((thing, i) => {
  const { id, wait, name, line, picture } = thing;
  const next = i >= DONE.length;
  return {
    id,
    wait,
    name,
    line,
    next,
    at: next
      ? 1 -
        ((ALL.length - 1 - i) / Math.max(1, NEXT.length)) * (1 - SPLIT) * 0.85
      : over[i] * SPLIT,
    credit: picture.credit,
    sky: picture.sky,
    night: picture.night,
  };
});

/** What happened on which day of the year, where it was one day. */
const events = DONE.flatMap(({ id, day, name, line }) =>
  day ? [{ id, day: numberOf(day), name, line }] : [],
).sort((a, b) => a.day - b.day);
/** How many of the days there is a picture of. */
const caught = Array.from({ length: COUNT }, (_, i) => i).filter(center).length;

/** So that the sky goes all the way out, behind a notch, or a rounded corner. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

const first = DONE[0];
const last = DONE[DONE.length - 1];

export default function YearPage() {
  return (
    <main>
      <Year
        things={things}
        opening={
          <Opening
            title={TITLE}
            begin={first.id}
            film={<Link href={`${ADDRESS}/film`}>Watch the film</Link>}
          >
            <p className="yr-lede">
              This is all of us: 8,300 starlings, one for every million people
              alive. You’re in there somewhere.
            </p>
            <p className="yr-lede">
              It was a terrible year for many of us. Some very long waits ended
              in it all the same. <a href="#all">Here are {DONE.length}</a>, and{" "}
              <a href="#2027">{NEXT.length} that may end in 2027</a>. At each
              one, the flock is only as big as we were when it began.
            </p>
          </Opening>
        }
      >
        {DONE.map((thing) => (
          <ThingOf key={thing.id} thing={thing} />
        ))}

        <section
          id="days"
          className="yr-days"
          style={wordsOn(SPACE) as React.CSSProperties}
          aria-labelledby="every-day"
          data-sky
        >
          <header className="yr-wait" data-beat="wait" data-of="days">
            <h2 id="every-day" className="yr-far" data-quiet>
              One picture a day, from nearly a million miles away.
            </h2>
            <div className="yr-clear" data-quiet>
              <p className="yr-before">You’re in about half of them.</p>
            </div>
          </header>
          <div className="yr-days-hold" data-beat="days" data-of="days">
            <Days
              events={events}
              shows={`${caught} small photographs of the whole Earth in rows, one a day through 2026, on black. Along a row the globe turns once; down a column it leans with the seasons.`}
              credit={
                <span key="credit" className="yr-credit">
                  <a href="https://epic.gsfc.nasa.gov/about">NASA EPIC Team</a>
                </span>
              }
            />
          </div>
        </section>

        <section
          id="2027"
          className="yr-turn"
          style={wordsOn(DUSK) as React.CSSProperties}
          aria-labelledby="next-year"
          data-beat="turn"
          data-sky
        >
          <h2 id="next-year">2027</h2>
          <div className="yr-clear" data-quiet>
            <p className="yr-lede">
              And some waits are nearly over. These are the ones with a date.
            </p>
            <p className="yr-few">
              Written in the last days of 2026. Dates can move.
            </p>
          </div>
        </section>

        {NEXT.map((thing) => (
          <ThingOf key={thing.id} thing={thing} />
        ))}

        <section
          className="yr-end"
          style={wordsOn(PAPER) as React.CSSProperties}
          data-beat="end"
          data-sky
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/2026/bird.webp"
            alt="One bird"
            width={560}
            height={302}
            loading="lazy"
            className="yr-alone"
          />
          <p className="yr-clear yr-bye" data-quiet>
            See you next year.
          </p>
        </section>

        <Lot things={ALL}>
          <h2>All of them, at once</h2>
          <p>
            {DONE.length} waits for this year, from {first.wait.toLowerCase()}{" "}
            to {last.wait.toLowerCase()}, and {NEXT.length} for next year.
          </p>
        </Lot>

        <footer
          className="yr-rest"
          style={wordsOn(PAPER) as React.CSSProperties}
          data-beat="rest"
        >
          <div className="yr-column">
            <h2>How it was made</h2>
            <p>
              Claude, the AI made by Anthropic, made this page, the film and its
              music. The person who asked for them works there.
            </p>
            <p>
              Every bird is a million people. Each picture is made from a
              photograph: more birds go where there is more to see, and each
              takes the color of the photograph just there. When they open their
              wings they are windows onto it, and there is nothing behind them.
              Put a hand through a picture and you can see that is all it is:
              all of us, holding still.
            </p>
            <p>
              How many of us there were in any year is from{" "}
              <a href="https://ourworldindata.org/grapher/population">
                Our World in Data
              </a>
              , which has it from the History Database of the Global
              Environment, Gapminder and the United Nations. Before about 1700
              these are little better than guesses: for 4000 BC, the ones that
              have been published run from 7 million of us to 50 million.
            </p>
            <p>
              The 8,300 is the UN’s figure for July 1, 2026. By its count there
              should be about 35 more of these birds by now; by the US Census
              Bureau’s, there are 69 too many.
            </p>
            <h2>The film</h2>
            <p>
              <Link href={`${ADDRESS}/film`}>The film</Link> has thirteen of the
              things on this page, and the whole Earth, once a day.{" "}
              <a href="https://images.nasa.gov/details/art002e009288">
                The photograph at the start
              </a>{" "}
              is NASA’s, taken from Orion’s window on April 6. The Earth is
              setting: the bright part is Australia and the Pacific, and
              everyone else is in the dark, or already behind the Moon.
            </p>
            <p>
              What couldn’t be a photograph is drawn. The hand is made up,
              because the real one is a faded patch. The Greek is five lines
              from the middle of the scroll, copied letter by letter from the
              transcription, where four of the letters are uncertain. The
              eclipse is August 2026’s, since nobody has a picture of the next
              one.
            </p>
            <p>
              The oldest dates are rounded, and the single bird at the first of
              them is a guess. The red birds are everyone who lived where
              trachoma was common enough to be a danger, and part of why there
              are fewer now is better counting.
            </p>
            <p>
              Nothing in it is spoken. While it says that some of us have been
              born deaf the sound stops, for three seconds, and the rings on the
              water go on.
            </p>
            <p>
              The music was written for it, in code. The voices are built from
              recordings of twenty singers in{" "}
              <a href="https://doi.org/10.5281/zenodo.1442513">VocalSet</a>, by
              Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo (
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>
              ). The strings, horn, harp and drums are from{" "}
              <a href="https://versilian-studios.com/vsco-community/">VSCO 2</a>
              , by Versilian Studios, and the piano is{" "}
              <a href="https://www.polyphone.io/en/soundfonts/pianos/683-fuchs-mohr-felt-piano">
                Tom Guder’s
              </a>
              . The birds you can hear were recorded by the{" "}
              <a href="https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm">
                US National Park Service
              </a>
              ; the wings are a puff of noise for every beat.
            </p>
            <h2 id="sources">Sources</h2>
            <p>
              The photographs were cropped, the sky behind some of them was
              cleared, and all of them were made into birds.
            </p>
            <Credits things={ALL} />
          </div>
        </footer>
      </Year>
    </main>
  );
}
