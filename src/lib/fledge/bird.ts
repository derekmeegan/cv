import { HEAD, SURFACE } from "./glsl";

/**
 * The bird: a pigeon, feather by feather.
 *
 * Its measurements, and the way it beats its wings, are those of the drawn
 * birds on the About page (components/birds/draw.ts), so that in ink the two
 * are the same bird. Everything is in body lengths: x out to its right, y out
 * of its back, z the way it is going.
 */

/** Shoulder to wrist, wrist to tip. */
const ARM = 0.42;
const WRIST = 0.2;

/** Numbers for each one: see the attributes in BIRD_VERTEX. */
export const BIRD_FLOATS = 16;

export const BIRD_VERTEX = `${HEAD}
layout(location = 0) in vec3 aAt;
layout(location = 1) in vec3 aFacing;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec2 aPart;  // which part of it; which one of those
layout(location = 4) in vec4 iPlace; // where, and how long
layout(location = 5) in vec4 iAhead; // which way it is going; how far through a beat
layout(location = 6) in vec4 iBack;  // which way its back is; how hard it is beating
layout(location = 7) in vec4 iPose;  // beating or gliding; pulled in; tail spread; a number of its own
out vec3 vPos;
out vec3 vNormal;
out vec3 vRest;
out vec2 vUv;
flat out vec2 vPart;
flat out float vSeed;
const float ARM = ${ARM};
const float WRIST = ${WRIST};

mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

void main() {
  vec3 q = aAt, n = aFacing;
  float flap = iPose.x, fold = iPose.y, power = iBack.w;
  float beat = iAhead.w - .35 * sin(iAhead.w);
  if (aPart.x > .5 && aPart.x < 2.5) {
    float side = sign(q.x);
    q.x = abs(q.x); n.x *= side;
    float arm = mix(.17, .08 + .82 * power * sin(beat), flap);
    float hand = mix(-.05, -.10 + .90 * power * sin(beat - .9), flap);
    float tuck = flap * max(0., cos(beat - .3)) * .55;
    // The hand feathers give a little, against the air.
    float give = smoothstep(ARM, ARM + .6, q.x);
    q.y += give * give * (.05 + .16 * flap * power * cos(beat - 2.6));
    // Turned so that it cuts down and forward, and comes up feathered.
    float pitch = -.34 * flap * power * cos(beat - .5) * smoothstep(.0, .9, q.x);
    q.yz = turned(pitch) * (q.yz - vec2(0., .12)) + vec2(0., .12);
    n.yz = turned(pitch) * n.yz;
    float w = smoothstep(ARM - .09, ARM + .09, q.x);
    // The hand, about the wrist.
    vec3 h = q - vec3(ARM, 0., WRIST), hn = n;
    mat2 sweep = turned(-(fold * 1.05 + tuck));
    h.xz = sweep * h.xz; hn.xz = sweep * hn.xz;
    mat2 lift = turned(hand);
    h.xy = lift * h.xy; hn.xy = lift * hn.xy;
    // The arm, about the shoulder.
    vec3 a = q - vec3(.06, 0., .1), an = n;
    mat2 reach = turned(fold * .55 + tuck * .4);
    a.xz = reach * a.xz; an.xz = reach * an.xz;
    vec3 wrist = vec3(ARM - .06, 0., WRIST - .1);
    wrist.xz = reach * wrist.xz;
    mat2 raise = turned(arm);
    a.xy = raise * a.xy; an.xy = raise * an.xy;
    wrist.xy = raise * wrist.xy;
    q = mix(a, wrist + h, w) + vec3(.06, .035, .1);
    n = normalize(mix(an, hn, w));
    q.x *= side; n.x *= side;
  } else if (aPart.x > 2.5 && aPart.x < 3.5) {
    // The tail: a fan, opened to slow down or turn.
    float a = aPart.y * (.055 + .62 * iPose.z);
    q.z += .23; 
    q.xz = turned(a) * q.xz;
    q.y += abs(aPart.y) * -.03 * iPose.z - .10 * iPose.z * -q.z;
    q.z -= .23;
  }
  vec3 ahead = iAhead.xyz, back = iBack.xyz, right = cross(ahead, back);
  vRest = aAt; vUv = aUv; vPart = aPart; vSeed = iPose.w;
  vPos = iPlace.xyz + iPlace.w * (q.x * right + q.y * back + q.z * ahead);
  vNormal = n.x * right + n.y * back + n.z * ahead;
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const BIRD_FRAGMENT = `${HEAD}${SURFACE}
in vec3 vPos;
in vec3 vNormal;
in vec3 vRest;
in vec2 vUv;
flat in vec2 vPart;
flat in float vSeed;

/** Small feathers lying over one another: how far down one, and which. */
vec3 lapped(vec2 p) {
  vec3 best = vec3(9.);
  for (int i = 0; i < 3; i++) {
    float row = ceil(p.y) + float(i) - 1.;
    float shift = mod(row, 2.) * .5;
    float col = floor(p.x + shift);
    vec2 d = vec2(p.x + shift - col - .5, row + .55 - p.y);
    float r = length(d * vec2(1.25, .82));
    if (d.y > 0. && r < 1. && float(i) < best.z) best = vec3(r, hash2(vec2(col, row)), float(i));
  }
  return best;
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye.xyz - vPos);
  bool under = dot(n, v) < 0.;
  if (under) n = -n;
  Surface s = surface(vPos, n);
  s.paper = INK;
  s.line = 0.;
  s.ao = 1.;
  float close = 1. - smoothstep(18., 60., distance(vPos, uEye.xyz));

  vec3 slate = vec3(.150, .172, .215), pale = vec3(.315, .345, .395), dark = vec3(.030, .033, .042);
  vec3 c = pale;
  float rough = .62, sheen = 0.;
  vec3 through = vec3(0.);
  if (vPart.x < .5) {
    float f = vRest.z, up = vRest.y;
    float a = atan(vRest.x, vRest.y);
    // Small feathers, none of them quite in line; and over them the down, so
    // fine and so soft that it is more of a nap than anything to be counted.
    vec2 stray = vec2(noise(vec2(a * 3.1, f * 13.)), noise(vec2(a * 4.3 + 9., f * 11.))) - .5;
    vec2 grid = vec2(a * 6.5, -f * 38.) + stray * vec2(1.1, 1.7);
    vec3 lap = lapped(grid);
    float down = fbm(vec2(a * 34. + stray.x * 6., f * 46.), 3);
    c = mix(slate, pale, smoothstep(.10, -.10, f) * .8);
    c = mix(c, vec3(.60, .62, .64), smoothstep(-.11, -.15, f) * smoothstep(-.27, -.22, f) * smoothstep(-.02, .03, up));
    c = mix(c, slate * .82, smoothstep(.27, .31, f));
    float neck = smoothstep(.10, .17, f) * (1. - smoothstep(.27, .31, f));
    // Green one way, purple the other: thin films do that.
    float turn = dot(n, v) * 2.4 + dot(n, uSun.xyz) * 1.3 + lap.y * .12 + stray.y * .5 + a * .25;
    vec3 film = .5 + .5 * cos(6.283 * (turn * .55 + vec3(.62, .30, .82)));
    film = mix(film, vec3(.10, .55, .30), .25);
    c = mix(c, film * film * .34 + .03, neck * .72);
    sheen = neck;
    rough = mix(rough, .30, neck);
    float seen = smoothstep(.98, .5, min(lap.x, 1.)) - .5;
    c *= 1. + close * (.13 * seen + .34 * (down - .5) + .10 * (lap.y - .5));
    n = normalize(n - close * (.05 * seen + .16 * (down - .5)) * normalize(vec3(uBird.x - vPos.x, .2, 1.)));
    if (f > .40) { c = mix(vec3(.55, .53, .52), vec3(.05), smoothstep(.418, .434, f)); rough = .35; }
    // The eye.
    float eye = length(vec2(f - .365, up - .047)) ;
    if (abs(vRest.x) > .03) {
      c = mix(c, vec3(.75, .24, .03), smoothstep(.017, .0145, eye));
      c = mix(c, vec3(.004), smoothstep(.0095, .0075, eye));
      if (eye < .016) rough = .06;
    }
  } else {
    float across = vUv.x, along = vUv.y;
    // The quill, and the barbs off it.
    float quill = smoothstep(.10, .03, abs(across) * (1. + along));
    float barb = sin((along * 74. - abs(across) * 15.) * 3.1416);
    float edge = smoothstep(.72, 1., abs(across));
    if (vPart.x < 1.5) {
      // The front of the wing: small feathers, row on row.
      vec3 lap = lapped(vec2(vRest.x * 19., -vRest.z * 27.));
      c = pale * mix(1., .80 + .34 * smoothstep(1., .5, lap.x), close);
      c *= .94 + .12 * lap.y;
      n = normalize(n + close * (lap.x - .5) * vec3(.05, 0., .12));
    } else if (vPart.x < 2.5) {
      float id = vPart.y;
      if (id < 20.) {
        // Flight feathers: the outer ones dark, the inner ones barred.
        float hand = smoothstep(10., 12., id);
        c = mix(pale * .92, slate * .80, hand);
        c = mix(c, dark, mix(smoothstep(.62, .68, along) * (1. - smoothstep(.86, .90, along)), smoothstep(.55, 1., along) * .8, hand));
      } else {
        c = pale * 1.04;
        c = mix(c, dark, smoothstep(.48, .56, along) * (1. - smoothstep(.86, .93, along)) * step(id, 31.));
      }
      c *= .93 + .14 * hash1(id * 3.7 + abs(vSeed));
    } else {
      c = mix(pale * .82, dark, smoothstep(.70, .76, along));
      c = mix(c, pale * .7, smoothstep(.95, .985, along));
    }
    if (vPart.x > 1.5) {
      c *= mix(1., .90 + .13 * barb, close);
      c = mix(c, c * 1.5 + .02, edge * .35);
      c = mix(c, vec3(.13, .115, .10), quill * .55);
      n = normalize(n + close * (barb * .09 + across * .22) * vec3(1., 0., .3));
      through = (c * 1.9 + vec3(.05, .032, .018)) * (1. - quill * .7) * .85;
    }
    if (under) c = mix(c, vec3(.44, .45, .47), vPart.x < 2.5 ? .5 : .2);
  }
  // The one you fly is a darker bird than the rest, the more of them there are
  // to tell it from.
  if (vSeed < 0.) {
    float shade = 1. - .5 * uFlock.x;
    c *= shade;
    through *= shade;
  }
  s.n = n;
  // (Still the darkest thing about, before it has any colours: it is what
  // there is to follow.)
  s.clay = vec3(.27, .31, .40);
  s.flat_ = min(vec3(.07, .11, .26) + c * vec3(1.05, 1.1, 1.2), vec3(1.));
  s.colour = c;
  s.rough = rough;
  s.metal = sheen * .55;
  s.through = through;
  // A little light always finds the edge of it.
  finish(s);
}`;

/** Puts the bird together. `fine`: for the one you fly; the rest have less. */
export function birdMesh(fine: boolean) {
  const data: number[] = [];
  const index: number[] = [];
  const vertex = (
    p: number[],
    n: number[],
    uv: [number, number],
    part: [number, number],
  ) => {
    data.push(...p, ...n, ...uv, ...part);
    return data.length / 10 - 1;
  };
  const sheet = (
    nu: number,
    nv: number,
    at: (u: number, v: number) => number[],
    uv: (u: number, v: number) => [number, number],
    part: [number, number],
    closed = false,
  ) => {
    const e = 1e-3;
    const ids: number[][] = [];
    for (let j = 0; j <= nv; j++) {
      ids.push([]);
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const v = j / nv;
        const p = at(u, v);
        const a = at(closed ? u + e : Math.min(1, u + e), v);
        const b = at(closed ? u - e : Math.max(0, u - e), v);
        const c = at(u, Math.min(1, v + e));
        const d = at(u, Math.max(0, v - e));
        const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        const dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        const n = [
          du[1] * dv[2] - du[2] * dv[1],
          du[2] * dv[0] - du[0] * dv[2],
          du[0] * dv[1] - du[1] * dv[0],
        ];
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        ids[j].push(vertex(p, [n[0] / l, n[1] / l, n[2] / l], uv(u, v), part));
      }
    }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const [a, b] = [ids[j][i], ids[j][i + 1]];
        const [c, d] = [ids[j + 1][i], ids[j + 1][i + 1]];
        index.push(a, b, c, b, d, c);
      }
  };

  /* The body: rings of these sizes, from the tip of the bill to the tail. */
  // ahead, half its height, half its width, how high the middle is
  const rings = [
    [0.488, 0.002, 0.002, 0.016],
    [0.478, 0.009, 0.009, 0.02],
    [0.445, 0.014, 0.015, 0.027],
    [0.42, 0.021, 0.021, 0.032],
    [0.408, 0.038, 0.034, 0.038],
    [0.385, 0.054, 0.046, 0.043],
    [0.352, 0.061, 0.053, 0.043],
    [0.315, 0.06, 0.054, 0.035],
    [0.275, 0.063, 0.06, 0.022],
    [0.23, 0.08, 0.076, 0.008],
    [0.17, 0.106, 0.102, -0.004],
    [0.09, 0.125, 0.122, -0.012],
    [0.0, 0.128, 0.126, -0.014],
    [-0.09, 0.115, 0.115, -0.008],
    [-0.17, 0.09, 0.094, 0.002],
    [-0.24, 0.06, 0.07, 0.008],
    [-0.31, 0.034, 0.05, 0.008],
    [-0.38, 0.012, 0.03, 0.004],
    [-0.42, 0.002, 0.004, 0.002],
  ];
  const ring = (v: number, k: number) => {
    const t = v * (rings.length - 1);
    const i = Math.min(rings.length - 2, Math.floor(t));
    const f = t - i;
    const g = f * f * (3 - 2 * f);
    const a = rings[i][k];
    const b = rings[i + 1][k];
    return a + (b - a) * (k ? g : f);
  };
  sheet(
    fine ? 28 : 8,
    fine ? 54 : 18,
    (u, v) => {
      const a = u * Math.PI * 2;
      return [
        Math.sin(a) * ring(v, 2),
        ring(v, 3) + Math.cos(a) * ring(v, 1),
        ring(v, 0),
      ];
    },
    (u, v) => [u, v],
    [0, 0],
    true,
  );

  /* The wings. `lead`: where the front edge is, that far out. */
  const lead = (x: number) =>
    x < ARM
      ? 0.15 + (WRIST + 0.035 - 0.15) * Math.sin((x / ARM) * Math.PI * 0.5)
      : WRIST + 0.035 - 0.3 * (x - ARM) ** 1.4;
  const feather = (
    side: number,
    root: [number, number, number],
    angle: number,
    len: number,
    wide: number,
    id: number,
    part: number,
    droop: number,
  ) => {
    const ox = Math.sin(angle);
    const oz = -Math.cos(angle);
    const outline = (t: number) => {
      const base = 0.35 + 0.65 * Math.min(1, t / 0.3) ** 0.7;
      const tip =
        t < 0.78 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2));
      return base * tip * wide;
    };
    sheet(
      2,
      fine ? 12 : 4,
      (u, v) => {
        const c = u * 2 - 1;
        // The quill is nearer the front edge than the back one.
        const w = outline(v) * (c + 0.12 * (1 - c * c));
        const y =
          root[1] - droop * v * v * len + 0.012 * (1 - c * c) * (1 - v * 0.5);
        return [
          side * (root[0] + ox * v * len - oz * w),
          y - 0.006 * c,
          root[2] + oz * v * len + ox * w,
        ];
      },
      (u, v) => [u * 2 - 1, v],
      [part, id],
    );
  };
  for (const side of [-1, 1]) {
    const reach = ARM + 0.27;
    for (const top of [1, -1])
      sheet(
        fine ? 20 : 6,
        fine ? 8 : 3,
        (u, v) => {
          const x = 0.02 + u * (reach - 0.02);
          const chord = 0.175 - 0.02 * u - 0.09 * u ** 3;
          const thick =
            (0.052 - 0.036 * u) *
            (top > 0 ? 1 : 0.35) *
            Math.sqrt(v + 1e-4) *
            (1 - v) ** 0.8 *
            1.7;
          return [side * x, top * thick, lead(x) - v * chord];
        },
        (u, v) => [u, v],
        [1, 0],
      );
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const x = 0.035 + t * (ARM - 0.045);
      feather(
        side,
        [x, 0.004 - i * 0.0011, lead(x) - 0.095],
        0.02 + 0.16 * t,
        0.275 - 0.03 * t,
        0.034,
        i,
        2,
        0.05,
      );
    }
    const lengths = [
      0.29, 0.31, 0.335, 0.365, 0.4, 0.435, 0.462, 0.475, 0.465, 0.425,
    ];
    for (let j = 0; j < 10; j++) {
      const t = j / 9;
      const x = ARM + 0.005 + t * 0.235;
      feather(
        side,
        [x, -0.008 - j * 0.0013, lead(x) - 0.07 + 0.045 * t],
        0.22 + 1.12 * t ** 1.12,
        lengths[j],
        0.034 - 0.011 * t,
        11 + j,
        2,
        -0.02,
      );
    }
    const n = fine ? 22 : 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = 0.03 + t * (ARM + 0.17);
      feather(
        side,
        [x, 0.013 - i * 0.0006, lead(x) - 0.062 + 0.02 * t],
        0.04 + 0.8 * t ** 2.2,
        0.155 - 0.03 * t,
        fine ? 0.022 : 0.045,
        20 + (i * 11) / (n / 2),
        2,
        0.06,
      );
    }
  }
  /* The tail. */
  const tail = fine ? 12 : 6;
  for (let i = 0; i < tail; i++) {
    const s = (i / (tail - 1)) * 2 - 1;
    feather(
      1,
      [0, 0.012 - Math.abs(s) * 0.01, -0.23],
      0,
      0.36 - 0.02 * s * s,
      fine ? 0.036 : 0.05,
      s,
      3,
      0.02,
    );
  }
  return {
    base: { data: new Float32Array(data), layout: [3, 3, 2, 2] },
    index: new Uint32Array(index),
  };
}
