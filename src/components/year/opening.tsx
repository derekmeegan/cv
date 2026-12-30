import * as React from "react";

import { SiteNav } from "@/components/site-nav";
import { PAPER, wordsOn } from "@/lib/year/ink";

/**
 * The first thing anyone sees, so it is all here without a script: the flock
 * is a picture of itself until it starts to move.
 */
export function Opening({
  title,
  children,
  begin,
  film,
}: {
  title: string;
  children: React.ReactNode;
  /** Which of them the page starts with. */
  begin: string;
  /** Something to press to watch the film, once there is one. */
  film?: React.ReactNode;
}) {
  return (
    <header
      className="yr-open"
      style={wordsOn(PAPER) as React.CSSProperties}
      data-sky
      data-beat="open"
    >
      {/* Same box as the other pages' layout, so the nav does not move. */}
      <div className="yr-nav container mx-auto p-4 pb-0 md:p-16 md:pb-0">
        <div className="mx-auto w-full max-w-column">
          <div className="yr-clear" data-quiet>
            <SiteNav prefetch={false} />
          </div>
        </div>
      </div>
      <div className="yr-air">
        {/* (How it is when it starts to fly: see lib/year/opening.ts.) */}
        <picture>
          <source
            type="image/avif"
            srcSet="/images/2026/flock-900.avif 900w, /images/2026/flock-1800.avif 1800w"
            sizes="(min-aspect-ratio: 4/3) 64vw, 76vw"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/2026/flock-1200.webp"
            alt="Thousands of small dark birds, all of them flying as one"
            width={1800}
            height={1200}
            fetchPriority="high"
            className="yr-first"
          />
        </picture>
      </div>
      <div className="yr-title">
        <h1>{title}</h1>
        <div className="yr-clear" data-quiet>
          {children}
          <p className="yr-doors">
            {film}
            <a href={`#${begin}`}>Start with the shortest</a>
          </p>
        </div>
      </div>
    </header>
  );
}
