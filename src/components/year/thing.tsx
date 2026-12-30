import Image from "next/image";
import * as React from "react";

import { wordsOn } from "@/lib/year/ink";
import { photographOf } from "@/lib/year/picture";
import { flockOf } from "@/lib/year/tally";
import type { Next, Source, Thing } from "@/types/year";

import { CopyLink } from "./copy-link";
import { Count } from "./count";
import { Hint } from "./hint";
import { Sight } from "./sight";

const isNext = (thing: Thing | Next): thing is Next => "by" in thing;

/** A full stop, unless there is one, or something that does for one. */
export const stop = (words: string) =>
  /[.?!)]$/.test(words) ? words : `${words}.`;

/** "August 2", or "By June 28", or only "Autumn": which is no day to count to. */
const dueOf = (wait: string) =>
  /^by\b/i.test(wait) ? "by" : /\d/.test(wait) ? "on" : null;

/** Who says so, in a line: the first few of them, and how many more. */
function whose(sources: Source[]) {
  const names = [...new Set(sources.map(({ by }) => by))];
  const shown = names.slice(0, names.length > 3 ? 2 : 3);
  const more = names.length - shown.length;
  // (There are commas in some of the names, and "and" in others.)
  return `${shown.join("; ")}${more ? `; and ${more} more` : ""}`;
}

function From({ source }: { source: Source }) {
  const { title, by, on, first, url } = source;
  return (
    <li>
      <a href={url}>{title}</a>{" "}
      <span className="yr-by">
        {by}
        {on && `, ${on}`}
        {first && (
          <span title="They did it, measured it or decided it">
            {" "}
            (firsthand)
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * One thing we had been waiting for: first the wait, on its own; then what
 * ended it, with its picture.
 *
 * This is all of it, and it is all here before any script has run. Where the
 * flock can fly, it reads its orders off the page (data-beat) and stands in for
 * the photograph; where it can't, the photograph is there.
 */
export function ThingOf({ thing }: { thing: Thing | Next }) {
  const { id, picture } = thing;
  const next = isNext(thing) ? thing : null;
  const some = isNext(thing) ? undefined : thing.some;
  // Those to come are inside a part of the page with a heading of its own.
  const [Wait, Line] = next ? (["h3", "h4"] as const) : (["h2", "h3"] as const);

  return (
    <article
      id={id}
      className="yr-thing"
      style={wordsOn(picture.sky) as React.CSSProperties}
      data-sky
      aria-labelledby={`${id}-wait ${id}-line`}
    >
      <header className="yr-wait" data-beat="wait" data-of={id}>
        <Wait id={`${id}-wait`} className="yr-long">
          <a href={`#${id}`}>{thing.wait}</a>
        </Wait>
        <div className="yr-clear" data-quiet>
          <p className="yr-before">{thing.before}</p>
          {some && (
            <p className="yr-few">
              <span data-roll={some.birds}>
                {flockOf(some.birds)}: {stop(some.are)}
              </span>
            </p>
          )}
          {next && (
            <Count day={next.by} due={dueOf(next.wait)} firm={next.firm} />
          )}
        </div>
      </header>

      <div className="yr-came" data-beat="came" data-of={id}>
        <div className="yr-head">
          <div className="yr-text" data-quiet="head">
            <Line id={`${id}-line`} className="yr-line">
              {thing.line}
            </Line>
            <p className="yr-when">
              {thing.when}
              {thing.where && (
                <>
                  {/* (A line may end with the dot, but not start with it.) */}
                  <span aria-hidden>{"\u00a0· "}</span>
                  <span className="yr-sr-only">, </span>
                  {thing.where}
                </>
              )}
            </p>
          </div>
        </div>

        <figure className="yr-figure">
          <div className="yr-pic">
            <div className="yr-pic-in">
              <Image
                src={photographOf(id)}
                alt={picture.shows}
                fill
                sizes="(min-aspect-ratio: 4/3) 56vw, 70vw"
                className="yr-photo"
                data-photo={id}
              />
            </div>
          </div>
          <figcaption className="yr-cap" data-cap={id}>
            <Sight />
            <Credit picture={picture} />
            <Hint />
          </figcaption>
        </figure>

        <div className="yr-words">
          <div className="yr-text" data-quiet="words">
            {thing.what.map((words) => (
              <p key={words}>{words}</p>
            ))}
            <p>
              <span className="yr-aside">To be careful: </span>
              {thing.careful}
            </p>
            {thing.then && (
              <p>
                <span className="yr-aside">Next: </span>
                {thing.then}
              </p>
            )}
            <div className="yr-from">
              <details>
                <summary>
                  Sources: <span>{whose(thing.sources)}</span>
                </summary>
                <ul>
                  {thing.sources.map((source) => (
                    <From key={source.url + source.title} source={source} />
                  ))}
                </ul>
              </details>
              <CopyLink id={id} of={thing.name} />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Whose picture it is, and what anyone else may do with it. */
export function Credit({ picture }: { picture: Thing["picture"] }) {
  const { credit, licence, licenceUrl, page, note } = picture;
  return (
    <span className="yr-credit">
      <span className="yr-owner">
        <a href={page}>{credit}</a>,{" "}
        {licenceUrl ? <a href={licenceUrl}>{licence}</a> : licence}
        {note && "."}
      </span>
      {note && <span className="yr-note"> {stop(note)}</span>}
    </span>
  );
}
