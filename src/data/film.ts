import type { Drop } from "@/lib/year/everyone";
import type { Shot, Sky } from "@/lib/year/film";

/**
 * The film: what is said, what year it is, and what the flock does about it.
 *
 * A bird is a million people, and there are only ever as many birds as there
 * were of us. So they can only draw as well as that many can: one of them alone
 * is a bird, a thousand can manage the outline of a church, and it takes
 * everyone to finish it. A picture opens on to a photograph only if the thing
 * has happened.
 */

const sky = (top: Sky["top"], low: Sky["low"], night: number): Sky => ({
  top,
  low,
  night,
});

/** The black of the photograph of the Earth, to the last digit, so that it has no edges. */
const SPACE = sky([0.0039, 0.0039, 0.0118], [0.0039, 0.0039, 0.0118], 1);
/** And of the photographs of all the days, which is not quite the same one. */
const DAYLIT = sky([0.0196, 0.0157, 0.0353], [0.0196, 0.0157, 0.0353], 1);
const DUSK = sky([0.2, 0.2, 0.42], [0.93, 0.52, 0.36], 0.4);
const LIMESTONE = sky([0.83, 0.76, 0.67], [0.93, 0.89, 0.83], 0);
const MEADOW = sky([0.63, 0.77, 0.66], [0.93, 0.93, 0.78], 0);
const EMBERS = sky([0.05, 0.03, 0.04], [0.5, 0.17, 0.06], 1);
const PAPYRUS = sky([0.8, 0.68, 0.46], [0.92, 0.84, 0.66], 0);
const BLUE = sky([0.085, 0.3, 0.68], [0.15, 0.42, 0.785], 1);
const TRACK = sky([0.62, 0.21, 0.13], [0.7, 0.3, 0.18], 1);
const PALE = sky([0.8, 0.86, 0.88], [0.96, 0.95, 0.91], 0);
const WATER = sky([0.006, 0.008, 0.016], [0.01, 0.012, 0.024], 1);
const DESERT = sky([0.03, 0.035, 0.08], [0.1, 0.08, 0.13], 1);
/** (Not much of a sunrise: what plays it squeezes dark colors into patches.) */
const BEFORE_DAWN = sky([0.045, 0.04, 0.09], [0.12, 0.075, 0.13], 1);
const MORNING = sky([0.93, 0.95, 0.97], [1, 0.99, 0.96], 0);

/** (Light enough to be found among black birds by someone who can't see red.) */
const RED: Sky["top"] = [1, 0.25, 0.1];
const ORANGE: Sky["top"] = [1, 0.4, 0.04];
const GOLD: Sky["top"] = [1, 0.78, 0.32];
const WHITE: Sky["top"] = [1, 0.992, 0.972];

/** What falls on the lake, and its colours: one note, a while of nothing, and then everything. */
const NOTES: Sky["top"][] = [
  [1, 0.93, 0.8],
  [1, 0.66, 0.2],
  [1, 0.38, 0.26],
  [0.3, 0.62, 1],
];
const drop = (
  when: number,
  hard: number,
  across: number,
  near: number,
  note: number,
): Drop => ({
  when,
  hard,
  at: [across, near],
  colour: NOTES[note % NOTES.length],
});
const unheard = (...where: Parameters<typeof drop>): Drop => ({
  ...drop(...where),
  unheard: true,
});

/** Which birds, in the picture of next year, are the rings for some of its days. */
const DAYS: Record<
  "all" | "march" | "june" | "august",
  [from: number, until: number]
> = {
  all: [0, 8300],
  // Any day until the tenth of March; any day until the 28th of June; and the second of August.
  march: [0, 1569],
  june: [0, 4070],
  august: [4844, 4866],
};
const DIM: Sky["top"] = [0.3, 0.33, 0.42];
/** No two patients get the same one: so every day until then, one after another, its own colour. */
const EACH = Array.from({ length: 179 }, (_, day) => ({
  when: 9.2 + 1.1 * ((day * 0.618034) % 1),
  seats: [day, day + 1].map((d) => Math.round((d * 8300) / 365)) as [
    number,
    number,
  ],
  colour: NOTES[Math.floor(((day * 0.7548777) % 1) * NOTES.length)],
}));

/** Where they fly when it is how many of them are red that matters: clear of the words. */
const COUNTED = {
  at: [0, 0.36, -0.1],
  room: [0.95, 0.5, 0.8],
  sway: [0.14, 0.07, 0.3],
} satisfies Shot["course"];

export const SHOTS: Shot[] = [
  // One of us; all of us; and where all of us are.
  {
    long: 12.8,
    date: null,
    sky: SPACE,
    course: {
      at: [0.08, 0.2, 0.42],
      room: [0.18, 0.12, 0.12],
      sway: [0.1, 0.05, 0.03],
    },
    follows: { back: [1.8, 6.6] },
    says: [
      [0, 2.5, "This bird is a million people."],
      [2.8, 4.8, "This is all of us."],
      [4.85, 8.7, "In April, four of us went\naround the Moon and took this."],
      [8.75, 11.15, "The rest of us are down there."],
      [11.2, 12.8, "You’re down there somewhere."],
    ],
    picture: {
      id: "earthset",
      last: 3,
      full: true,
      wide: [-2.403, -1.25, 2.801, 1.25],
      backing: "earthset-moon",
      opens: [8.2, 9.4],
      shuts: [12.6, 13.1],
      leaves: 12.7,
    },
  },
  // Back to when there was one bird.
  {
    long: 3.4,
    date: { year: -65800, takes: 2.9 },
    sky: LIMESTONE,
    turns: [0.3, 3.1, DUSK],
    near: { to: 0.16, when: [0.6, 3.2] },
    says: [[0.1, 3.2, "Some very long waits ended this year."]],
  },
  {
    long: 5.4,
    follows: { near: 0.18, in: [-1.6, 0.1], back: [4.9, 6.9] },
    says: [
      [0.05, 2.55, "This may have been all of us."],
      [2.6, 5.35, "One of us blew paint around a hand."],
    ],
  },
  {
    long: 4.6,
    date: { later: 67800 },
    near: { to: 1, when: [-0.4, 1.5] },
    says: [
      [
        0.75,
        4.55,
        "This year we learned it’s the\noldest cave art we know of.",
      ],
    ],
    picture: {
      id: "stencil",
      forms: 0,
      full: true,
      from: [0, 0.2],
      spread: 1.6,
      leaves: 4.4,
    },
  },
  {
    long: 2.9,
    date: { year: -8000 },
    sky: MEADOW,
    near: { to: 0.16, when: [-0.1, 0.9] },
    says: [[0.3, 2.7, "We started keeping cows."]],
  },
  {
    long: 4.6,
    date: { later: 10000 },
    near: { to: 1, when: [-0.2, 1.1] },
    says: [
      [0.3, 2.7, "We noticed one using a tool."],
      [2.9, 4.5, "Her name is Veronika."],
    ],
    picture: {
      id: "cow",
      loose: true,
      up: 0.08,
      forms: -0.1,
      spread: 0.7,
      opens: [1.3, 1.7],
      shuts: [4.3, 4.7],
      leaves: 4.4,
    },
  },
  {
    long: 3.3,
    date: { year: 79 },
    sky: EMBERS,
    says: [[0.4, 3.1, "Vesuvius burned a book shut."]],
    picture: {
      id: "spiral",
      drawn: true,
      forms: 0.1,
      spread: 0.6,
      from: [0, 0.4],
    },
  },
  {
    long: 4.5,
    date: { later: 1947 },
    sky: PAPYRUS,
    says: [
      [0.15, 2.45, "We read what’s left,\nwithout opening it."],
      [2.5, 4.5, "It’s about how we become better."],
    ],
    picture: { id: "greek", drawn: true, forms: 0, spread: 1.4, leaves: 4.3 },
  },
  {
    long: 4.3,
    date: { year: 1882 },
    sky: BLUE,
    says: [
      [0.4, 4.1, "We started a church. Nobody\nhere lived to see the top."],
    ],
    picture: {
      id: "church-outline",
      drawn: true,
      forms: 0.1,
      from: [0, -0.5],
      spread: 1,
    },
  },
  {
    long: 4.6,
    date: { later: 144 },
    says: [[1.7, 4.4, "You did."]],
    picture: {
      id: "church",
      forms: 0,
      keep: 1434,
      full: true,
      wide: [-1.808, -1.25, 1.392, 1.25],
      tall: [-1, -2.6, 1, 1.667],
      from: [0, -0.5],
      spread: 1.2,
      opens: [1.5, 2.6],
      shuts: [4.3, 4.8],
      leaves: 4.4,
    },
  },
  {
    long: 3.1,
    date: { year: 1908 },
    sky: TRACK,
    says: [[0.3, 2.9, "The first marathon record."]],
    picture: { id: "record-1908", drawn: true, forms: -0.2, spread: 0.5 },
  },
  {
    long: 4.3,
    date: { later: 118 },
    says: [
      [0.05, 2.3, "Two of us broke two hours."],
      [2.35, 4.25, "Sabastian Sawe\nand Yomif Kejelcha."],
    ],
    picture: {
      id: "record-2026",
      drawn: true,
      forms: 0,
      spread: 0.7,
      leaves: 4.2,
    },
  },
  {
    long: 4.1,
    date: { year: 2002 },
    sky: PALE,
    course: COUNTED,
    marked: {
      colour: RED,
      birds: [
        [0.7, 0],
        [1.5, 1500],
        [4, 1500],
        [5, 92],
        [9.4, 92],
        [9.7, 0],
      ],
    },
    says: [
      [
        0.3,
        3.9,
        "One disease, trachoma, could\nhave blinded 1.5 billion of us.",
      ],
    ],
  },
  {
    long: 5.4,
    date: { later: 24 },
    course: COUNTED,
    says: [
      [0.2, 1.95, "Now it’s 92 million."],
      [2, 5.35, "Eight countries were declared\nsafe from it this year."],
    ],
  },
  // The heart of it. Rings go by from the start; what comes in April is only the sound of them.
  {
    long: 5.9,
    date: { words: "Always" },
    sky: WATER,
    says: [[0.7, 5.3, "Some of us have\nbeen born deaf."]],
    pond: {
      forms: 0,
      leaves: 12,
      drops: [
        unheard(2.3, 0.7, -0.55, 0.1, 3),
        unheard(2.9, 0.6, 0.5, -0.9, 2),
        drop(5.4, 1, 0.05, 0.2, 0),
        drop(7, 0.7, -0.5, -0.6, 1),
        drop(7.8, 0.8, 0.6, 0.5, 2),
        drop(8.4, 0.6, -0.1, -2, 3),
        drop(8.9, 0.8, -0.7, 0.7, 0),
        drop(9.3, 0.7, 0.9, -1.4, 1),
        drop(9.7, 0.8, 0.2, 0.9, 2),
        drop(10, 0.7, -1.1, -1.7, 3),
        drop(10.3, 0.9, 0.5, -0.4, 1),
        drop(10.6, 0.9, -0.35, 0.3, 0),
        drop(10.9, 0.9, 1.2, -2.6, 2),
        drop(11.2, 1, 0, 0.9, 1),
      ],
    },
  },
  {
    long: 6.1,
    date: { words: "Since April" },
    says: [
      [0.5, 5.6, "There’s an approved medicine\nthat lets a few of us hear."],
    ],
  },
  {
    long: 5.1,
    date: { year: 1945 },
    sky: DESERT,
    says: [[0.4, 2.8, "The first nuclear explosion."]],
    flash: 1.5,
  },
  {
    long: 3.9,
    date: { later: 81 },
    sky: SPACE,
    says: [
      [0.4, 3.7, "Nine years since the last\nconfirmed one. That’s a record."],
    ],
    picture: {
      id: "days",
      closer: 0,
      forms: 1.4,
      from: [-1, 1],
      spread: 1.5,
      opens: [4.8, 5.7],
      shuts: [8.7, 9.4],
    },
  },
  {
    long: 4.9,
    date: { year: 2026, takes: 0 },
    sky: DAYLIT,
    turns: [0.1, 0.9],
    says: [
      [0.2, 4.8, "Our year, day by day, from\nnearly a million miles away."],
    ],
  },
  // Next year.
  {
    long: 4.1,
    date: { year: 2027, takes: 1 },
    course: {
      at: [0.1, 0.44, -0.1],
      room: [0.8, 0.4, 0.6],
      sway: [0.1, 0.05, 0.2],
    },
    sky: BEFORE_DAWN,
    turns: [0, 2.5],
    says: [[1.3, 3.9, "None of these has happened yet."]],
    picture: {
      id: "rings",
      drawn: true,
      forms: 0,
      from: [1, -1],
      spread: 1,
      lights: [
        { when: 4.1, seats: DAYS.all, colour: DIM },
        { when: 4.12, seats: DAYS.march, colour: GOLD },
        { when: 7.9, seats: DAYS.june, colour: GOLD },
        ...EACH,
        { when: 11.6, seats: DAYS.all, colour: DIM },
        { when: 11.61, seats: DAYS.august, colour: GOLD },
      ],
    },
  },
  {
    long: 3.7,
    date: { words: "By March" },
    says: [
      [0, 2.15, "Telescopes should see\na star explode."],
      [2.2, 3.65, "Again. The same one."],
    ],
    // The same flash, twice, in the same place.
    glare: {
      at: [0.64, 0.9],
      size: 0.13,
      when: [
        [0.9, 0],
        [1, 1.6],
        [1.7, 0],
        [2.3, 0],
        [2.4, 1.6],
        [3.3, 0],
      ],
    },
  },
  {
    long: 3.7,
    date: { words: "By June 28" },
    says: [
      [
        0.05,
        3.65,
        "Skin cancer patients could get\na drug designed for each one.",
      ],
    ],
    // (And then one of the days, on its own.)
    glare: {
      at: [0.197, 0.6],
      size: 0.09,
      when: [
        [3.7, 0],
        [4, 0.8],
        [4.5, 0.4],
        [5, 0],
      ],
    },
  },
  {
    long: 5.2,
    date: { words: "August 2" },
    sky: SPACE,
    turns: [0.2, 1.8],
    says: [
      [0.8, 5, "Over Egypt, the Moon will cover the Sun for six minutes."],
    ],
    picture: {
      id: "eclipse",
      forms: 0.9,
      from: [-0.587, 0.217],
      spread: 0.5,
      round: [0.03, 0.02],
      full: true,
      light: WHITE,
      first: [0.42, 0.5],
      opens: [8.6, 10.2],
      shuts: [10.2, 10.6],
      leaves: 10.2,
    },
    glare: {
      at: [0.7, 0.69],
      size: 0.5,
      when: [
        [8, 0],
        [8.3, 0.5],
        [8.9, 1],
        [9.6, 2.2],
        [10.1, 4],
        [10.3, 2.4],
        [10.8, 1.02],
        [11.4, 0],
      ],
    },
  },
  {
    long: 5.2,
    date: null,
    says: [[0.2, 2.9, "There’s no photograph of it yet."]],
  },
  {
    long: 4.6,
    date: null,
    sky: MORNING,
    turns: [-0.5, -0.49],
    born: { birds: 130, from: 0, until: 2.4, colour: ORANGE, big: 1.6 },
    says: [[0.6, 4.4, "And about 130 million of us will be new here."]],
  },
  {
    long: 7,
    // (It is still there when it stops.)
    says: [[1.2, 8, "See you next year."]],
    picture: {
      id: "stencil",
      drawn: true,
      up: 0.06,
      forms: -0.2,
      from: [0, -0.4],
      spread: 0.8,
      waves: { about: [-0.05, -0.22], by: 0.45, when: 2, times: 2, long: 0.95 },
    },
    signed: { when: 2.6, words: "Sources and credits: derekmeegan.com/2026" },
  },
];
