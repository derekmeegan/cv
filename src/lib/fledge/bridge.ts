import { BRIDGE } from "./course";
import { HEAD, SURFACE } from "./glsl";
import type { V3 } from "./math";

/**
 * The Golden Gate Bridge, at about three quarters of its size, out of
 * straight pieces: boxes for the towers and the road, rods for everything
 * that hangs. It is built along x and then turned, so that coming across the
 * bay both legs of each tower show.
 */

export const TURN = 0.4;
const COS = Math.cos(TURN);
const SIN = Math.sin(TURN);

/** From along, and across, the bridge to the world, and back. */
export const outOf = (x: number, z: number): [number, number] => [
  x * COS + z * SIN,
  BRIDGE.z - x * SIN + z * COS,
];
export const into = (x: number, z: number): [number, number] => {
  const dz = z - BRIDGE.z;
  return [x * COS - dz * SIN, x * SIN + dz * COS];
};

export const BEAM_FLOATS = 12;
export const ROD_FLOATS = 8;

const PLACE = `
const vec4 BRIDGE = vec4(${COS.toFixed(6)}, ${SIN.toFixed(6)}, ${BRIDGE.z.toFixed(1)}, ${BRIDGE.deck.toFixed(1)});
vec3 toWorld(vec3 p) { return vec3(p.x * BRIDGE.x + p.z * BRIDGE.y, p.y, BRIDGE.z - p.x * BRIDGE.y + p.z * BRIDGE.x); }
vec3 turnToWorld(vec3 p) { return vec3(p.x * BRIDGE.x + p.z * BRIDGE.y, p.y, -p.x * BRIDGE.y + p.z * BRIDGE.x); }
`;

export const BEAM_VERTEX = `${HEAD}${PLACE}
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aFacing;
layout(location = 2) in vec4 iMiddle; // and what it is
layout(location = 3) in vec4 iHalf;   // half its size; how much narrower at the top
layout(location = 4) in vec4 iLean;   // turned about z; about y
out vec3 vPos;
out vec3 vNormal;
out vec3 vLocal;
flat out float vKind;
void main() {
  vec3 p = vec3(aAt.x, aAt.y * 2. - 1., aAt.z) * iHalf.xyz;
  p.xz *= mix(1., 1. - iHalf.w, aAt.y);
  vec3 n = aFacing;
  float c = cos(iLean.x), s = sin(iLean.x);
  p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy;
  c = cos(iLean.y); s = sin(iLean.y);
  p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz;
  vLocal = p;
  vec3 at = toWorld(iMiddle.xyz + p);
  at.y *= rise(vec3(at.x, 0., at.z));
  vPos = at;
  vNormal = turnToWorld(n);
  vKind = iMiddle.w;
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

/** International Orange. */
const ORANGE = `
const vec3 ORANGE = vec3(.455, .062, .030);
`;

export const BEAM_FRAGMENT = `${HEAD}${SURFACE}${ORANGE}
in vec3 vPos;
in vec3 vNormal;
in vec3 vLocal;
flat in float vKind;
void main() {
  vec3 n = normalize(vNormal);
  Surface s = surface(vPos, n);
  float far = distance(vPos, uEye.xyz);
  float wear = fbm(vec2(vPos.x + vPos.z, vPos.y * .35) * .35, 5);
  float streak = fbm(vec2((vPos.x - vPos.z) * 1.1, vPos.y * .05), 4);
  s.line = .8;
  if (vKind > 1.5) {
    // Concrete.
    s.flat_ = vec3(.86, .80, .70);
    s.colour = vec3(.36, .33, .29) * (.55 + .7 * wear) * mix(.45, 1., smoothstep(-2., 2.5, vPos.y));
    s.rough = .9;
  } else if (vKind > .5 && n.y > .7) {
    // The road.
    s.flat_ = vec3(.50, .50, .55);
    s.colour = vec3(.07) * (.7 + .6 * wear);
    s.rough = .85;
  } else {
    s.flat_ = vec3(.88, .25, .15);
    // Riveted plates, each a little different; rust where the water runs.
    vec2 plate = vec2(vLocal.x + vLocal.z, vLocal.y) / vec2(1.35, 3.3);
    vec2 f = fract(plate);
    vec2 soft = fwidth(plate) + 1e-4;
    float seen = 1. - smoothstep(.12, .5, max(soft.x, soft.y));
    float seam = min(1., smoothstep(0., .035, f.x) * smoothstep(1., .965, f.x) * smoothstep(0., .016, f.y) * smoothstep(1., .984, f.y));
    vec2 r = fract(plate * vec2(9., 22.)) - .5;
    float rivet = smoothstep(.30, .18, length(r)) * (1. - smoothstep(.10, .14, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y) * 2.4))) * (1. - smoothstep(20., 70., far));
    s.colour = ORANGE * (.72 + .5 * wear) * (.93 + .14 * hash2(floor(plate)));
    s.colour = mix(s.colour, vec3(.11, .030, .014), smoothstep(.58, .80, streak) * .55);
    s.colour *= mix(1., mix(.62, 1., seam), seen);
    s.colour *= 1. + rivet * .35;
    s.rough = mix(.46, .72, wear);
    s.n = normalize(n + rivet * vec3(r.x, r.y, r.x) * .5);
  }
  if (vKind > .2 && vKind < .4) {
    // Upright flutes, on the struts between the legs.
    float flute = sin((vPos.x * BRIDGE_FLUTE.x + vPos.z * BRIDGE_FLUTE.y) * 3.6);
    s.colour *= .84 + .2 * flute;
  }
  // Lamps at the foot of the towers, once the sun is going.
  s.glow = s.colour * vec3(1., .62, .34) * uSun.w * uSun.w * 2.6 * exp(-abs(vPos.y - ${(BRIDGE.deck + 9).toFixed(1)}) * .032) * step(vKind, .5);
  finish(s);
}`.replace(
  "in vec3 vLocal;",
  `in vec3 vLocal;\nconst vec2 BRIDGE_FLUTE = vec2(${SIN.toFixed(5)}, ${COS.toFixed(5)});`,
);

export const ROD_VERTEX = `${HEAD}${PLACE}
layout(location = 0) in vec3 aAt;   // round it, and along
layout(location = 1) in vec3 aFacing;
layout(location = 2) in vec4 iFrom; // one end; how thick
layout(location = 3) in vec4 iTo;   // the other; what it is
out vec3 vPos;
out vec3 vNormal;
flat out float vKind;
out float vThin;
void main() {
  vec3 a = toWorld(iFrom.xyz), b = toWorld(iTo.xyz);
  float k = rise(vec3((a.x + b.x) * .5, 0., (a.z + b.z) * .5));
  vec3 mid = mix(a, b, aAt.y);
  vec3 along = normalize(b - a);
  vec3 side = normalize(cross(along, abs(along.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.)));
  vec3 out_ = cross(side, along);
  vec3 n = side * aAt.x + out_ * aAt.z;
  mid.y *= k;
  // Never thinner than can be seen: instead, fainter.
  float least = distance(uEye.xyz, mid) * .62 / uLook.w;
  float r = max(iFrom.w, uMode.y > 0. ? least : 0.);
  vThin = clamp(iFrom.w / r, 0., 1.);
  vPos = mid + n * r;
  vNormal = n;
  vKind = iTo.w;
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const ROD_FRAGMENT = `${HEAD}${SURFACE}${ORANGE}
in vec3 vPos;
in vec3 vNormal;
flat in float vKind;
in float vThin;
void main() {
  Surface s = surface(vPos, normalize(vNormal));
  // Fainter, by leaving some of it out.
  if (vThin < .98 && grain(gl_FragCoord.xy) > mix(.35, 1., vThin)) discard;
  s.paper = mix(vec3(1.), INK, .8);
  s.line = 0.;
  s.clay = vec3(.92);
  s.flat_ = vec3(.88, .25, .15);
  s.colour = ORANGE * .95;
  s.rough = .5;
  if (vKind > .5) { s.flat_ = vec3(.93); s.colour = vec3(.5); }
  finish(s);
}`;

/** Lamps on the bridge, and cars going over it. */
export const LAMP_VERTEX = `${HEAD}${PLACE}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;    // along, up, across; how big
layout(location = 2) in vec4 iColor; // and how fast it goes along
out vec2 vAt;
out vec4 vGlow;
out float vFar;
void main() {
  float run = ${(2 * (BRIDGE.half + BRIDGE.side)).toFixed(1)};
  vec3 p = iAt.xyz;
  p.x = mod(p.x + iColor.w * uEye.w + run * .5, run) - run * .5;
  vec3 at = toWorld(p);
  float on = reached(5, at) * smoothstep(.15, .7, uSun.w);
  vec4 clip = uViewProj * vec4(at, 1.);
  float size = max(iAt.w * uLook.w / max(clip.w, 1.), 1.1);
  vGlow = vec4(iColor.rgb, on * min(1., pow(iAt.w * uLook.w / max(clip.w, 1.) / size, 1.2) + .1));
  vAt = aCorner;
  vFar = clip.w;
  clip.xy += aCorner * size * 2. * uScreen.zw * clip.w;
  gl_Position = on > 0. ? clip : vec4(2., 2., 2., 1.);
}`;

export function rodMesh(sides = 6) {
  const data: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    for (const y of [0, 1]) data.push(Math.cos(a), y, Math.sin(a), 0, 0, 0);
  }
  for (let i = 0; i < sides; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  return {
    base: { data: new Float32Array(data), layout: [3, 3] },
    index: new Uint32Array(index),
  };
}

const { half, side, height, deck } = BRIDGE;
/** Half the way between the two cables. */
const APART = 10.4;

/** How high the cable is, that far along. */
export function cable(x: number) {
  const a = Math.abs(x);
  const low = deck + 5;
  const high = height - 1.5;
  if (a <= half) return low + (high - low) * (a / half) ** 2;
  const t = (a - half) / side;
  return high + (deck + 1 - high) * t - 4 * 9 * t * (1 - t);
}

export function buildBridge() {
  const beams: number[] = [];
  const rods: number[] = [];
  const lamps: number[] = [];
  const beam = (middle: V3, size: V3, kind = 0, taper = 0, lean = 0, tip = 0) =>
    beams.push(
      ...middle,
      kind,
      size[0] / 2,
      size[1] / 2,
      size[2] / 2,
      taper,
      lean,
      tip,
      0,
      0,
    );
  const rod = (from: V3, to: V3, r: number, kind = 0) =>
    rods.push(...from, r, ...to, kind);

  for (const end of [-1, 1]) {
    const x = end * half;
    // The pier it stands on.
    beam([x, -6, 0], [34, 18, 56], 2, 0.06);
    beam([x, 4.4, 0], [26, 4, 46], 2);
    // Each leg gets thinner in steps, and each step is itself in steps.
    const steps: [from: number, to: number, long: number, wide: number][] = [
      [5, 54, 12.4, 8],
      [54, 92, 11, 7.1],
      [92, 122, 9.6, 6.3],
      [122, 148, 8.3, 5.5],
      [148, 170, 7, 4.7],
    ];
    for (const z of [-APART, APART]) {
      for (const [a, b, long, wide] of steps) {
        beam([x, (a + b) / 2, z], [long, b - a, wide * 0.72]);
        beam(
          [x, (a + b) / 2 - 0.8, z],
          [long * 0.76, b - a - 1.6, wide * 0.88],
        );
        beam([x, (a + b) / 2 - 1.6, z], [long * 0.5, b - a - 3.2, wide]);
      }
      beam([x, 171, z], [7.6, 2.4, 5.2], 0, 0.18);
      beam([x, 173.2, z], [4.4, 2.4, 3.4], 0, 0.3);
      beam([x, 176, z], [0.5, 4, 0.5]);
      lamps.push(x, 178.6, z, 1.15, 5, 0.35, 0.2, 0);
    }
    // Struts across, over the road: deep at the bottom of the tower, shallow
    // at the top, with stepped brackets under them.
    for (const [y, deep, long] of [
      [88, 10.5, 8.4],
      [118.5, 9, 7.4],
      [145, 7.8, 6.4],
      [166.4, 7, 5.4],
    ]) {
      beam([x, y, 0], [long, deep, APART * 2 - 3], 0.3);
      beam([x, y + deep / 2 - 0.5, 0], [long + 0.7, 1, APART * 2 - 3]);
      beam([x, y - deep / 2 + 0.5, 0], [long + 0.7, 1, APART * 2 - 3]);
      for (const z of [-1, 1])
        for (let i = 0; i < 3; i++)
          beam(
            [
              x,
              y - deep / 2 - 1.1 * i - 0.8,
              z * (APART - 3.4 - 0.1 * i + (i - 2) * -0.0 - (2 - i) * 1),
            ],
            [long * 0.8, 1.7, 1.6],
          );
    }
    // And crosses under it.
    for (const [a, b] of [
      [8, 27],
      [27, 46],
    ]) {
      const run = APART * 2 - 5;
      const rise = b - a;
      const tip = Math.atan2(run, rise);
      for (const s of [-1, 1])
        beam(
          [x, (a + b) / 2, 0],
          [4.4, Math.hypot(run, rise), 1.9],
          0,
          0,
          0,
          s * tip,
        );
      beam([x, b, 0], [6, 2.6, run + 1]);
    }
  }

  // The road, on its truss.
  const all = half + side;
  const panel = 11.4;
  const long = 2 * all;
  beam([0, deck, 0], [long + 180, 1.3, APART * 2 - 2], 1);
  for (const z of [-1, 1]) {
    beam([0, deck + 1.1, z * (APART - 1.4)], [long + 180, 1, 0.35]);
    beam([0, deck - 0.5, z * (APART - 0.7)], [long, 1.3, 0.8]);
    beam([0, deck - 6.6, z * (APART - 0.7)], [long, 1, 0.8]);
  }
  const panels = Math.floor(long / panel);
  for (let i = 0; i <= panels; i++) {
    const x = -all + i * panel;
    for (const z of [-APART + 0.7, APART - 0.7]) {
      beam([x, deck - 3.5, z], [0.6, 6.2, 0.55]);
      if (i < panels) {
        const s = i % 2 ? 1 : -1;
        beam(
          [x + panel / 2, deck - 3.5, z],
          [0.6, Math.hypot(panel, 6), 0.5],
          0,
          0,
          s * Math.atan2(panel, 6),
        );
      }
    }
    beam([x, deck - 6.6, 0], [0.6, 0.8, APART * 2 - 1.6]);
    if (i % 3 === 0)
      for (const z of [-1, 1]) {
        rod(
          [x, deck, z * (APART - 1.8)],
          [x, deck + 7, z * (APART - 1.8)],
          0.11,
        );
        lamps.push(x, deck + 7.2, z * (APART - 2.4), 0.95, 9, 5.2, 2, 0);
      }
  }

  // The cables, and what hangs from them.
  for (const z of [-APART, APART]) {
    const n = 150;
    for (let i = 0; i < n; i++) {
      const a = -all + (long * i) / n;
      const b = -all + (long * (i + 1)) / n;
      rod([a, cable(a), z], [b, cable(b), z], 0.62);
      rod([a, cable(a) + 1.4, z], [b, cable(b) + 1.4, z], 0.04);
    }
    for (let x = -all + panel; x < all; x += panel) {
      if (Math.abs(Math.abs(x) - half) < 7) continue;
      const top = cable(x);
      if (top < deck + 3) continue;
      rod([x - 0.4, deck, z], [x - 0.4, top, z], 0.075);
      rod([x + 0.4, deck, z], [x + 0.4, top, z], 0.075);
    }
  }

  // Where it comes ashore.
  for (const end of [-1, 1]) {
    for (const z of [-1, 1]) {
      beam([end * all, 36, z * 9], [15, 78, 8], 2, 0.05);
      beam([end * all, 77, z * 9], [11, 6, 6], 2, 0.2);
    }
    beam([end * all, 45, 0], [14, 5, 20], 2);
    for (let i = 1; i < 4; i++)
      beam([end * (all + i * 26), 22, 0], [4, 56, 15], 2);
  }

  // Cars: white one way, red the other.
  for (let i = 0; i < 130; i++) {
    const way = i % 2 ? 1 : -1;
    const x = -all + ((i * 7919) % 1000) * 0.001 * long;
    const lane = way * (2 + (i % 3) * 2.2);
    const speed = way * (15 + ((i * 31) % 7));
    lamps.push(
      x,
      deck + 1.5,
      lane,
      0.55,
      ...(way > 0 ? [7, 6, 4.4] : [6, 0.5, 0.2]),
      speed,
    );
  }
  return {
    beams: new Float32Array(beams),
    rods: new Float32Array(rods),
    lamps: new Float32Array(lamps),
  };
}
