import { clamp, curve, dice, mix, type V3 } from "./math";

/**
 * Where the flight goes, and what is on the way.
 *
 * The page is laid down flat with its foot at z = 0, and the way up it is
 * the way ahead: toward less z. Past the top of the page is downtown, then
 * the bay, then the bridge with the sun going down behind it (which is the
 * right way round: west through the Golden Gate). North is to the right.
 */

/** How long the page is in the world, whatever it is on the screen. */
export const PAGE = 2100;
/** Where the land stops. */
export const SHORE = -2960;
export const BRIDGE = {
  z: -5400,
  /** Half the way between the towers. */
  half: 480,
  /** From the towers to the ends of the cables. */
  side: 250,
  height: 172,
  deck: 52,
};
/** Where it ends: over the ocean, looking at the sun. */
export const END = -6900;

export const STAGES = [
  { name: "Page", z: 0 },
  { name: "Depth", z: -400 },
  { name: "Light", z: -1040 },
  { name: "Color", z: -1690 },
  { name: "Detail", z: -2370 },
  { name: "Air", z: -3330 },
  { name: "Sunset", z: -4430 },
] as const;

/** How near to going through the middle of a gate counts. */
export const GATE = 13;

export interface Gate {
  at: V3;
  size: number;
  /** Which wave it lets go. */
  wave: number;
  passed: boolean;
  misses: number;
}
export interface Mote {
  at: V3;
  taken: boolean;
  /** Seconds since it was, for the drawing. */
  since: number;
  /** Which leg of the course it is on. */
  leg: number;
}

export interface Course {
  x: (z: number) => number;
  y: (z: number) => number;
  /** How far to the side, and up and down, the bird may go from the middle. */
  wide: (z: number) => number;
  tall: (z: number) => number;
  gates: Gate[];
  motes: Mote[];
}

/**
 * The course. `start` is where on the page the bird was sitting, and `name`
 * where the name at the top is: it flies over that on its way out. `room` is
 * how much of the way across to use, 0 to 1.
 */
export function course(start: number, name: number, room = 1): Course {
  // Curves run the way the flight does, so by how far along.
  const along = (points: [number, number][]) => {
    const f = curve(points);
    return (z: number) => f(-z);
  };
  const x = along([
    [0, start],
    [170, mix(start, -120, 0.3)],
    [400, -100],
    [700, -20],
    [1040, -130],
    [1360, -40],
    [1690, -170],
    [2000, name * 0.8],
    [2190, name * 0.5],
    [2370, -20],
    [2540, 62],
    [2720, -34],
    [2960, 0],
    [3330, 50],
    [3720, 205],
    [4100, 130],
    [4430, 20],
    [4860, 95],
    [5250, 250],
    [5400, 292],
    [5640, 270],
    [6050, 130],
    [6600, 40],
    [7000, 30],
  ]);
  const y = along([
    [0, 34],
    [200, 74],
    [400, 66],
    [600, 44],
    [820, 33],
    [1040, 34],
    [1360, 33],
    [1690, 36],
    [2000, 46],
    [2370, 46],
    [2540, 52],
    [2720, 48],
    [2960, 36],
    [3330, 17],
    [3720, 13],
    [4100, 19],
    [4430, 27],
    [4860, 13],
    [5250, 19],
    [5400, 24],
    [5520, 40],
    [5800, 118],
    [6150, 196],
    [6600, 236],
    [7000, 250],
  ]);
  const whole = along([
    [0, 20],
    [300, 46],
    [1900, 50],
    [2250, 34],
    [2800, 26],
    [3100, 60],
    [4400, 74],
    [5200, 60],
    [5450, 46],
    [5900, 70],
  ]);
  // (Among the towers there is none to spare.)
  const wide = (z: number) => {
    const w = whole(z);
    return Math.max(Math.min(w, 28), w * room);
  };
  const tall = along([
    [0, 8],
    [300, 13],
    [1900, 18],
    [2700, 24],
    [3100, 22],
    [4400, 16],
    [5200, 13],
    [5450, 14],
    [6000, 40],
  ]);

  const gates = STAGES.slice(1).map(
    (stage, wave): Gate => ({
      at: [x(stage.z), y(stage.z), stage.z],
      size: GATE,
      wave,
      passed: false,
      misses: 0,
    }),
  );

  // The things to catch: strung along the way in lines that swing about, so
  // that following them is a flight worth taking.
  const motes: Mote[] = [];
  const random = dice(7);
  const ends = [...STAGES.map((s) => s.z), END + 260];
  for (let leg = 0; leg < STAGES.length; leg++) {
    const from = ends[leg] - (leg ? 130 : 110);
    const to = ends[leg + 1] + 90;
    const strings = Math.max(1, Math.round((from - to) / 210));
    for (let s = 0; s < strings; s++) {
      const a = mix(from, to, s / strings);
      const b = mix(from, to, (s + 0.74) / strings);
      const n = 6;
      const swing = (random() < 0.5 ? -1 : 1) * (0.35 + 0.45 * random());
      const lift = (random() - 0.5) * 1.1;
      const turn = 0.7 + random() * 0.9;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const z = mix(a, b, t);
        const bend = Math.sin(Math.PI * (t * turn + 0.15));
        motes.push({
          at: [
            x(z) + swing * wide(z) * bend,
            Math.max(
              y(z) + tall(z) * 0.75 * lift * Math.cos(Math.PI * t * turn),
              3,
            ),
            z,
          ],
          taken: false,
          since: 0,
          leg,
        });
      }
    }
  }
  return { x, y, wide, tall, gates, motes };
}

/** Where a gate goes when it has been flown past: further on, and wider. */
export function again(gate: Gate, c: Course, z: number) {
  gate.misses++;
  gate.size = GATE * (1 + 0.7 * gate.misses);
  const next = z - 190;
  gate.at = [c.x(next), c.y(next), next];
}

/** How far down to look: over the page, enough to read it. */
export const stoop = curve([
  [0, 34],
  [350, 30],
  [650, 17],
  [1100, 13],
  [1800, 11],
  [2300, 3],
  [2900, 0],
]);

/** Which leg of the course this is on. */
export function legAt(z: number) {
  let leg = 0;
  while (leg < STAGES.length - 1 && z < STAGES[leg + 1].z) leg++;
  return leg;
}

export const progress = (z: number) => clamp(z / END);
