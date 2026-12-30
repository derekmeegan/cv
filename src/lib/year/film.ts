import { lerp3, mix, smooth, unit, type V3 } from "@/lib/fledge/math";
import { alive, NOW, turning } from "./ago";
import { Air, INK, PALE, type Look, type Photo } from "./air";
import { FAR } from "./camera";
import { Everyone, type Course, type Drop } from "./everyone";
import { birdsFor, photographOf, TALL } from "./picture";

/**
 * The film: the flock, told what to do and when. (What it is told, and what is
 * said meanwhile, is in data/film.ts.)
 *
 * It is the same every time, down to the last bird, because everything in it
 * goes by the film's own clock; so it can be played on the page as fast as the
 * screen can show it, or photographed a frame at a time and posted somewhere.
 */

export interface Sky {
  top: V3;
  low: V3;
  /** Whether the birds are pale on it (1) or ink (0). */
  night: number;
}

/**
 * What is written large: a year, which it turns to from the last one, and there
 * are as many birds as there were of us then; or how many years later it is, or
 * anything else, and everyone is here.
 */
export type Dated =
  | { year: number; takes?: number }
  | { later: number }
  | { words: string };

type Reach = [left: number, foot: number, right: number, top: number];

export interface Picture {
  id: string;
  /** When the first of them go; which corner fills first; how long until the last. */
  forms?: number;
  from?: [number, number];
  spread?: number;
  /** When it starts to open on to the photograph, and when it is open. */
  opens?: [from: number, until: number];
  shuts?: [from: number, until: number];
  /** From one place outward. */
  first?: [number, number];
  /** When they leave it. (Otherwise they go straight from it to the next.) */
  leaves?: number;
  /** It fills the frame, and what is said is said on it. Otherwise it leaves room for the words. */
  full?: boolean;
  /**
   * How far it goes on past the frame, for a window that is wider, or taller:
   * from and to, across and up, where the frame is -1 to 1 and -1.25 to 1.25.
   * (That is another file: church-wide.webp, church-tall.webp.)
   */
  wide?: Reach;
  tall?: Reach;
  /** And where it doesn't, that side of it comes apart into birds, as the foot does. */
  loose?: boolean;
  /** Only drawn, in whatever shows on that sky: ink, or chalk. */
  drawn?: boolean;
  /** How far up it is hung, so that what matters is above the words. */
  up?: number;
  /** How much nearer to it we get while it is there. */
  closer?: number;
  /** What is in the photograph and is not any of us: there all the time, behind them. */
  backing?: string;
  /** What it opens on to, if that is only light. */
  light?: V3;
  /** It opens out from here, like an iris: nobody crosses the middle of it on the way. */
  round?: [number, number];
  /** They are in it already, all but the one we are following. When that one goes. */
  last?: number;
  /** So many of them are in it already, from the picture before, and stay where they are. */
  keep?: number;
  /** Some of the places in it take another colour: which, and when. */
  lights?: { when: number; seats: [from: number, until: number]; colour: V3 }[];
  /** It waves: about where, how far, when, how many times, and how long each takes. */
  waves?: {
    about: [number, number];
    by: number;
    when: number;
    times: number;
    long: number;
  };
}

/** One idea, and the time it has. All in seconds, from when it starts. */
export interface Shot {
  long: number;
  /** What is written large from here on. Nothing, if null. */
  date?: Dated | null;
  says?: [from: number, until: number, words: string][];
  sky?: Sky;
  /** When it starts to be this sky, and when it is; and what it is in between. */
  turns?: [from: number, until: number, by?: Sky];
  /** How far off we are from here on, as a part of all the way; and when that changes. */
  near?: { to: number; when: [from: number, until: number] };
  picture?: Picture;
  /** We follow the first of them, from as near as this; and draw back again. */
  follows?: {
    near?: number;
    in?: [from: number, until: number];
    back: [from: number, until: number];
  };
  /** They lie on the water, and things fall on it. */
  pond?: { forms: number; leaves: number; drops: Drop[] };
  /** Some of us are another colour: how many, when. */
  marked?: { colour: V3; birds: [when: number, birds: number][] };
  /** So many who were not here before come to join it, in a color of their own. */
  born?: {
    birds: number;
    from: number;
    until: number;
    colour: V3;
    big?: number;
  };
  course?: Partial<Course>;
  glare?: {
    at: [number, number];
    size: number;
    when: [at: number, strength: number][];
  };
  /** A flash that is all there is to see for a moment, and scatters them. When. */
  flash?: number;
  /** Small, at the very end. */
  signed?: { when: number; words: string };
}

export interface Said {
  /** What is written large, and how much of it is there. */
  date:
    | { year: number }
    | { later: number; of: number }
    | { words: string }
    | null;
  shown: number;
  night: number;
  /** How long it has been there, and how long it has left. (The first thing of
   * all is there from the first; and what is to be signed is higher up.) */
  says: {
    words: string;
    since: number;
    left: number;
    first: boolean;
    high: boolean;
  } | null;
  signed: { words: string; shown: number } | null;
}

/** Somewhere for everyone to be; and what they open on to, if they do. */
export interface Shown {
  places: Float32Array;
  texture?: WebGLTexture;
  /** How far the photograph goes, when that is not only as far as the frame. */
  reach?: Reach | null;
}

/** What a window is, beside the film's own frame: that shape, near enough, or not. */
export function shapeOf(width: number, height: number) {
  const tall = height / width / TALL;
  return tall < 0.97 ? "wide" : tall > 1.03 ? "tall" : null;
}

/** Fetches every picture that some shots need, for a window of that shape, and hangs them ready. */
export async function picturesFor(
  shots: Shot[],
  air: Air,
  shape: ReturnType<typeof shapeOf>,
) {
  const photograph = async (id: string) => {
    const image = new Image();
    image.src = photographOf(id);
    await image.decode();
    return air.photograph(image);
  };
  const shown: Record<string, Shown> = {};
  const all = shots.flatMap(({ picture }) => (picture ? [picture] : []));
  await Promise.all(
    all.map(async (picture) => {
      const { id, opens, light, backing } = picture;
      const reach = shape && picture[shape];
      const hang = (name: string) =>
        photograph(reach ? `${name}-${shape}` : name);
      const [places, texture, behind] = await Promise.all([
        birdsFor(id),
        light ? air.light(light) : opens ? hang(id) : undefined,
        backing ? hang(backing) : undefined,
      ]);
      const kept = shown[id];
      shown[id] = {
        places,
        texture: texture ?? kept?.texture,
        reach: texture ? reach : kept?.reach,
      };
      if (backing)
        shown[backing] = { places: new Float32Array(0), texture: behind };
    }),
  );
  return shown;
}

/** The camera, from close enough to a bird to see its feathers. */
const NEAR = 0.135;
/** Where on the frame there are words, when there are. */
const WORDS = { from: 0.1, until: 0.3 };
/** Pictures are a little bigger than the frame, for the camera to move about in. */
const OVER = 1.045;
const STEP = 1 / 60;
const RUN_UP = 5.15;
/** One thing said this soon after another is the same breath. */
const BREATH = 1;
/** Birds of another colour are this much bigger: the fewer, the more. */
const MARKED = { few: 1.5, many: 0.6, all: 1500 };
/** How long a year takes to turn to another, and a number to count up. */
const TURNS = 0.8;
const COUNTS = 1;
/** A flash: how bright, how many seconds after. (Longer in going than it was in coming.) */
const FLASH: [number, number][] = [
  [0, 0],
  [0.07, 9],
  [0.3, 6],
  [1.1, 1.8],
  [2.2, 0.6],
  [3.6, 0],
];
const still = {
  eye: [0, 0, 9] as V3,
  ray: [0, 0, -1] as V3,
  reach: 0,
  fright: 0,
  wind: [0, 0, 0] as V3,
};

/** Room for words, under a picture. */
const FOOT: [number, number] = [-0.52, -0.3];
const FRAY = 0.84;
/** And at the sides, or the top, where there is more window than picture. */
const LOOSE = 0.3;

/** How strong something is at a time, from a list of times. */
function strong(when: [at: number, strength: number][], s: number) {
  if (s < when[0][0]) return 0;
  let j = when.length - 1;
  while (j > 0 && when[j][0] > s) j--;
  const [a, b] = [when[j], when[j + 1] ?? when[j]];
  return mix(a[1], b[1], smooth(a[0], Math.max(b[0], a[0] + 0.01), s));
}

const HOME: Course = {
  at: [0, 0.24, -0.1],
  room: [0.95, 0.64, 0.8],
  sway: [0.16, 0.12, 0.3],
};

export class Film {
  /** How long it all is. */
  readonly long: number;
  readonly starts: number[] = [];
  /** From when until when anything is being said. */
  private breaths: [from: number, until: number][] = [];
  private cues: [at: number, go: () => void][] = [];
  private next = 0;
  private steps = 0;
  private roomy = 1;

  constructor(
    readonly air: Air,
    readonly all: Everyone,
    readonly shots: Shot[],
    /** Every picture in it, ready to go. */
    private pictures: Record<string, Shown>,
  ) {
    let at = 0;
    for (const shot of shots) {
      this.starts.push(at);
      at += shot.long;
    }
    this.long = at;
    for (const [i, shot] of shots.entries()) {
      this.direct(shot, this.starts[i]);
      for (const [from, until] of shot.says ?? []) {
        const [a, b] = [from, until].map((s) => this.starts[i] + s);
        const last = this.breaths.at(-1);
        if (last && a - last[1] < BREATH) last[1] = b;
        else this.breaths.push([a, b]);
      }
    }
    this.cues.sort((a, b) => a[0] - b[0]);
    // They have been flying for a while when it begins.
    this.steps = -RUN_UP / STEP;
    all.time = -RUN_UP;
    while (this.steps < 0) this.step();
    this.cue();
  }

  get time() {
    return this.steps * STEP;
  }

  /** How long one step is. */
  readonly beat = STEP;

  /** Works out what the flock has to be told in one shot, and when. */
  private direct({ picture: p, born, pond }: Shot, from: number) {
    const { all, cues } = this;
    if (born) {
      const { birds, from: a, until: b } = born;
      const among = all.first(birds);
      cues.push([
        from,
        () =>
          all.gather((i, roll) => (among.has(i) ? a + (b - a) * roll : -1e3)),
      ]);
    }
    if (pond) {
      const drops = pond.drops.map((drop) => ({
        ...drop,
        when: from + drop.when,
      }));
      cues.push([from + pond.forms, () => all.pond(drops)]);
      cues.push([
        from + pond.leaves,
        () => all.release({ spread: 0.5, from: [0, 0] }),
      ]);
    }
    if (!p) return;
    const { places } = this.pictures[p.id];
    const forms = from + (p.forms ?? 0);
    // What shows on the sky there will be by the time they are in it.
    const colour = p.drawn
      ? lerp3(INK, PALE, Math.round(this.sky(forms + 1.5).night))
      : undefined;
    const where = {
      scale: OVER,
      offset: [0, p.up ?? 0] as [number, number],
      colour,
    };
    if (p.last !== undefined) {
      const first = RUN_UP * 0.6 + from + p.last;
      cues.push([
        -RUN_UP * 0.6,
        () => all.form(places, { ...where, spread: 0, hurry: 1, first }),
      ]);
    } else
      cues.push([
        forms,
        () =>
          all.form(places, {
            ...where,
            spread: p.spread ?? 1.2,
            from: p.from ?? [-1, 1],
            foot: p.full || p.drawn ? undefined : FOOT,
            keep: p.keep,
            round: p.round,
            // (Going last, the one we follow would cross that middle all alone.)
            first: p.round && 0.3,
          }),
      ]);
    for (const { when, seats, colour: lit } of p.lights ?? [])
      cues.push([from + when, () => all.tint(...seats, lit)]);
    if (p.leaves !== undefined)
      cues.push([
        from + p.leaves,
        () =>
          all.release({
            spread: 0.7,
            from: [-(p.from?.[0] ?? -1), -(p.from?.[1] ?? 1)],
          }),
      ]);
  }

  private cue() {
    while (this.next < this.cues.length && this.cues[this.next][0] <= this.time)
      this.cues[this.next++][1]();
  }

  /** On by a sixtieth of a second. */
  step() {
    this.cue();
    this.muster();
    const near = this.shots.some(({ flash }, i) => {
      const s = this.time - this.starts[i] - (flash ?? 1e6);
      return s >= 0 && s < 0.25;
    });
    this.all.hand = near
      ? { ...still, eye: [0, 0.2, 9], reach: 2, fright: 1 }
      : still;
    this.all.step(STEP);
    this.steps++;
  }

  /** What is written large: since when, and what the last year was before that. */
  private dated(t: number) {
    let now: Dated | null = null;
    let since = 0;
    let was = NOW;
    for (const [i, { date }] of this.shots.entries()) {
      if (date === undefined || t < this.starts[i]) continue;
      // (However many years later it was: that is always this year.)
      if (now) was = "year" in now ? now.year : NOW;
      now = date;
      since = t - this.starts[i];
    }
    return { now, since, was };
  }

  /** What year it is. */
  year(t = this.time) {
    const { now, since, was } = this.dated(t);
    if (!now || !("year" in now)) return NOW;
    const takes = now.takes ?? TURNS;
    return takes ? turning(was, now.year, smooth(0, takes, since)) : now.year;
  }

  /** How many of them are to be here, and how much sky they need. */
  private muster() {
    const { all, time } = this;
    all.here = alive(this.year());
    let course: Course = HOME;
    all.turned.by = 0;
    for (const [i, { course: own, long, picture }] of this.shots.entries()) {
      const s = time - this.starts[i];
      const w = picture?.waves;
      if (w && s > w.when && s < w.when + w.times * w.long + 0.6) {
        const beat = (s - w.when) / w.long;
        // It starts from rest, and comes to rest.
        const much =
          smooth(0, 0.3, beat) *
          (1 - smooth(w.times - 0.4, w.times + 0.25, beat));
        all.turned = {
          about: w.about,
          by: w.by * Math.sin(2 * Math.PI * beat) * much,
        };
      }
      if (own && (s >= 0 || !i) && s < long) course = { ...HOME, ...own };
    }
    // Fewer of them keep closer together; and nearer the middle, where we are looking.
    const want = Math.max(0.1, (all.here / all.count) ** 0.36);
    this.roomy += (want - this.roomy) * (1 - Math.exp(-STEP * 3));
    const k = this.roomy;
    const away = this.away(time);
    all.course = {
      at: course.at,
      room: course.room.map((v) => v * k) as V3,
      sway: course.sway.map((v) => v * Math.min(k + 0.15, away)) as V3,
    };
  }

  private sky(t: number): Sky {
    let now = this.shots[0].sky!;
    for (const [i, { sky, turns }] of this.shots.entries()) {
      if (!sky) continue;
      const [a, b, by] = turns ?? [0, 0.9];
      const k = smooth(a, b, t - this.starts[i]);
      if (k <= 0) continue;
      const to = (x: Sky, y: Sky, j: number): Sky => ({
        top: lerp3(x.top, y.top, j),
        low: lerp3(x.low, y.low, j),
        night: mix(x.night, y.night, j),
      });
      if (by) now = k < 0.5 ? to(now, by, k * 2) : to(by, sky, k * 2 - 1);
      else now = to(now, sky, k);
    }
    return now;
  }

  /** How far off we are, as a part of all the way. */
  private away(t: number) {
    let away = 0;
    for (const [i, { near }] of this.shots.entries())
      if (near)
        away = mix(
          away,
          Math.log(near.to),
          smooth(...near.when, t - this.starts[i]),
        );
    return Math.exp(away);
  }

  private camera(t: number) {
    const away = this.away(t);
    // (In toward the middle of them, which stays where it is on the frame.)
    const [x, y, z] = HOME.at;
    const home: V3 = [
      x + (0.03 * Math.sin(t * 0.3) - x) * away,
      y + (0.02 * Math.sin(t * 0.23) - y) * away,
      z + (FAR - z) * away,
    ];
    let near = NEAR;
    let back = 1;
    for (const [i, { follows: f }] of this.shots.entries()) {
      const s = t - this.starts[i];
      if (!f || s < (f.in?.[0] ?? 0)) continue;
      near = f.near ?? NEAR;
      back = f.in ? 1 - smooth(f.in[0], f.in[1], s) : 0;
      if (s > f.back[0]) back = smooth(f.back[0], f.back[1], s);
    }
    if (back >= 1)
      return { eye: home, ahead: [0, 0, -1] as V3, far: FAR * away };
    const bird = this.all.place(0, t);
    const far = Math.exp(mix(Math.log(near), Math.log(FAR * away), back));
    const k = Math.min(1, (far - NEAR) / (FAR * away - NEAR));
    const turn = 0.4 * (1 - back) * (1 - (near - NEAR) / (FAR - NEAR));
    const eye = lerp3(
      [
        bird[0] + Math.sin(turn) * far,
        bird[1] - 0.14 * far * (1 - back),
        bird[2] + Math.cos(turn) * far,
      ],
      home,
      k,
    );
    const aim = lerp3(bird, [home[0], home[1], home[2] - FAR * away], k);
    return {
      eye,
      ahead: unit([aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]]),
      far,
    };
  }

  /** How fast the camera is going, for how finely a frame has to be cut up. */
  rush(t = this.time) {
    const [a, b] = [this.camera(t), this.camera(t + STEP)];
    return (
      Math.hypot(
        a.eye[0] - b.eye[0],
        a.eye[1] - b.eye[1],
        a.eye[2] - b.eye[2],
      ) / STEP
    );
  }

  /** Everything there is to see, `late` seconds after the last step. */
  look(late = 0): Look {
    const t = this.time + late;
    const { width, height } = this.air;
    const { eye, ahead, far } = this.camera(t);
    let photo: Photo | null = null;
    let open = 0;
    let glare: Look["glare"] = null;
    let some: Look["some"] = null;
    for (const [i, shot] of this.shots.entries()) {
      const s = t - this.starts[i];
      const { picture: p, marked, born } = shot;
      if (p?.opens) {
        const [a, b] = p.opens;
        const [c, d] = p.shuts ?? [1e6, 1e6 + 1];
        const now = smooth(a, b, s) * (1 - smooth(c, d, s));
        const much = p.backing ? 1 - smooth(c, d + 0.7, s) : 0;
        if (now > 0 || much > 0) {
          open = now;
          const closer =
            1 + (p.closer ?? 0.05) * smooth(a - 1, d < 1e6 ? d : a + 7, s);
          const { texture, reach } = this.pictures[p.id];
          const [left, foot, right, top] = reach ?? [-1, -TALL, 1, TALL];
          const half = (OVER * closer) / 2;
          // Where there is more window than picture, it can't just stop.
          const shape = shapeOf(width, height);
          const [wide, tall] = [shape === "wide", shape === "tall"].map(Number);
          const loose = p.loose ? LOOSE : 0;
          const fades = p.full ? 0.1 : 0.05;
          photo = {
            texture: texture!,
            at: [
              (right + left) * half,
              (top + foot) * half + (p.up ?? 0),
              (right - left) * half,
              (top - foot) * half,
            ],
            fray: [wide * loose, wide * loose, p.full ? 0 : FRAY, tall * loose],
            fades: [wide * fades, tall * fades],
            backing: p.backing
              ? { texture: this.pictures[p.backing].texture!, much }
              : undefined,
            first: p.first,
          };
          // (Light goes on for ever.)
          if (p.light) photo.at = [0, 0, 9, 9];
        }
      }
      if (marked && s >= 0) {
        const birds = Math.round(strong(marked.birds, s));
        const { few, many, all } = MARKED;
        some = birds
          ? {
              share: this.all.share(birds),
              rest: 0,
              colour: marked.colour,
              lit: 1,
              big: mix(few, many, Math.min(1, birds / all)),
            }
          : null;
      }
      if (born && s >= 0)
        some = {
          share: this.all.share(born.birds),
          rest: 0,
          colour: born.colour,
          lit: 1,
          big: born.big,
        };
      if (shot.glare) {
        const { at, size, when } = shot.glare;
        const strength = strong(when, s);
        if (strength > 0) glare = { at, size, strength };
      }
      if (shot.flash !== undefined) {
        const strength = strong(FLASH, s - shot.flash);
        if (strength > 0) glare = { at: [0.5, 0.62], size: 1.6, strength };
      }
    }
    // (The nearer we are to one of them, the less there is of the rest.)
    if (!some && far < 1.5)
      some = {
        share: this.all.share(1),
        rest: 0.42 * (1 - smooth(0.2, 1.3, far)),
      };
    // As much is seen as fits a picture, whichever way the window is longer.
    const tall = Math.max(TALL, height / width);
    return {
      eye,
      ahead,
      fov: 2 * Math.atan(tall / FAR),
      ...this.sky(t),
      body: 0.0225,
      picture: 0.0185,
      open,
      photo,
      some,
      glare,
      hush: { ...WORDS, much: 0.88 * this.speaking(t) },
      near: far < FAR * 0.98 ? 0.4 : 0,
      haze: [2.9 * Math.min(1, far / FAR + 0.15), 0.42],
      late,
    };
  }

  /** Whether anything is being said, coming and going (0 to 1). */
  private speaking(t: number) {
    return Math.max(
      ...this.breaths.map(
        ([from, until]) =>
          smooth(from - 0.4, from + 0.3, t) *
          (1 - smooth(until - 0.3, until + 0.4, t)),
      ),
    );
  }

  /** What there is to read: the year, how much of that is showing, and what is being said. */
  says(t = this.time): Said {
    const { night } = this.sky(t);
    const { now, since } = this.dated(t);
    const said: Said = {
      date: null,
      shown: 1,
      night,
      says: null,
      signed: null,
    };
    if (now && "later" in now)
      said.date = {
        later: now.later * (1 - Math.max(0, 1 - since / COUNTS) ** 3),
        of: now.later,
      };
    else if (now && "year" in now) said.date = { year: this.year(t) };
    else said.date = now;
    // (A year is turned to, and a number counted up; anything else has to come from somewhere.)
    if (now && "words" in now) said.shown = smooth(0, 0.35, since);
    for (const [i, { says, flash, signed, date }] of this.shots.entries()) {
      const s = t - this.starts[i];
      // The first year of all comes in, and the last goes out.
      if (date && s >= 0 && !this.shots.slice(0, i).some((shot) => shot.date))
        said.shown = smooth(0, 0.4, s);
      // (Whatever is written is ink while the sky is white.)
      if (flash !== undefined)
        said.night *= 1 - smooth(0.6, 0.85, strong(FLASH, s - flash));
      if (signed && s >= signed.when)
        said.signed = {
          words: signed.words,
          shown: smooth(0, 0.6, s - signed.when),
        };
      for (const [from, until, words] of says ?? [])
        if (s >= from && s < until)
          said.says = {
            words,
            since: s - from,
            left: until - s,
            first: !i && !from,
            high: !!signed,
          };
    }
    return said;
  }
}
