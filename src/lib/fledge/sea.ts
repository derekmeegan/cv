import { HEAD, SURFACE } from "./glsl";
import { dice } from "./math";

/**
 * The water. A sea is thousands of waves of every length going every way at
 * once, and there is a quick way to add them all up (a Fourier transform),
 * which the graphics card does afresh for every frame, for three patches of
 * water: a big one for the swell, and smaller ones for what is on top of it.
 */

export const GRID = 256;
/** How far each patch goes before it repeats. Never in step. */
export const PATCHES = [419, 97, 23] as const;
/** Which wavelengths each one is left to deal with. */
const SPLIT = [
  [0, (2 * Math.PI * 7) / PATCHES[1]],
  [(2 * Math.PI * 7) / PATCHES[1], (2 * Math.PI * 7) / PATCHES[2]],
  [(2 * Math.PI * 7) / PATCHES[2], 1e9],
];
const GRAVITY = 9.81;

/** How big each wave is to begin with: what the wind has stirred up. */
export function spectrum(patch: number) {
  const random = dice(100 + patch);
  const size = PATCHES[patch];
  const wind = 8.2;
  const longest = (wind * wind) / GRAVITY;
  // Blowing in through the Gate.
  const toward = [0.28, 0.96];
  const gauss = () =>
    Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const h = (n: number, m: number) => {
    const kx = (2 * Math.PI * n) / size;
    const kz = (2 * Math.PI * m) / size;
    const k = Math.hypot(kx, kz);
    if (k < 1e-6 || k < SPLIT[patch][0] || k >= SPLIT[patch][1]) return 0;
    const along = (kx * toward[0] + kz * toward[1]) / k;
    const spread = along > 0 ? along * along : 0.14 * along * along;
    const power =
      ((0.0042 * Math.exp(-1 / (k * longest) ** 2) * (0.16 + spread)) /
        k ** 4) *
      Math.exp(-((k * 0.028) ** 2));
    return Math.sqrt(power / 2) * ((2 * Math.PI) / size);
  };
  const out = new Float32Array(GRID * GRID * 4);
  const wave = new Float32Array(GRID * GRID * 2);
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const a = h(i - GRID / 2, j - GRID / 2);
      wave[(j * GRID + i) * 2] = gauss() * a;
      wave[(j * GRID + i) * 2 + 1] = gauss() * a;
    }
  // Each goes with the one the other way round, so that the sum is real.
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const o = j * GRID + i;
      const p = ((GRID - j) % GRID) * GRID + ((GRID - i) % GRID);
      out[o * 4] = wave[o * 2];
      out[o * 4 + 1] = wave[o * 2 + 1];
      out[o * 4 + 2] = wave[p * 2];
      out[o * 4 + 3] = -wave[p * 2 + 1];
    }
  return out;
}

const THREE = `
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
layout(location = 2) out vec4 oC;
`;

/** Every wave, at this moment. Four things to a pixel: see the sum below. */
export const STIR = `${HEAD}${THREE}
uniform sampler2D uStart0;
uniform sampler2D uStart1;
uniform sampler2D uStart2;
vec2 times(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec4 stir(sampler2D start, float size) {
  ivec2 at = ivec2(gl_FragCoord.xy);
  // (Laid out with the longest waves in the corners, as the sum wants it.)
  vec2 n = vec2((at + ${GRID / 2}) % ${GRID}) - ${GRID / 2}.;
  vec4 h0 = texelFetch(start, ivec2(n) + ${GRID / 2}, 0);
  vec2 k = n * 2. * PI / size;
  float len = max(length(k), 1e-5);
  float turn = sqrt(${GRAVITY} * len) * uEye.w;
  vec2 e = vec2(cos(turn), sin(turn));
  vec2 h = times(h0.xy, e) + times(h0.zw, vec2(e.x, -e.y));
  // Up and down; and to the side, which is what makes crests sharp.
  vec2 x = vec2(-h.y, h.x) * -k.x / len;
  vec2 z = vec2(-h.y, h.x) * -k.y / len;
  // Two real sums can be done in one, one in each half of a number.
  return vec4(h + vec2(-x.y, x.x), z);
}
void main() {
  oA = stir(uStart0, ${PATCHES[0]}.);
  oB = stir(uStart1, ${PATCHES[1]}.);
  oC = stir(uStart2, ${PATCHES[2]}.);
}`;

/** One step of adding them up (there are eight across and eight down). */
export const ADD = `${HEAD}${THREE}
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
uniform int uSpan;
uniform bool uDown;
vec4 times(vec2 w, vec4 b) { return vec4(w.x * b.x - w.y * b.y, w.x * b.y + w.y * b.x, w.x * b.z - w.y * b.w, w.x * b.w + w.y * b.z); }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  int i = uDown ? at.y : at.x;
  int k = i % uSpan;
  int half_ = uSpan / 2;
  int from = (i / uSpan) * half_ + k % half_;
  float a = 2. * PI * float(k) / float(uSpan);
  vec2 w = vec2(cos(a), sin(a));
  ivec2 e = uDown ? ivec2(at.x, from) : ivec2(from, at.y);
  ivec2 o = e + (uDown ? ivec2(0, ${GRID / 2}) : ivec2(${GRID / 2}, 0));
  oA = texelFetch(uA, e, 0) + times(w, texelFetch(uA, o, 0));
  oB = texelFetch(uB, e, 0) + times(w, texelFetch(uB, o, 0));
  oC = texelFetch(uC, e, 0) + times(w, texelFetch(uC, o, 0));
}`;

/** Which way the water faces, and where it is so bunched up that it breaks. */
export const SLOPES = `${HEAD}${THREE}
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
vec4 slope(sampler2D t, float size) {
  ivec2 at = ivec2(gl_FragCoord.xy);
  const int m = ${GRID - 1};
  vec4 r = texelFetch(t, (at + ivec2(1, 0)) & m, 0), l = texelFetch(t, (at - ivec2(1, 0)) & m, 0);
  vec4 d = texelFetch(t, (at + ivec2(0, 1)) & m, 0), u = texelFetch(t, (at - ivec2(0, 1)) & m, 0);
  float e = size / ${GRID}. * 2.;
  vec2 s = vec2(r.x - l.x, d.x - u.x) / e;
  float xx = (r.y - l.y) / e * 1.25, zz = (d.z - u.z) / e * 1.25, xz = (d.y - u.y) / e * 1.25;
  float fold = (1. + xx) * (1. + zz) - xz * xz;
  s /= max(vec2(1. + xx, 1. + zz), .35);
  return vec4(s, dot(s, s), fold);
}
void main() {
  oA = slope(uA, ${PATCHES[0]}.);
  oB = slope(uB, ${PATCHES[1]}.);
  oC = slope(uC, ${PATCHES[2]}.);
}`;

/** The same again, somewhere it can be read between its pixels. */
export const COPY = `${HEAD}${THREE}
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  oA = texelFetch(uA, at, 0);
  oB = texelFetch(uB, at, 0);
  oC = texelFetch(uC, at, 0);
}`;

const PATCH = `
const vec3 PATCHES = vec3(${PATCHES.map((p) => p.toFixed(1)).join(", ")});
`;

export const SEA_VERTEX = `${HEAD}${PATCH}
layout(location = 0) in vec2 aAt; // way round, and how far out
uniform sampler2D uMove0;
uniform sampler2D uMove1;
out vec3 vPos;
out vec2 vFlat;
out float vHigh;
void main() {
  float face = atan(uLook.x, -uLook.z);
  float a = face + aAt.x;
  float r = aAt.y;
  vec2 at = uEye.xz + vec2(sin(a), -cos(a)) * r;
  float real = max(reached(2, vec3(at.x, SEA, at.y)) * .55, reached(3, vec3(at.x, SEA, at.y)));
  float lod = log2(max(r * .02 * ${GRID}. / PATCHES.x, 1.));
  vec3 move = textureLod(uMove0, at / PATCHES.x, lod).yxz * exp(-r / 2600.);
  move += textureLod(uMove1, at / PATCHES.y, log2(max(r * .02 * ${GRID}. / PATCHES.y, 1.))).yxz * exp(-r / 420.);
  move *= vec3(1.25, 1., 1.25) * real;
  vFlat = at;
  vHigh = move.y;
  vPos = vec3(at.x, SEA, at.y) + move;
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const SEA_FRAGMENT = `${HEAD}${PATCH}${SURFACE}
uniform sampler2D uSlope0;
uniform sampler2D uSlope1;
uniform sampler2D uSlope2;
uniform sampler2D uMirror;
uniform sampler2D uHeights;
in vec3 vPos;
in vec2 vFlat;
in float vHigh;

vec4 mirror(vec2 uv) { return texture(uMirror, uv); }

void main() {
  if (uMode.x > .5) discard;
  vec3 to = uEye.xyz - vPos;
  float far = length(to);
  vec3 v = to / far;
  float light = reached(1, vPos), colour = reached(2, vPos), detail = reached(3, vPos), air = reached(4, vPos);
  float up = rise(vec3(vPos.x, 0., vPos.z));

  vec4 a = texture(uSlope0, vFlat / PATCHES.x), b = texture(uSlope1, vFlat / PATCHES.y), c4 = texture(uSlope2, vFlat / PATCHES.z);
  vec2 slope = a.xy + b.xy + c4.xy;

  // Drawn: a few strokes, where the waves are.
  vec2 w = vPos.xz * vec2(.018, .062);
  w.x += .5 * hash1(floor(w.y)) + uEye.w * .02;
  vec2 id = floor(w), f = fract(w) - .5;
  float mark = step(.60, hash2(id));
  float stroke = abs(f.y + .16 * sin(f.x * 12.6) ) ;
  float wide = fwidth(w.y);
  float line = mark * smoothstep(wide * 1.3 + .035, wide * .3 + .015, stroke) * smoothstep(.42, .34, abs(f.x)) * (1. - smoothstep(.12, .4, wide));
  vec3 c = mix(vec3(1.), INK, line * .5 * clamp(up, 0., 1.));
  if (light > 0. && colour < 1.) {
    float lit = max(dot(normalize(vec3(-slope.x * .5, 1., -slope.y * .5)), uSun.xyz), 0.) * sunAt(vPos, vec3(0., 1., 0.));
    c = mix(c, mix(vec3(.83, .87, .925) + vec3(.17, .15, .11) * lit - line * .12, modelSky(-v), 1. - exp(-far / 5200.)), light);
  }
  if (colour > 0. && detail < 1.) {
    float shade = sunAt(vPos, vec3(0., 1., 0.));
    float depth = clamp(-texture(uHeights, (vPos.xz - vec2(-5400., -11200.)) / vec2(11200., 12400.)).r / 26., 0., 1.);
    vec3 paint = mix(vec3(.33, .75, .76), vec3(.075, .44, .63), smoothstep(.12, .75, depth));
    vec2 s0 = a.xy * 2.2 + b.xy;
    paint = mix(paint, paint * 1.22 + .03, smoothstep(.05, .06, s0.y));
    paint = mix(paint, vec3(1.), smoothstep(.17, .18, s0.y + s0.x * .4) * exp(-far / 900.) * .9);
    paint *= mix(.72, 1., shade);
    float path = smoothstep(.985, .995, dot(reflect(-v, normalize(vec3(-s0.x * .5, 1., -s0.y * .3))), uSun.xyz));
    paint = mix(paint, vec3(1., .97, .82), path * .85 * shade);
    c = mix(c, mix(min(paint, vec3(1.)), flatHorizon(), (1. - exp(-far / 5200.)) * .7), colour);
  }
  if (detail > 0.) {
    // What the pixel is too far off to see still roughens it.
    vec2 mean = slope;
    float rough = max(0., a.z - dot(a.xy, a.xy)) + max(0., b.z - dot(b.xy, b.xy)) + max(0., c4.z - dot(c4.xy, c4.xy));
    rough = rough + .0011;
    vec3 n = normalize(vec3(-mean.x, 1., -mean.y));
    // Never turned right away from whoever is looking.
    float facing = dot(n, v);
    if (facing < .02) n = normalize(n + v * (.02 - facing));
    float ndv = max(dot(n, v), .02);
    float sigma = sqrt(rough);
    float fres = .02 + .98 * pow(1. - ndv, 5. * exp(-2.69 * sigma)) / (1. + 22.7 * pow(sigma, 1.5));

    vec3 r = reflect(-v, n);
    r.y = abs(r.y) + sigma * .30;
    vec3 sky = skyAlong(normalize(r), clamp(sigma * .9, 0., 1.));
    // Whatever stands by the water stands in it too.
    vec2 screen = gl_FragCoord.xy * uScreen.zw;
    vec2 off = mean * vec2(.55, .9) * (60. / (60. + far)) ;
    vec4 seen = vec4(0.);
    float smear = (.012 + sigma * .16) * min(1., 260. / far + .16);
    float turn = grain(gl_FragCoord.xy);
    for (int i = 0; i < 5; i++) {
      float k = (float(i) + turn) / 5.;
      vec2 at = screen + off * vec2(.5, -.5) + vec2((hash1(k + turn) - .5) * smear * .25, (k - .35) * smear);
      seen += mirror(clamp(at, .002, .998));
    }
    seen /= 5.;
    vec3 shine = mix(sky, seen.rgb / max(seen.a, .001), seen.a);

    vec3 l = uSun.xyz;
    float sun = sunAt(vPos, vec3(0., 1., 0.));
    // The path of the sun: how likely it is that a bit of water in here is
    // tilted just so.
    vec3 h = normalize(l + v);
    float hn = max(dot(h, n), .02);
    float s2 = rough * 1.0 + .0004;
    float tan2 = (1. - hn * hn) / (hn * hn);
    float p = exp(-tan2 / s2) / (PI * s2 * hn * hn * hn * hn);
    float fh = .02 + .98 * pow(1. - max(dot(v, h), 0.), 5.);
    float lowSun = smoothstep(-.01, .06, l.y);
    vec3 glitter = uSunlight.rgb * min(p * fh / (4. * max(ndv, .06)), 90.) * lowSun * sun;

    // Below it: light coming back up, greener where a crest is thin and the
    // sun is behind it.
    vec3 under = skyLight(vec3(0., 1., 0.)) * vec3(.010, .034, .040) * 1.5 + uSunlight.rgb * max(l.y, .02) * vec3(.0028, .0125, .0125);
    float crest = clamp(vHigh * .55 + .28, 0., 1.);
    float back = pow(max(dot(-v, normalize(vec3(l.x, l.y * .3, l.z))), 0.), 3.);
    under += uSunlight.rgb * mix(vec3(.005, .030, .027), vec3(.006, .010, .007), uSun.w) * crest * crest * back * (.4 + 2.2 * max(0., dot(n.xz, v.xz))) * sun;
    vec3 real = mix(under, shine, fres) + glitter;

    // White water: where it folds, and along the shore.
    float fold = a.w * .55 + b.w * .45;
    float land = texture(uHeights, (vPos.xz - vec2(-5400., -11200.)) / vec2(11200., 12400.)).r;
    float lace = fbm(vFlat * .55 + mean * 2., 4);
    float foam = smoothstep(.70, .36, fold + (lace - .5) * .35) * .85;
    float shoreline = smoothstep(-9., -3.4, land + sin(uEye.w * .6 + lace * 7.) * 1.1);
    foam = max(foam, shoreline * smoothstep(.36, .62, lace + shoreline * .24));
    foam *= smoothstep(.25, .75, fbm(vFlat * 2.6, 3) + foam * .4);
    // What the bird's wings do to it, down close.
    vec2 from = vPos.xz - uBird.xz;
    vec3 white = vec3(.78) * (uSunlight.rgb * (.25 + .75 * max(l.y, 0.)) * sun / PI + skyLight(vec3(0., 1., 0.)));
    real = mix(real, white, clamp(foam, 0., 1.) * .8);
    real = throughAir(real, vPos, air);
    c = mix(c, real, detail);
  }
  vec4 front = fronts(vPos);
  c = mix(c, front.rgb * mix(1., 5., detail), front.a);
  oColor = vec4(c, detail);
  oThere = vec4(packNormal(vec3(0., 1., 0.)), far, 0.);
}`;

/** Rings of water round whoever is looking, further apart as they go out. */
export function seaMesh(round: number, out: number) {
  const data = new Float32Array((round + 1) * (out + 1) * 2);
  const index = new Uint32Array(round * out * 6);
  let k = 0;
  for (let j = 0; j <= out; j++) {
    const r = j === 0 ? 0.01 : 3 * (15000 / 3) ** ((j - 1) / (out - 1));
    for (let i = 0; i <= round; i++) {
      data[k++] = ((i / round) * 2 - 1) * Math.PI * 0.62;
      data[k++] = r;
    }
  }
  k = 0;
  for (let j = 0; j < out; j++)
    for (let i = 0; i < round; i++) {
      const a = j * (round + 1) + i;
      const b = a + round + 1;
      index.set([a, a + 1, b, a + 1, b + 1, b], k);
      k += 6;
    }
  return { data, index };
}
