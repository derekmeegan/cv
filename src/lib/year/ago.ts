/**
 * How many of us there have been.
 *
 * In millions, so in birds. The recent ones were counted; the old ones are the
 * best guesses there are, and nobody knows them to within a third. They are Our
 * World in Data's (ourworldindata.org/grapher/population), who put together
 * HYDE 3.3 until 1800, Gapminder until 1950 and the United Nations since. The
 * first is what is guessed for a time that left us bones and one hand.
 */
const US: [year: number, birds: number][] = [
  [-65800, 1],
  [-10000, 4.5],
  [-8000, 7.3],
  [-6000, 13.3],
  [-5000, 19.2],
  [-4000, 28.9],
  [-3000, 44.6],
  [-2000, 72.7],
  [-1000, 110.5],
  [0, 232],
  [79, 236],
  [500, 253],
  [1000, 323],
  [1200, 445],
  [1400, 442],
  [1500, 503],
  [1600, 516],
  [1700, 595],
  [1800, 983],
  [1850, 1276],
  [1882, 1434],
  [1908, 1739],
  [1919, 1881],
  [1950, 2493],
  [1960, 3015],
  [1972, 3845],
  [1980, 4448],
  [1990, 5328],
  [2000, 6172],
  [2010, 7022],
  [2020, 7887],
  [2026, 8300],
];

/** The year it is, when all of us are here. */
export const NOW = 2026;

/** How many birds there were of us in a year. */
export function alive(year: number) {
  let i = US.length - 1;
  while (i > 0 && US[i][0] > year) i--;
  const [from, a] = US[i];
  const [until, b] = US[Math.min(i + 1, US.length - 1)];
  const k =
    until > from ? Math.min(1, Math.max(0, (year - from) / (until - from))) : 0;
  return Math.max(1, Math.round(a * (b / a) ** k));
}

/**
 * The years on the way back to one, 0 to 1. One at a time to begin with, then
 * by tens, then by thousands, because there are a great many of them.
 */
export const back = (to: number, k: number) => NOW + 1 - (NOW - to + 1) ** k;

/** And from any year to any other: the longer ago, the faster they go by. */
export function turning(from: number, to: number, k: number) {
  if (to > NOW) return from + (to - from) * k;
  return NOW + 1 - (NOW - from + 1) ** (1 - k) * (NOW - to + 1) ** k;
}

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );

/** Before there was anyone to wait. */
export const ALWAYS = -300000;

/** What to call it. Next year goes by a month at a time. */
export function called(year: number) {
  if (year <= ALWAYS) return "Always";
  if (year > NOW + 1) {
    const months = Math.floor((year - NOW - 1) * 12 + 1e-6);
    return `${MONTHS[months % 12]} ${NOW + 1 + Math.floor(months / 12)}`;
  }
  const y = Math.round(year);
  if (y >= 1000) return String(y);
  if (y > 0) return `AD ${y}`;
  const n = Math.max(1, -y);
  return `${n < 1e4 ? n : n.toLocaleString("en-US")} BC`;
}
