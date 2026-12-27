/**
 * What words look like. Every word the painter knows is listed here, under
 * the thing it paints: to teach it a new one, add the word to a line below
 * (and, for a new thing, draw it in things.ts or scene.ts).
 */

/** Places fill the picture; things stand in them. */
export const PLACES = [
  "sea",
  "mountain",
  "city",
  "forest",
  "field",
  "road",
  "snow",
  "room",
] as const;

export const THINGS = [
  "sun",
  "moon",
  "stars",
  "cloud",
  "rain",
  "lightning",
  "birds",
  "bridge",
  "lighthouse",
  "house",
  "train",
  "tree",
  "boat",
  "stairs",
  "door",
  "person",
  "horse",
  "dog",
  "fish",
  "flowers",
  "fire",
  "umbrella",
  "piano",
  "chair",
  "lamp",
  "clock",
  "book",
  "cup",
  "apple",
  "key",
  "eye",
  "hand",
] as const;

export type Place = (typeof PLACES)[number];
export type Thing = (typeof THINGS)[number];
export type Motif = Place | Thing;

const PAINTS: Record<Motif, string> = {
  sea: "sea ocean water tide wave waves harbour harbor shore beach coast bay lake river surf salt tides current foam drowned swim swimming flood",
  mountain:
    "mountain mountains hill hills cliff cliffs peak ridge valley summit rock rocks stone stones",
  city: "city town street streets building buildings tower towers rooftops traffic downtown office offices skyline avenue neighbours neighbors",
  forest: "forest woods wood trees branches pines pine undergrowth orchard",
  field:
    "field fields meadow grass garden lawn earth farm wheat summer park hay",
  road: "road path highway roads lane track miles",
  snow: "snow winter ice frost cold snowing frozen",
  room: "room kitchen wall walls ceiling floor indoors bedroom table inside hallway home",
  sun: "sun sunlight sunrise sunset sunshine",
  moon: "moon moonlight moonrise",
  stars: "stars star constellation constellations galaxy",
  cloud: "cloud clouds fog mist smoke steam haze",
  rain: "rain raining rained drizzle rainwater downpour",
  lightning: "lightning thunder",
  birds:
    "birds bird gull gulls crow crows swallows geese wings feather sparrow pigeons pigeon",
  bridge: "bridge bridges",
  lighthouse: "lighthouse beacon",
  house: "house houses cottage roof chimney barn window windows",
  train: "train trains railway carriage station platform tracks",
  tree: "tree oak willow leaf leaves branch root roots",
  boat: "boat boats ship ships sail sails sailor ferry oars",
  stairs: "stairs staircase steps ladder stair upstairs downstairs",
  door: "door doors doorway gate threshold",
  person:
    "person man woman somebody someone mother father child girl boy stranger brother sister grandmother uncle friend crowd people",
  horse: "horse horses mare",
  dog: "dog dogs hound puppy",
  fish: "fish fishes trout whale salmon",
  flowers:
    "flowers flower rose roses tulips tulip petals poppies poppy blossom bloom daisies",
  fire: "fire flame flames burning burn burned ember embers candle match matches ash",
  umbrella: "umbrella umbrellas",
  piano: "piano music song tune singing hum humming melody",
  chair: "chair chairs seat bench",
  lamp: "lamp lamps lantern lightbulb streetlamp bulb",
  clock:
    "clock clocks hour hours minute minutes watch o'clock time seconds second",
  book: "book books page pages letter letters sentence sentences paper novel library",
  cup: "cup tea coffee mug kettle spoon bowl glass",
  apple: "apple apples fruit pear orange oranges lemon peach plum",
  key: "key keys lock",
  eye: "eye eyes looking seeing stare staring",
  hand: "hand hands fingers finger palm fist",
};

/** How a word changes the air: the hour, the weather, the colour of it all. */
export interface Mood {
  /** 0 is midnight, 0.25 dawn, 0.5 noon, 0.75 dusk. */
  hour?: number;
  /** 0 is a flat calm, 1 is a gale. */
  storm?: number;
  tint?: [number, number, number];
}

const HOURS: [number, string][] = [
  [
    0,
    "midnight night dark darkness asleep sleep sleeping dream dreams dreaming moon stars moonlight insomnia black",
  ],
  [0.25, "dawn morning sunrise waking wake early breakfast"],
  [
    0.5,
    "noon day daylight afternoon sun bright sunlight summer sunshine lunch",
  ],
  [0.75, "dusk evening sunset twilight supper october late autumn"],
];

const STORMS: [number, string][] = [
  [
    0,
    "calm still quiet quietly slow slowly silence silent soft softly gentle asleep resting empty peace",
  ],
  [0.55, "wind windy rain running restless worry worried shaking hurry"],
  [
    1,
    "storm gale thunder lightning howling scream screaming furious anger angry wild drowned panic loud breaking",
  ],
];

const TINTS: [[number, number, number], string][] = [
  [[196, 52, 40], "red scarlet blood crimson rust"],
  [[226, 128, 44], "orange amber copper"],
  [[236, 190, 60], "yellow gold golden honey brass"],
  [[70, 138, 80], "green moss emerald"],
  [[42, 92, 178], "blue indigo cobalt"],
  [[122, 78, 160], "purple violet lilac"],
  [[228, 142, 160], "pink"],
  [[236, 236, 230], "white pale silver blank"],
  [[34, 34, 44], "black ink"],
  [[134, 138, 144], "grey gray"],
];

const paints = new Map<string, Motif>();
for (const [motif, line] of Object.entries(PAINTS) as [Motif, string][]) {
  for (const word of line.split(" "))
    if (!paints.has(word)) paints.set(word, motif);
}
const moods = new Map<string, Mood>();
const mood = (word: string, add: Mood) =>
  moods.set(word, { ...moods.get(word), ...add });
for (const [hour, line] of HOURS)
  for (const word of line.split(" ")) mood(word, { hour });
for (const [storm, line] of STORMS)
  for (const word of line.split(" ")) mood(word, { storm });
for (const [tint, line] of TINTS)
  for (const word of line.split(" ")) mood(word, { tint });

/** A word as it is looked up: no capitals, no punctuation. */
export const bare = (text: string) =>
  text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** A comma or a stop, which is in the stream but is not a word. */
export const isMark = (text: string) => /^[.,;:?!]+$/.test(text);

/** A word, or what is left of it without its ending. */
function lookup<T>(map: Map<string, T>, text: string): T | undefined {
  const word = bare(text);
  return (
    map.get(word) ??
    map.get(word.replace(/'?s$/, "")) ??
    map.get(word.replace(/es$/, "")) ??
    map.get(word.replace(/ies$/, "y"))
  );
}

export const motifOf = (text: string) => lookup(paints, text);
export const moodOf = (text: string) => lookup(moods, text);

const isPlace = new Set<string>(PLACES);
export const isThing = (motif: Motif): motif is Thing => !isPlace.has(motif);
