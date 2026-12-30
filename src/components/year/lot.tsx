import Image from "next/image";
import * as React from "react";

import { PAPER, wordsOn } from "@/lib/year/ink";
import { photographOf } from "@/lib/year/picture";
import type { Next, Thing } from "@/types/year";

/**
 * How many to put in a row, for so many of them to fill a window of a shape
 * (its width over its height) and all be seen at once.
 */
export function rows(count: number, shape: number) {
  let best = { across: 1, down: count, size: 0 };
  for (let across = 1; across <= count; across++) {
    const down = Math.ceil(count / across);
    // How wide each can be: by the width there is, or by the height.
    const size = Math.min(shape / across, 0.8 / down);
    if (size > best.size) best = { across, down, size };
  }
  return best;
}

/**
 * The whole lot, in one window. Where the flock flies, it makes all of these
 * at the same time; so each has only a couple of hundred birds to be made of.
 */
export function Lot({
  things,
  children,
}: {
  things: (Thing | Next)[];
  children: React.ReactNode;
}) {
  const wide = rows(things.length, 2.05);
  const tall = rows(things.length, 0.72);
  return (
    <section
      id="all"
      className="yr-lot"
      style={
        {
          ...wordsOn(PAPER),
          "--across": tall.across,
          "--down": tall.down,
          "--across-wide": wide.across,
          "--down-wide": wide.down,
        } as React.CSSProperties
      }
      data-beat="lot"
      data-sky
    >
      <div className="yr-sheet" data-stuck="lot">
        <div className="yr-sheet-words" data-quiet>
          {children}
        </div>
        <ul className="yr-all">
          {things.map((thing) => (
            <li key={thing.id}>
              <a
                href={`#${thing.id}`}
                className="yr-one"
                aria-label={`${thing.wait}. ${thing.name}`}
              >
                <span className="yr-one-pic">
                  <Image
                    src={photographOf(thing.id)}
                    alt=""
                    fill
                    sizes="(min-aspect-ratio: 4/3) 10vw, 16vw"
                    className="yr-photo"
                    data-small={thing.id}
                  />
                </span>
                <span className="yr-one-words">
                  <b>{thing.wait}</b> {thing.name}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
