import { type Course, SHORE } from "./course";
import { HEAD, SURFACE } from "./glsl";
import { PAINT } from "./letters";
import {
  cross,
  dice,
  dot,
  lerp3,
  mix,
  smooth,
  sub,
  unit,
  type V3,
} from "./math";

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
  /** How fast it goes, if it does. */
  speed?: number;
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
  car: 6,
  leaves: 7,
  trunk: 8,
};

export const BOX_FLOATS = 12;

export const BOX_VERTEX = `${HEAD}
layout(location = 0) in vec3 aAt;     // -1 to 1 across, 0 to 1 up
layout(location = 1) in vec3 aFacing;
layout(location = 2) in vec4 iPlace;  // middle, size across and along
layout(location = 3) in vec4 iTall;   // from, height, kind, number
layout(location = 4) in vec4 iMore;   // taper, turn, height of the ground, how fast it goes
out vec3 vPos;
out vec3 vNormal;
out vec4 vFace;  // along the wall, up it, how long, how high
out vec4 vRoof;  // where on the top of it, and how big that is
flat out vec4 vKind; // kind, number, side, height from the ground
void main() {
  vec2 middle = iPlace.xy;
  if (iMore.w != 0.) {
    // Traffic: round and round the same few blocks.
    float gone = iMore.w * uEye.w;
    if (abs(iMore.y) < .1) middle.y = -2175. - mod(-2175. - middle.y + gone, 765.);
    else middle.x = -600. + mod(middle.x + 600. + gone, 1200.);
  }
  float k = rise(vec3(middle.x, 0., middle.y));
  vec2 half_ = iPlace.zw * .5 * mix(1., 1. - iMore.x, aAt.y);
  vec2 at = aAt.xz * half_;
  float lean = iTall.y > 0. ? iMore.x * .5 / iTall.y : 0.;
  vec3 n = normalize(vec3(aFacing.x, abs(aFacing.x) * iPlace.z * lean + abs(aFacing.z) * iPlace.w * lean + aFacing.y, aFacing.z));
  float c = cos(iMore.y), s = sin(iMore.y);
  mat2 turn = mat2(c, s, -s, c);
  at = turn * at; n.xz = turn * n.xz;
  float up = iMore.z + iTall.x + aAt.y * iTall.y;
  bool afloat = iTall.z > 3.5 && iTall.z < 5.5;
  if (afloat) {
    k = max(0., reached(2, vec3(iPlace.x, 0., iPlace.y)));
    float roll = -.07 + sin(uEye.w * .9 + iTall.w * 40.) * .05;
    at += turn * vec2((up - SEA) * roll, 0.);
    up += sin(uEye.w * .7 + iTall.w * 17.) * .35;
  } else if (iTall.z > 6.5) {
    // Leaves move.
    at += sin(uEye.w * vec2(1.3, 1.7) + iTall.w * 40. + aAt.xz * 2.) * .09 * aAt.y;
  }
  vPos = vec3(middle.x + at.x, mix(afloat ? SEA - 40. : 0., up, k), middle.y + at.y);
  vNormal = n;
  bool sideways = abs(aFacing.x) > .5;
  vFace = vec4((sideways ? aAt.z * half_.y : aAt.x * half_.x), aAt.y * iTall.y + iTall.x, sideways ? iPlace.w : iPlace.z, iTall.x + iTall.y);
  vRoof = vec4(aAt.xz * half_, half_);
  vKind = vec4(iTall.z, iTall.w, aFacing.y > .5 ? 1. : 0., iTall.y);
  // Nothing at all until it comes up, or it would be a mark on the page.
  gl_Position = k > 0. ? uViewProj * vec4(vPos, 1.) : vec4(0., 0., 2., 1.);
}`;

export const BOX_FRAGMENT = `${HEAD}${SURFACE}${PAINT}
in vec3 vPos;
in vec3 vNormal;
in vec4 vFace;
in vec4 vRoof;
flat in vec4 vKind;

/** Boats, traffic and trees. */
void smallThings(inout Surface s, float kind, float seed, vec3 v) {
  if (kind < 4.5) {
    // A white hull with a stripe of something, and a deck.
    float high = vPos.y - SEA;
    vec3 stripe = painted(seed) * vec3(.55, .5, .55);
    s.flat_ = mix(vec3(.98), painted(seed), step(abs(high - 1.05), .22));
    s.colour = mix(vec3(.66, .66, .64), stripe * .5, smoothstep(.24, .18, abs(high - 1.05)));
    s.colour = mix(s.colour, vec3(.30, .20, .115), step(.75, s.n.y) * step(high, 2.6));
    s.colour = mix(s.colour, vec3(.16, .035, .03), step(high, .12));
    s.rough = .32;
  } else if (kind < 5.5) {
    // The sail, with the light coming through it.
    if (dot(s.n, v) < 0.) { s.n = -s.n; s.ng = -s.ng; }
    float seam = smoothstep(.06, .0, abs(fract(vPos.y * .42) - .5));
    s.flat_ = vec3(1., .985, .95);
    s.colour = vec3(.78, .765, .73) * (1. - .16 * seam);
    s.through = vec3(1., .90, .74) * (1. - .3 * seam);
    s.rough = .7;
  } else if (kind < 6.5) {
    // A car.
    float k = fract(seed * 7.31);
    vec3 paint = k < .30 ? vec3(.62, .63, .64) : k < .48 ? vec3(.035, .036, .04) : k < .62 ? vec3(.23, .24, .26) : k < .74 ? vec3(.42, .03, .025) : k < .86 ? vec3(.04, .10, .25) : vec3(.75, .42, .03);
    float high = vPos.y;
    bool cabin = vFace.y > 1.05;
    float glass = cabin && s.ng.y < .8 ? 1. : 0.;
    s.flat_ = mix(mix(vec3(.95), painted(seed), .8), vec3(.25, .33, .45), glass);
    s.colour = mix(paint, vec3(.012), glass);
    s.colour = mix(s.colour, vec3(.012), step(high, .42));
    s.rough = mix(.24, .06, glass);
    bool ends = abs(vRoof.y) > vRoof.w - .02 && !cabin;
    float lamps = ends ? smoothstep(.45, .6, abs(vRoof.x)) * smoothstep(.55, .62, high) * smoothstep(.92, .85, high) : 0.;
    s.glow = lamps * (vRoof.y > 0. ? vec3(2.2, .12, .05) : vec3(3., 2.7, 2.2)) * mix(.5, 2., uSun.w);
  } else if (kind < 7.5) {
    // Leaves.
    float leaf = noise(vPos.xz * 3.1 + vPos.y * 2.3) * .6 + noise(vPos.zy * 7.3 + vPos.x * 5.) * .4;
    s.n = normalize(s.n + (vec3(leaf, noise(vPos.xy * 5.7), noise(vPos.yz * 6.1)) - .5) * 1.5);
    vec3 green = mix(vec3(.028, .050, .016), vec3(.085, .125, .032), leaf);
    s.flat_ = mix(vec3(.33, .52, .30), vec3(.55, .66, .34), fract(seed * 3.7));
    s.colour = green * mix(.8, 1.35, fract(seed * 5.1));
    s.through = vec3(.10, .16, .03);
    s.ao = mix(.35, 1., smoothstep(.0, .7, s.ng.y * .5 + .5)) * mix(.6, 1., leaf);
    s.rough = .75;
  } else {
    s.flat_ = vec3(.45, .36, .30);
    s.colour = vec3(.07, .052, .04);
  }
  finish(s);
}

void main() {
  vec3 n = normalize(vNormal);
  Surface s = surface(vPos, n);
  float kind = vKind.x, seed = vKind.y;
  float far = distance(vPos, uEye.xyz);
  vec3 v = (uEye.xyz - vPos) / far;
  if (kind > 3.5) { smallThings(s, kind, seed, v); return; }
  s.ao = mix(.62, 1., smoothstep(-2., 40., vFace.y));
  float wear = fbm(vPos.xz * .21 + vPos.y * .17, 4);
  float seed2 = fract(seed * 7.77), seed3 = fract(seed * 23.3);

  if (vKind.z > .5) {
    // The top: gravel or felt, patched, with a wall round it.
    vec2 rim = vRoof.zw - abs(vRoof.xy);
    float edge = min(rim.x, rim.y);
    float wall = 1. - smoothstep(.75, .85, edge);
    float patch_ = step(.55, noise(floor(vRoof.xy / 5.5) + seed * 40.));
    s.flat_ = kind > 2.5 ? vec3(.55, .34, .30) : mix(vec3(.80, .77, .72), vec3(.92, .88, .80), wall);
    vec3 felt = mix(vec3(.21, .20, .19), vec3(.40, .385, .36), step(.45, seed2));
    felt *= mix(.82, 1.05, patch_) * (.65 + .7 * wear);
    felt *= mix(.62, 1., smoothstep(.8, 3.4, edge));
    s.colour = kind > 2.5 ? vec3(.10, .065, .055) * (.6 + .8 * wear) : mix(felt, vec3(.44, .42, .39), wall);
    s.rough = .92; s.ao = 1.;
    finish(s);
    return;
  }

  // What sort of front it has.
  bool punched = kind < .5 && seed2 < .42, piers = kind < .5 && seed2 >= .42 && seed2 < .74;
  vec2 bay = kind < .5 ? vec2(mix(2.7, 3.9, seed3), 3.9) : kind < 1.5 ? vec2(mix(1.5, 2.6, seed3), 4.1) : kind < 2.5 ? vec2(2.4, 4.4) : vec2(3.4, 3.4);
  bay.x = vFace.z / max(1., round(vFace.z / bay.x));
  vec2 cell = vec2(vFace.x + vFace.z * .5, vFace.y) / bay;
  vec2 f = fract(cell), id = floor(cell);
  vec2 soft = fwidth(cell) * .75 + 1e-4;
  float seen = 1. - smoothstep(.22, .8, max(soft.x, soft.y));
  vec2 lo = kind < .5 ? (punched ? vec2(.24, .20) : piers ? vec2(.17, .16) : vec2(.045, .30)) : kind < 1.5 ? vec2(.045, .055) : kind < 2.5 ? vec2(-.2, .36) : vec2(.30, .30);
  vec2 hi = 1. - lo;
  if (kind < .5 && !punched && !piers) hi.y = .84;
  if (kind > 1.5 && kind < 2.5) hi = vec2(1.2, .86);
  // At the street: tall windows, and somebody's sign.
  float shop = kind < 1.5 ? 1. - step(6.2, vFace.y) : 0.;
  if (shop > .5) {
    vec2 wide = vec2(vFace.z / max(1., round(vFace.z / 7.)), 6.2);
    cell = vec2(vFace.x + vFace.z * .5, vFace.y) / wide; f = fract(cell); id = floor(cell) + 71.;
    soft = fwidth(cell) * .75 + 1e-4; bay = wide;
    lo = vec2(.08, .06); hi = vec2(.92, .70);
  }
  vec2 m = smoothstep(lo - soft, lo + soft, f) * smoothstep(hi + soft, hi - soft, f);
  float whole = (min(hi.x, 1.) - max(lo.x, 0.)) * (hi.y - lo.y);
  float pane = mix(clamp(whole, 0., 1.), m.x * m.y, seen);
  float top = smoothstep(vFace.w - 3.2, vFace.w - 3., vFace.y);
  float corner = kind < .5 ? smoothstep(vFace.z * .5 - 1.3, vFace.z * .5 - 1.2, abs(vFace.x)) : 0.;
  pane *= (1. - top) * (1. - corner) * step(0., seed);

  vec3 paint = painted(seed);
  vec3 stone = seed3 < .26 ? vec3(.60, .53, .42) : seed3 < .46 ? vec3(.36, .19, .13) : seed3 < .70 ? vec3(.60, .585, .55) : seed3 < .86 ? vec3(.44, .41, .37) : vec3(.55, .42, .32);
  vec3 wall = kind > 2.5 ? paint * .82 : kind > 1.5 ? vec3(.80, .79, .76) : kind > .5 ? mix(vec3(.10, .115, .13), vec3(.34, .35, .36), step(.6, seed3)) : stone;
  s.flat_ = kind > 2.5 ? paint : kind > 1.5 ? vec3(.99, .97, .93) : kind > .5 ? mix(vec3(.45, .70, .78), vec3(.55, .62, .80), fract(seed * 3.1)) : mix(paint, stone, .35) * 1.05;
  s.flat_ = mix(s.flat_, s.flat_ * vec3(.42, .50, .66), pane * .8);

  // Floors show as a slight unevenness in the glass: no two panes hang true.
  vec3 tilt = (vec3(hash2(id + seed * 91.), hash2(id + 17. + seed * 53.), hash2(id + 41.)) - .5) * .026 * seen;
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
  float blind = step(.62, hash2(id * 3.1 + seed)) * step(1. - .7 * hash2(id + 9.), f.y) * (1. - shop);
  inside = mix(inside, vec3(1.5, 1.42, 1.28), blind);
  float lamp = max(step(mix(.95, .48, uSun.w), room), shop * step(.25, room));
  vec3 lit = inside * vec3(1., .66, .36) * lamp * mix(.55, 5.5, uSun.w) * (.4 + .6 * smoothstep(1., -.4, spot.z * .5));
  inside *= .18;

  // Up the front between the windows it is darker; and every so often, a ledge.
  float between = piers ? smoothstep(lo.x - soft.x, lo.x + soft.x, f.x) * smoothstep(hi.x + soft.x, hi.x - soft.x, f.x) * seen : 0.;
  float every = floor(mix(5., 11., seed3)) * 3.9;
  float ledge = kind < .5 ? smoothstep(.55, .45, abs(mod(vFace.y - 6.6, every) - .5)) * step(5., vFace.y) : 0.;
  vec3 face_ = wall * (.70 + .5 * wear);
  face_ *= 1. - .10 * smoothstep(.3, .8, noise(vec2(vFace.x * 1.3, vFace.y * .06) + seed * 9.));
  face_ = mix(face_, face_ * vec3(.42, .43, .46), between * .8);
  face_ = mix(face_, wall * 1.12, ledge);
  s.colour = mix(face_, inside, pane * (1. - ledge));
  pane *= 1. - ledge;
  s.colour = mix(s.colour, wall * (kind < .5 ? .95 : .55), top);
  if (seed < 0.) s.colour = mix(vec3(.30), vec3(.46, .45, .43), seed3) * (.7 + .4 * wear) * (1. - .4 * step(.5, fract(vFace.y * 2.2)) * step(.5, seed2));
  if (shop > .5 && seed > 0.) {
    float sign_ = smoothstep(.72, .74, f.y) * smoothstep(.93, .91, f.y) * step(.06, f.x) * step(f.x, .94);
    s.colour = mix(s.colour, painted(room + seed) * .5, sign_ * step(.35, room));
  }
  s.glow = lit * pane * mix(.35, 1., seen);
  s.rough = mix(kind > .5 && kind < 1.5 ? .35 : .82, .05, pane);
  s.n = normalize(n + tilt * pane);
  // Set back a little from the wall.
  float reveal = pane * (1. - smoothstep(0., .10, hi.y - f.y)) * seen;
  s.colour *= 1. - .6 * reveal;
  s.glow *= 1. - .5 * reveal;
  if (kind > .5 && kind < 1.5) {
    s.metal = pane * .30;
    vec3 tint = seed2 < .4 ? vec3(.34, .46, .52) : seed2 < .7 ? vec3(.30, .43, .42) : vec3(.42, .46, .50);
    s.colour = mix(s.colour, tint, pane * .5);
    // Every floor has a band that is not a window.
    float band = smoothstep(.26 + soft.y, .26, f.y) * pane * seen;
    s.colour = mix(s.colour, tint * .32, band * .8);
  }
  // Glass down among the buildings has the buildings in it.
  if (pane > 0. && uSpare.x < .5) {
    vec3 r = reflect(-v, s.n);
    float az = atan(r.x, -r.z) * 5.;
    float roofs = 40. + 120. * hash1(floor(az * 1.4 + vPos.x * .004) + 3.) * smoothstep(330., 90., abs(vPos.x + 30.));
    float hidden = smoothstep(roofs + 6., roofs - 6., vPos.y + max(r.y, 0.) * 130.) * pane * step(-2990., vPos.z);
    float grid_ = .72 + .28 * step(.4, fract(az * 9.)) * step(.4, fract((vPos.y + r.y * 130.) * .24));
    float fres = .06 + .94 * pow(1. - max(dot(v, s.n), 0.), 5.) + s.metal * .4;
    s.ao = mix(s.ao, .42, hidden);
    s.glow += hidden * fres * grid_ * (uSunlight.rgb * vec3(.115, .105, .092) * max(uSun.y, 0.) + vec3(.02, .025, .032)) * .8;
  }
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

type Meshed = {
  base: { data: Float32Array<ArrayBuffer>; layout: number[] };
  index: Uint32Array<ArrayBuffer>;
};

/** Joins points in rows into a surface, and works out which way it faces. */
function skin(rows: V3[][], out: number[], index: number[]) {
  const from = out.length / 6;
  const across = rows[0].length;
  rows.forEach((row, j) =>
    row.forEach((p, i) => {
      const a = row[Math.min(across - 1, i + 1)];
      const b = row[Math.max(0, i - 1)];
      const c = rows[Math.min(rows.length - 1, j + 1)][i];
      const d = rows[Math.max(0, j - 1)][i];
      const n = unit(cross(sub(a, b), sub(c, d)));
      out.push(...p, ...n.map((v) => (Number.isFinite(v) ? v : 0)));
    }),
  );
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < across - 1; i++) {
      const k = from + j * across + i;
      index.push(k, k + 1, k + across, k + 1, k + across + 1, k + across);
    }
}
const meshed = (data: number[], index: number[]): Meshed => ({
  base: { data: new Float32Array(data), layout: [3, 3] },
  index: new Uint32Array(index),
});

/**
 * A sloop, bow toward -z, with the water at a height of nothing: what is
 * hard about it, and its sails.
 */
export function boatMeshes(): [hull: Meshed, sails: Meshed] {
  const data: number[] = [];
  const index: number[] = [];
  const steps = 14;
  const beam = (t: number) =>
    1.75 *
    Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, 1 - t * 1.55), 2.1)), 0.8) *
    (1 - 0.32 * smooth(0.6, 1, t));
  const along = (t: number) => mix(-6.4, 5.6, t);
  const sheer = (t: number) => 1.75 + 0.75 * (1 - t) ** 2;
  for (const side of [-1, 1]) {
    const rows: V3[][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = beam(t);
      const rake = (1 - t) ** 3 * 0.9;
      rows.push(
        [
          [0, -0.9 + rake, 0.1],
          [0.62, -0.55 + rake, 0.6],
          [0.93, 0.2, 1],
          [1, 1, 1],
        ].map(
          ([x, y]) =>
            [
              side * w * x,
              y === 1 ? sheer(t) : y,
              along(t) + (y === 1 ? -(1 - t) * 0.7 : 0),
            ] as V3,
        ),
      );
      if (side < 0) rows[i].reverse();
    }
    skin(rows, data, index);
  }
  // The deck, the flat end of it, and somewhere to go below.
  const deck: V3[][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const z = along(t) - (1 - t) * 0.7;
    deck.push([
      [-beam(t), sheer(t) - 0.06, z],
      [beam(t), sheer(t) - 0.06, z],
    ]);
  }
  skin(deck.reverse(), data, index);
  const w1 = beam(1);
  skin(
    [
      [
        [-w1, -0.5, 5.6],
        [w1, -0.5, 5.6],
      ],
      [
        [-w1, sheer(1), 5.6],
        [w1, sheer(1), 5.6],
      ],
    ],
    data,
    index,
  );
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    lean = 0,
  ) => {
    const c: V3[] = [
      [-w, y, d],
      [w, y, d],
      [w, y, -d],
      [-w, y, -d],
      [-w, y, d],
    ].map(([a, b, e]) => [x + a, b, z + e]);
    const top = c.map(
      ([a, b, e]) =>
        [x + (a - x) * (1 - lean), b + h, z + (e - z) * (1 - lean)] as V3,
    );
    for (let i = 0; i < 4; i++)
      skin(
        [
          [c[i], c[i + 1]],
          [top[i], top[i + 1]],
        ],
        data,
        index,
      );
    skin(
      [
        [top[0], top[1]],
        [top[3], top[2]],
      ],
      data,
      index,
    );
  };
  block(0, 1.7, -0.2, 0.95, 0.72, 1.9, 0.12);
  block(0, 1.7, -1.5, 0.075, 15.6, 0.075, 0.3);
  block(0, 2.75, 1.3, 0.07, 0.14, 2.8);
  // The sails: bellied, and tighter toward the top.
  const cloth: number[] = [];
  const sewn: number[] = [];
  const sail = (tack: V3, clew: V3, head: V3, belly: number, roach: number) => {
    const rows: V3[][] = [];
    for (let j = 0; j <= 10; j++) {
      const v = j / 10;
      const row: V3[] = [];
      for (let i = 0; i <= 6; i++) {
        const u = i / 6;
        const luff = lerp3(tack, head, v);
        const leech = lerp3(clew, head, v);
        const p = lerp3(luff, leech, u);
        const full =
          Math.sin(Math.PI * Math.pow(u, 0.75)) *
          Math.sin(Math.PI * Math.min(1, 0.22 + v * 0.8)) *
          belly;
        row.push([
          p[0] + full * (1 - v * 0.5),
          p[1],
          p[2] + roach * u * Math.sin(Math.PI * v),
        ]);
      }
      rows.push(row);
    }
    skin(rows, cloth, sewn);
  };
  sail([0, 3, -1.4], [0.5, 2.95, 4], [0, 17, -1.4], 0.62, 0.5);
  sail([0, 2.5, -6.7], [0.75, 2.6, -0.9], [0, 15.4, -1.7], 0.7, -0.15);
  return [meshed(data, index), meshed(cloth, sewn)];
}

/** A lump of leaves. */
export function leafMesh(): Meshed {
  const data: number[] = [];
  const index: number[] = [];
  const rows: V3[][] = [];
  const random = dice(77);
  const lumps = Array.from({ length: 22 }, () => {
    const a = random() * Math.PI * 2;
    const y = random() * 1.7 - 0.7;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    return [Math.cos(a) * r, y, Math.sin(a) * r] as V3;
  });
  for (let j = 0; j <= 10; j++) {
    const b = (j / 10) * Math.PI;
    const row: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (-i / 14) * Math.PI * 2;
      const d: V3 = [
        Math.sin(b) * Math.cos(a),
        -Math.cos(b),
        Math.sin(b) * Math.sin(a),
      ];
      let r = 0.66;
      for (const l of lumps)
        r = Math.max(r, 0.66 + 0.36 * smooth(0.8, 1, dot(d, l)));
      row.push([d[0] * r, d[1] * r * 0.5 + 0.5, d[2] * r]);
    }
    rows.push(row);
  }
  skin(rows, data, index);
  return meshed(data, index);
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

  /** What is always on a roof. (No windows in it: that is what less than 0
   * says.) */
  const clutter = (
    x: number,
    z: number,
    w: number,
    d: number,
    from: number,
  ) => {
    const plain = () => ({ seed: -0.01 - random(), kind: KIND.stone, from });
    if (random() < 0.8)
      add({
        ...plain(),
        x: x + (random() - 0.5) * w * 0.4,
        z: z + (random() - 0.5) * d * 0.4,
        w: w * pick(0.18, 0.36),
        d: d * pick(0.18, 0.36),
        tall: pick(3, 5.5),
      });
    for (let i = 0; i < 5; i++)
      add({
        ...plain(),
        x: x + (random() - 0.5) * w * 0.8,
        z: z + (random() - 0.5) * d * 0.8,
        w: pick(1.6, 5),
        d: pick(1.6, 5),
        tall: pick(0.9, 2.2),
      });
  };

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
    clutter(x, z, w, d, from);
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
      const w = pick(40, 50);
      const d = pick(40, 50);
      const clear = off - w / 2;
      const high =
        Math.exp(-(((x + 40) / 330) ** 2)) *
        Math.exp(-(((z + 2560) / 330) ** 2));
      if (clear < 25) {
        // Under the way through: low enough to go over.
        const tall = pick(9, 21);
        add({ x, z, w, d, tall, kind: KIND.stone });
        clutter(x, z, w, d, tall);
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
        b.speed ?? 0,
      ],
      i * BOX_FLOATS,
    ),
  );
  return data;
}

/** Boats on the bay, in the way or nearly; and what is on the island. */
export function boats(course: Course) {
  const random = dice(1915);
  const out: Building[] = [];
  const afloat: Building[] = [];
  const spots: { x: number; z: number; r: number; tall: number }[] = [];
  for (let i = 0; i < 17; i++) {
    const z = mix(-3170, -4980, (i + random() * 0.6) / 17);
    const side = i % 2 ? 1 : -1;
    const x =
      course.x(z) + side * (i % 3 === 0 ? 17 : 30 + 130 * random() ** 1.5);
    const size = 0.85 + random() * 0.45;
    const turn = (random() - 0.5) * 1.5 + (i % 4 === 1 ? 2.4 : 0);
    // (Two across is one each way: the mesh is as big as it is.)
    afloat.push({
      x,
      z,
      w: 2 * size,
      d: 2 * size,
      from: -3,
      tall: size,
      kind: KIND.boat,
      seed: random(),
      taper: 0,
      turn,
    });
    spots.push({ x, z, r: 3.2 * size, tall: 17 * size });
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
  return { boxes: out, afloat, spots };
}

/** What goes on in the streets: cars, and trees along the sidewalks. */
export function streets(course: Course) {
  const random = dice(415);
  const boxes: Building[] = [];
  const leaves: Building[] = [];
  const plain = { from: 0, taper: 0, turn: 0 };
  const car = (x: number, z: number, turn: number, speed: number) => {
    const seed = random();
    const it = { x, z, turn, speed, seed, kind: KIND.car };
    boxes.push({ ...it, w: 1.86, d: 4.6, from: 0.32, tall: 0.76, taper: 0.05 });
    boxes.push({ ...it, w: 1.62, d: 2.7, from: 1.06, tall: 0.58, taper: 0.24 });
  };
  for (let k = -5; k <= 6; k++) {
    const x = k * 76;
    if (Math.abs(x - course.x(-2550)) > 320) continue;
    for (let i = 0; i < 26; i++) {
      // Two lanes each way; and parked, down both sides.
      const way = random() < 0.5 ? 1 : -1;
      const z = -2180 - random() * 760;
      if (random() < 0.45)
        car(
          x + way * (2.2 + (random() < 0.5 ? 0 : 0)),
          z,
          way > 0 ? 0 : 0.0001,
          way * (7 + (k & 3)),
        );
      else if (Math.abs(((((z + 38) % 76) + 76) % 76) - 38) < 26)
        car(x + way * 6.6, z, 0, 0);
    }
    for (let z = -2190; z > -2940; z -= 12.5) {
      const off = Math.abs(((((z + 38) % 76) + 76) % 76) - 38);
      if (off > 25 || random() < 0.35) continue;
      for (const side of [-1, 1]) {
        if (random() < 0.3) continue;
        const r = 2.3 + random() * 1.3;
        const at = { x: x + side * 10.3, z: z + random() * 2, seed: random() };
        boxes.push({
          ...plain,
          ...at,
          w: 0.36,
          d: 0.36,
          tall: 3.4,
          kind: KIND.trunk,
        });
        leaves.push({
          ...plain,
          ...at,
          w: 2 * r,
          d: 2 * r,
          from: 2.3,
          tall: r * 2.1,
          kind: KIND.leaves,
          turn: random() * 6,
        });
      }
    }
  }
  for (let k = -29; k >= -38; k--)
    for (let i = 0; i < 16; i++) {
      const way = random() < 0.5 ? 1 : -1;
      car(
        -560 + random() * 1120,
        k * 76 - 38 + way * 2.4,
        Math.PI / 2,
        way * (6 + (k & 3)),
      );
    }
  return { boxes, leaves };
}
