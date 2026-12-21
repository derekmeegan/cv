import { type Course, SHORE } from "./course";
import { HEAD, SURFACE } from "./glsl";
import { PAINT } from "./letters";
import { dice, mix } from "./math";

/**
 * Downtown, past the top of the page: a grid of streets with the flight's
 * way kept clear through it, a few buildings you would know, and the houses
 * going up the hills behind.
 */

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  /** Where it starts, and how high it is from there. */
  from: number;
  tall: number;
  /** See KIND. */
  kind: number;
  seed: number;
  /** How much narrower the top is than the bottom. */
  taper: number;
  /** Turned this far. */
  turn: number;
}

export const KIND = {
  /** Stone or brick, with windows in it. */
  stone: 0,
  glass: 1,
  /** The pyramid: bands of white. */
  white: 2,
  house: 3,
  boat: 4,
  sail: 5,
};

export const BOX_FLOATS = 12;

export const BOX_VERTEX = `${HEAD}
layout(location = 0) in vec3 aAt;     // -1 to 1 across, 0 to 1 up
layout(location = 1) in vec3 aFacing;
layout(location = 2) in vec4 iPlace;  // middle, size across and along
layout(location = 3) in vec4 iTall;   // from, height, kind, number
layout(location = 4) in vec4 iMore;   // taper, turn, height of the ground
out vec3 vPos;
out vec3 vNormal;
out vec4 vFace;  // along the wall, up it, how long, how high
flat out vec4 vKind; // kind, number, side, height from the ground
void main() {
  float k = rise(vec3(iPlace.x, 0., iPlace.y));
  vec2 half_ = iPlace.zw * .5 * mix(1., 1. - iMore.x, aAt.y);
  vec2 at = aAt.xz * half_;
  float lean = iTall.y > 0. ? iMore.x * .5 / iTall.y : 0.;
  vec3 n = normalize(vec3(aFacing.x, abs(aFacing.x) * iPlace.z * lean + abs(aFacing.z) * iPlace.w * lean + aFacing.y, aFacing.z));
  float c = cos(iMore.y), s = sin(iMore.y);
  mat2 turn = mat2(c, s, -s, c);
  at = turn * at; n.xz = turn * n.xz;
  float up = iMore.z + iTall.x + aAt.y * iTall.y;
  if (iTall.z > 3.5) {
    // Afloat.
    k = max(0., reached(2, vec3(iPlace.x, 0., iPlace.y)));
    float roll = sin(uEye.w * .9 + iTall.w * 40.) * .05;
    at.x += (up - SEA) * roll;
  }
  vPos = vec3(iPlace.x + at.x, mix(iTall.z > 3.5 ? SEA - 40. : 0., up, k), iPlace.y + at.y);
  vNormal = n;
  bool sideways = abs(aFacing.x) > .5;
  vFace = vec4((sideways ? aAt.z * half_.y : aAt.x * half_.x), aAt.y * iTall.y + iTall.x, sideways ? iPlace.w : iPlace.z, iTall.x + iTall.y);
  vKind = vec4(iTall.z, iTall.w, aFacing.y > .5 ? 1. : 0., iTall.y);
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const BOX_FRAGMENT = `${HEAD}${SURFACE}${PAINT}
in vec3 vPos;
in vec3 vNormal;
in vec4 vFace;
flat in vec4 vKind;
void main() {
  vec3 n = normalize(vNormal);
  Surface s = surface(vPos, n);
  float kind = vKind.x, seed = vKind.y;
  float far = distance(vPos, uEye.xyz);
  vec3 v = (uEye.xyz - vPos) / far;
  s.ao = mix(.5, 1., smoothstep(-2., 34., vFace.y));
  float wear = fbm(vPos.xz * .21 + vPos.y * .17, 4);

  if (kind > 3.5) {
    // Boats: a white hull, a white sail with the light coming through it.
    s.flat_ = kind > 4.5 ? vec3(1., .985, .95) : mix(vec3(.97), painted(seed), .5);
    s.colour = kind > 4.5 ? vec3(.72, .71, .68) : vec3(.55, .56, .57);
    s.through = kind > 4.5 ? vec3(.9, .82, .7) : vec3(0.);
    s.rough = .5; s.ao = 1.;
    finish(s);
    return;
  }
  if (vKind.z > .5) {
    s.flat_ = kind > 2.5 ? vec3(.55, .34, .30) : vec3(.80, .77, .72);
    s.colour = (kind > 2.5 ? vec3(.10, .065, .055) : vec3(.17, .165, .16)) * (.6 + .8 * wear);
    s.rough = .92; s.ao = 1.;
    finish(s);
    return;
  }
  vec2 bay = kind < .5 ? vec2(3.1, 4.) : kind < 1.5 ? vec2(1.9, 4.2) : kind < 2.5 ? vec2(2.4, 4.4) : vec2(3.4, 3.4);
  vec2 cell = vec2(vFace.x + vFace.z * .5, vFace.y) / bay;
  vec2 f = fract(cell), id = floor(cell);
  vec2 soft = fwidth(cell) * .75 + 1e-4;
  float seen = 1. - smoothstep(.22, .8, max(soft.x, soft.y));
  vec2 lo = kind < .5 ? vec2(.24, .22) : kind < 1.5 ? vec2(.055, .10) : kind < 2.5 ? vec2(-.2, .36) : vec2(.30, .30);
  vec2 hi = 1. - lo; if (kind > 1.5 && kind < 2.5) hi = vec2(1.2, .86);
  vec2 m = smoothstep(lo - soft, lo + soft, f) * smoothstep(hi + soft, hi - soft, f);
  float whole = (hi.x - lo.x) * (hi.y - lo.y);
  float pane = mix(clamp(whole, 0., 1.), m.x * m.y, seen);
  float top = smoothstep(vFace.w - 3.2, vFace.w - 3., vFace.y);
  pane *= 1. - top;
  if (kind < .5) pane *= step(5., vFace.y);

  vec3 paint = painted(seed);
  vec3 stone = mix(vec3(.62, .56, .47), vec3(.40, .25, .19), step(.62, fract(seed * 13.7)));
  stone = mix(stone, vec3(.66, .65, .62), step(.45, fract(seed * 5.3)) * .8);
  vec3 wall = kind > 2.5 ? paint * .82 : kind > 1.5 ? vec3(.80, .79, .76) : kind > .5 ? vec3(.13, .15, .17) : stone;
  s.flat_ = kind > 2.5 ? paint : kind > 1.5 ? vec3(.99, .97, .93) : kind > .5 ? mix(vec3(.45, .70, .78), vec3(.55, .62, .80), fract(seed * 3.1)) : mix(paint, stone, .35) * 1.05;
  s.flat_ = mix(s.flat_, s.flat_ * vec3(.42, .50, .66), pane * .8);

  // Floors show as a slight unevenness in the glass: no two panes hang true.
  vec3 tilt = (vec3(hash2(id + seed * 91.), hash2(id + 17. + seed * 53.), hash2(id + 41.)) - .5) * .022 * seen;
  // There are rooms behind them. (Where the eye meets the back wall.)
  vec3 along = abs(n.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
  vec3 into = vec3(dot(-v, along), -v.y, max(dot(-v, -n), .05));
  vec3 at = vec3(f * 2. - 1., 0.);
  vec3 size = vec3(bay * .5, 4.6);
  vec3 dir = into / size;
  vec3 hit = (sign(dir) - at) / dir; hit.z = 1. / dir.z;
  float t = min(hit.x, min(hit.y, hit.z));
  vec3 spot = at + dir * t;
  float room = hash2(id * 1.7 + seed * 131.);
  vec3 inside = mix(vec3(.10, .085, .07), vec3(.30, .27, .23), step(hit.z, min(hit.x, hit.y)) * (.5 + .5 * room));
  inside *= hit.y < min(hit.x, hit.z) && dir.y > 0. ? 1.8 : 1.;
  float blind = step(.62, hash2(id * 3.1 + seed)) * step(1. - .7 * hash2(id + 9.), f.y);
  inside = mix(inside, vec3(.42, .40, .36), blind);
  float lamp = step(mix(.93, .48, uSun.w), room);
  vec3 lit = inside * vec3(1., .62, .30) * lamp * mix(.7, 5.5, uSun.w) * (.4 + .6 * smoothstep(1., -.4, spot.z * .5));
  inside *= .16;

  s.colour = mix(wall * (.62 + .55 * wear), inside, pane);
  s.colour = mix(s.colour, wall * .55, top);
  s.glow = lit * pane * mix(.35, 1., seen);
  s.rough = mix(kind > .5 && kind < 1.5 ? .35 : .82, .05, pane);
  s.n = normalize(n + tilt * pane);
  // Set back a little from the wall.
  float reveal = pane * (1. - smoothstep(0., .12, f.y - lo.y)) * seen;
  s.colour *= 1. - .5 * reveal;
  s.metal = kind > .5 && kind < 1.5 ? pane * .25 : 0.;
  if (kind > .5 && kind < 1.5) s.colour = mix(s.colour, vec3(.35, .45, .52), pane * .5);
  finish(s);
}`;

/** A box to make copies of. */
export function boxMesh() {
  const data: number[] = [];
  const index: number[] = [];
  const face = (n: number[], u: number[], v: number[]) => {
    const at = data.length / 6;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const p = [0, 1, 2].map((k) => n[k] + u[k] * a + v[k] * b);
      data.push(p[0], p[1] * 0.5 + 0.5, p[2], ...n);
    }
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  face([1, 0, 0], [0, 0, -1], [0, 1, 0]);
  face([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  face([0, 0, 1], [1, 0, 0], [0, 1, 0]);
  face([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  face([0, 1, 0], [1, 0, 0], [0, 0, -1]);
  face([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  return {
    base: { data: new Float32Array(data), layout: [3, 3] },
    index: new Uint32Array(index),
  };
}

/** Builds it. `ground`: how high the land is at a place. */
export function build(
  course: Course,
  ground: (x: number, z: number) => number,
) {
  const out: Building[] = [];
  const random = dice(1906);
  const pick = (a: number, b: number) => mix(a, b, random());
  const add = (
    b: Partial<Building> & Pick<Building, "x" | "z" | "w" | "d" | "tall">,
  ) =>
    out.push({
      from: 0,
      kind: KIND.stone,
      seed: random(),
      taper: 0,
      turn: 0,
      ...b,
    });

  /** A tower that steps in as it goes up. */
  const tower = (x: number, z: number, w: number, d: number, tall: number) => {
    const seed = random();
    const kind = random() < 0.5 ? KIND.glass : KIND.stone;
    const steps = tall > 90 && kind === KIND.stone ? 3 : tall > 60 ? 2 : 1;
    let from = 0;
    for (let i = 0; i < steps; i++) {
      const share =
        steps === 1 ? 1 : i === steps - 1 ? 1 : 0.45 + 0.2 * random();
      const part = (tall - from) * share;
      add({ x, z, w, d, from, tall: part, kind, seed });
      from += part;
      w *= 0.74;
      d *= 0.74;
    }
    // What is always on a roof.
    if (random() < 0.8)
      add({
        x: x + w * 0.1,
        z,
        w: w * 0.4,
        d: d * 0.4,
        from,
        tall: 5,
        seed,
        kind: KIND.stone,
      });
    if (tall > 150 && random() < 0.6)
      add({
        x,
        z,
        w: 1.2,
        d: 1.2,
        from,
        tall: 34,
        taper: 0.8,
        seed,
        kind: KIND.stone,
      });
  };

  const lot = 76;
  const known = [
    { x: 126, z: -2768, r: 60 },
    { x: -142, z: -2464, r: 50 },
  ];
  for (let z = -2204; z > SHORE + 24; z -= lot)
    for (let x = -10 * lot + lot / 2; x < 11 * lot; x += lot) {
      const middle = course.x(z);
      const off = Math.abs(x - middle);
      if (known.some((k) => Math.hypot(k.x - x, k.z - z) < k.r)) continue;
      const w = pick(40, 54);
      const d = pick(40, 54);
      const clear = off - w / 2;
      const high =
        Math.exp(-(((x + 40) / 330) ** 2)) *
        Math.exp(-(((z + 2560) / 330) ** 2));
      if (clear < 25) {
        // Under the way through: low enough to go over.
        add({ x, z, w, d, tall: pick(9, 21), kind: KIND.stone });
        continue;
      }
      if (random() < 0.3 && high < 0.6) {
        for (const [sx, sz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          add({
            x: x + sx * 13.5,
            z: z + sz * 13.5,
            w: 25,
            d: 25,
            tall: pick(14, 34),
            kind: random() < 0.5 ? KIND.house : KIND.stone,
          });
        continue;
      }
      const near = Math.exp(-(((clear - 36) / 60) ** 2));
      tower(x, z, w, d, pick(26, 58) + high * pick(50, 190) + near * high * 46);
    }

  // The pyramid, and the round-shouldered one.
  add({
    x: 126,
    z: -2768,
    w: 52,
    d: 52,
    tall: 232,
    kind: KIND.white,
    taper: 0.93,
    seed: 0.3,
  });
  add({
    x: 126,
    z: -2768,
    w: 3.6,
    d: 3.6,
    from: 232,
    tall: 36,
    kind: KIND.white,
    taper: 0.9,
    seed: 0.3,
  });
  for (const side of [-1, 1])
    add({
      x: 126 + side * 9.5,
      z: -2768,
      w: 6.5,
      d: 9,
      from: 128,
      tall: 62,
      kind: KIND.white,
      taper: 0.5,
      seed: 0.3,
    });
  let w = 54;
  let from = 0;
  for (const [part, lean] of [
    [150, 0.05],
    [62, 0.1],
    [44, 0.17],
    [28, 0.26],
    [14, 0.34],
  ]) {
    add({
      x: -142,
      z: -2464,
      w,
      d: w,
      from,
      tall: part,
      taper: lean,
      kind: KIND.glass,
      seed: 0.71,
    });
    w *= 1 - lean;
    from += part;
  }
  // A clock tower where the ferries come in, and piers.
  add({ x: 74, z: -2925, w: 13, d: 13, tall: 58, seed: 0.45 });
  add({
    x: 74,
    z: -2925,
    w: 9,
    d: 9,
    from: 58,
    tall: 16,
    taper: 0.5,
    seed: 0.45,
  });
  add({ x: 74, z: -2925, w: 190, d: 22, tall: 13, seed: 0.45 });
  for (let i = 0; i < 9; i++) {
    const x = -330 + i * 92 + (i > 3 ? 90 : 0);
    if (Math.abs(x - course.x(SHORE - 40)) > 30)
      add({
        x,
        z: SHORE - 44,
        w: 26,
        d: 96,
        from: -2,
        tall: 9,
        kind: KIND.stone,
        seed: 0.46 + i * 0.001,
      });
  }

  // Houses up the hills, on the San Francisco side.
  for (let i = 0; i < 5200; i++) {
    const z = pick(1200, -5150);
    const x = z > SHORE ? pick(-790, -2300) : pick(-420, -2300);
    const h = ground(x, z);
    if (h < 3 || h > 150) continue;
    if (z < -4300 && random() < 0.75) continue;
    // In rows, as they are.
    const gx = Math.round(x / 17) * 17;
    const gz = Math.round(z / 46) * 46 + (random() < 0.5 ? -9 : 9);
    const y = ground(gx, gz);
    if (y < 3) continue;
    add({
      x: gx,
      z: gz,
      w: 15.5,
      d: pick(15, 20),
      from: -7,
      tall: 7 + pick(8, 17),
      kind: KIND.house,
    });
  }
  return out;
}

export function boxData(
  list: Building[],
  ground: (x: number, z: number) => number,
) {
  const data = new Float32Array(list.length * BOX_FLOATS);
  // From the start of the flight to the end, so that what is behind can be
  // left out.
  list.sort((a, b) => b.z - a.z);
  list.forEach((b, i) =>
    data.set(
      [
        b.x,
        b.z,
        b.w,
        b.d,
        b.from,
        b.tall,
        b.kind,
        b.seed,
        b.taper,
        b.turn,
        b.kind === KIND.house ? ground(b.x, b.z) : 0,
        0,
      ],
      i * BOX_FLOATS,
    ),
  );
  return data;
}

/** Boats on the bay: [boxes], in the way or nearly. */
export function boats(course: Course) {
  const random = dice(1915);
  const out: Building[] = [];
  const spots: { x: number; z: number; r: number; tall: number }[] = [];
  for (let i = 0; i < 15; i++) {
    const z = mix(-3180, -4980, (i + random() * 0.6) / 15);
    const side = i % 2 ? 1 : -1;
    const x = course.x(z) + side * (i % 3 === 0 ? 17 : 34 + 120 * random());
    const seed = random();
    const turn = (random() - 0.5) * 1.6;
    const size = 0.8 + random() * 0.5;
    const at = (b: Partial<Building>) =>
      out.push({
        x,
        z,
        w: 0,
        d: 0,
        from: 0,
        tall: 0,
        kind: KIND.boat,
        seed,
        taper: 0,
        turn,
        ...b,
      });
    at({ w: 3.1 * size, d: 12 * size, from: -4, tall: 2.6, taper: -0.22 });
    at({ w: 0.24, d: 0.24, from: -2, tall: 19 * size });
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const aft = 2.3 * size;
    at({
      kind: KIND.sail,
      w: 0.12,
      d: 4.7 * size,
      from: -0.2,
      tall: 16 * size,
      taper: 0.93,
      x: x - s * aft,
      z: z + c * aft,
    });
    at({
      kind: KIND.sail,
      w: 0.12,
      d: 4 * size,
      from: -0.6,
      tall: 13 * size,
      taper: 0.93,
      x: x + s * aft * 1.1,
      z: z - c * aft * 1.1,
    });
    spots.push({ x, z, r: 3.4 * size, tall: 16 * size });
  }
  // On the island: the cell house, and the light.
  const rock = (b: Partial<Building>) =>
    out.push({
      x: 372,
      z: -3775,
      w: 10,
      d: 10,
      from: 0,
      tall: 10,
      kind: KIND.stone,
      seed: 0.5,
      taper: 0,
      turn: 0,
      ...b,
    });
  rock({ w: 74, d: 22, from: 12, tall: 23 });
  rock({ x: 420, w: 16, d: 16, from: 12, tall: 17 });
  rock({ x: 326, w: 15, d: 18, from: 10, tall: 16 });
  rock({
    x: 416,
    z: -3752,
    w: 4.4,
    d: 4.4,
    from: 12,
    tall: 38,
    taper: 0.3,
    kind: KIND.white,
  });
  return { boxes: out, spots };
}
