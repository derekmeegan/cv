#!/usr/bin/env node
// When everything happens in the film of the year, in seconds from its start,
// for the music to be worked out from (see score.py, which runs this).
//
//   node scripts/year/cues.mjs

import { SHOTS } from "../../src/data/film.ts";
import { alive } from "../../src/lib/year/ago.ts";

const scenes = [];
let at = 0;
const round = (v) => Math.round(v * 1000) / 1000;

for (const {
  long,
  date,
  picture,
  pond,
  marked,
  born,
  flash,
  glare,
  follows,
  says,
} of SHOTS) {
  const t = (v) => (v === undefined ? undefined : round(at + v));
  const both = (when) => when?.map(t);
  const formed = picture?.forms ?? 0;
  scenes.push({
    starts: t(0),
    year: date?.year,
    later: date?.later,
    birds: date && (date.year === undefined ? alive(2026) : alive(date.year)),
    turns: date?.year === undefined ? undefined : [t(0), t(date.takes ?? 0.8)],
    counts: date?.later ? [t(0), t(1)] : undefined,
    picture: picture?.id,
    // From when the birds make for the picture until the last of them is in it.
    forms: picture && [
      t(formed),
      t(
        picture.last === undefined
          ? formed + (picture.spread ?? 1.2) + 1.3
          : picture.last + 1.2,
      ),
    ],
    opens: both(picture?.opens),
    waves:
      picture?.waves &&
      Array.from({ length: picture.waves.times }, (_, i) =>
        t(picture.waves.when + i * picture.waves.long),
      ),
    wave: picture?.waves?.long,
    still: pond && t(pond.forms + 2.4),
    drops: pond?.drops.map((d) => ({
      at: t(d.when),
      hard: d.hard,
      across: d.at[0],
      near: d.at[1],
      colour: d.colour,
      unheard: d.unheard,
    })),
    breaks: t(pond?.leaves),
    marked: marked?.birds.map(([when, birds]) => [t(when), birds]),
    born: born && {
      birds: born.birds,
      from: t(born.from),
      until: t(born.until),
    },
    flash: t(flash),
    light: glare?.when.map(([when, much]) => [t(when), much]),
    back: both(follows?.back),
    says: says?.map(([from, until, words]) => [t(from), t(until), words]) ?? [],
  });
  at += long;
}

console.log(JSON.stringify({ long: round(at), scenes }));
