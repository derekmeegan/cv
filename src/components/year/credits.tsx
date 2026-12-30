import * as React from "react";

import type { Next, Thing } from "@/types/year";

import { Credit, stop } from "./thing";

/** Where all of it is from, in one plain list, for checking. */
export function Credits({ things }: { things: (Thing | Next)[] }) {
  return (
    <ol className="yr-list">
      {things.map((thing) => (
        <li key={thing.id}>
          <h3 className="yr-list-head">
            <a href={`#${thing.id}`}>
              {thing.wait}. {stop(thing.name)}
            </a>
          </h3>
          <ul>
            {thing.sources.map(({ title, by, on, url }) => (
              <li key={url + title}>
                <a href={url}>{title}</a>, {by}
                {on && `, ${on}`}
              </li>
            ))}
            <li>
              Picture: {stop(thing.picture.shows)}{" "}
              <Credit picture={thing.picture} />
            </li>
          </ul>
        </li>
      ))}
    </ol>
  );
}
