/** What is on /2026, and where it is from. (The things themselves: data/2026.ts.) */

export interface Source {
  title: string;
  /** Who published it. */
  by: string;
  url: string;
  /** When, as they put it. */
  on?: string;
  /** Whether they are the ones who did it, measured it or decided it. */
  first?: boolean;
}

export interface Picture {
  /** What can be seen in it, for anyone who can't. */
  shows: string;
  credit: string;
  licence: string;
  licenceUrl?: string;
  /** Where it was found. */
  page: string;
  /** Most are photographs of the thing itself. Said plainly when one is not. */
  note?: string;
  /** The sky it is made against: red, green and blue, 0 to 1, top and bottom. */
  sky: { top: [number, number, number]; low: [number, number, number] };
  /** Whether birds waiting to go into it are pale (1) or ink (0). */
  night: 0 | 1;
}

/** Something we had been waiting for, that happened. */
export interface Thing {
  /** Its name in the address: /2026#moon. */
  id: string;
  /** What to call it where that is all there is room for: "Voyager 1". */
  name: string;
  /** How long we waited, to the nearest year: "53 years". */
  wait: string;
  /** The same as a number of years, to put them in order by. */
  years: number;
  /** What the waiting was. (Only `some` of the birds are in the air.) */
  before: string;
  /** What ended it. (Everyone comes back, and makes the picture.) */
  line: string;
  when: string;
  /** The day itself, if it was one: "2026-04-26". */
  day?: string;
  where?: string;
  /** What happened. */
  what: string[];
  /** What it is not, or not yet. */
  careful: string;
  /** What comes after it. */
  then?: string;
  /** How many birds there would have been of us when the wait began. */
  some?: { birds: number; are: string };
  sources: Source[];
  picture: Picture;
}

/** Something we are still waiting for, but not for much longer. */
export interface Next extends Omit<Thing, "years" | "some"> {
  /** The last day it is expected by, to count down to: "2027-08-02". (`wait` is that, in words.) */
  by: string;
  firm: "certain" | "expected" | "planned" | "hoped for";
}
