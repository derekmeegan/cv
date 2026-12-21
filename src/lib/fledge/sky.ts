import { FLAT_SKY, HEAD, SKY_MAP } from "./glsl";
import { clamp, smooth, type V3 } from "./math";

/**
 * The sky, worked out from what air does to sunlight; the clouds in it; and
 * how all of that looks when it is only a drawing.
 */

/* The air: how much each kind of thing in it scatters, by colour, and how
   it thins with height. In kilometres. */
const RAYLEIGH: V3 = [0.0058, 0.0135, 0.0331];
const MIE = 0.0045;
const OZONE: V3 = [0.00065, 0.00188, 0.000085];
const GROUND = 6360;
const TOP = 6420;
/** How strong the sun is before it gets here. */
export const SUN_POWER = 20;

const list = (v: V3) => v.map((n) => n.toFixed(7)).join(", ");

const AIR = `
const vec3 RAYLEIGH = vec3(${list(RAYLEIGH)});
const float MIE = ${MIE};
const vec3 OZONE = vec3(${list(OZONE)});
const float GROUND = ${GROUND}., TOP = ${TOP}.;
vec3 airAt(float h) { return vec3(exp(-h / 8.), exp(-h / 1.2), max(0., 1. - abs(h - 25.) / 15.)); }
float leaves(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c;
  return q < 0. ? -1. : -b + sqrt(q);
}
vec3 sunThrough(vec3 o, vec3 l) {
  float b = dot(o, l), c = dot(o, o) - GROUND * GROUND;
  if (b < 0. && b * b - c > 0. ) {
    // Behind the edge of the world: gone, but not all at once.
    float dip = sqrt(max(0., b * b - c));
    if (dip > 60.) return vec3(0.);
  }
  float far = leaves(o, l, TOP);
  vec3 sum = vec3(0.);
  const int N = 8;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + .5) / float(N); t *= t;
    float dt = far * (2. * sqrt(t) / float(N));
    sum += airAt(max(0., length(o + l * far * t) - GROUND)) * dt;
  }
  return exp(-(RAYLEIGH * sum.x + MIE * 1.11 * sum.y + OZONE * sum.z));
}
`;

/** What the whole sky looks like, laid out as a picture. */
export const AIR_FRAGMENT = `${HEAD}${SKY_MAP}${AIR}
in vec2 vUv;
out vec4 oSky;
void main() {
  vec3 d = skyDir(vUv);
  d.y = abs(d.y) * (d.y < 0. ? .25 : 1.);
  d = normalize(d);
  vec3 l = uSun.xyz;
  vec3 o = vec3(0., GROUND + .25, 0.);
  float far = leaves(o, d, TOP);
  float mu = dot(d, l);
  float ray = 3. / (16. * PI) * (1. + mu * mu);
  const float g = .77;
  float mie = 3. / (8. * PI) * (1. - g * g) * (1. + mu * mu) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
  vec3 depth = vec3(0.), sum = vec3(0.);
  const int N = 28;
  for (int i = 0; i < N; i++) {
    float a = float(i) / float(N), b = float(i + 1) / float(N);
    a *= a * a; b *= b * b;
    float t = far * (a + b) * .5, dt = far * (b - a);
    vec3 p = o + d * t;
    vec3 air = airAt(max(0., length(p) - GROUND)) * dt;
    depth += air;
    vec3 stay = exp(-(RAYLEIGH * depth.x + MIE * 1.11 * depth.y + OZONE * depth.z));
    vec3 sun = sunThrough(p, l);
    vec3 once = RAYLEIGH * air.x * ray + MIE * air.y * mie;
    // Light that has bounced about first comes from everywhere.
    vec3 often = (RAYLEIGH * air.x + MIE * air.y) * .032;
    sum += stay * sun * once + stay * often * (sun * .6 + .4 * sunThrough(o, normalize(vec3(l.x, max(l.y, .05), l.z))));
  }
  // Going down, it goes pink above the gold, and violet over that.
  float e = asin(clamp(d.y, 0., 1.));
  vec3 dusk = mix(vec3(1.10, .90, .74), vec3(1.42, .80, 1.02), smoothstep(.02, .20, e));
  dusk = mix(dusk, vec3(1.16, .92, 1.22), smoothstep(.22, .62, e));
  sum *= mix(vec3(1.), dusk, uSun.w * uSun.w);
  oSky = vec4(sum * ${SUN_POWER.toFixed(1)}, 1.);
}`;

/** The colour of sunlight by the time it gets here, the sun being this high. */
export function sunlight(up: number): V3 {
  const l: V3 = [0, Math.max(up, -0.02), -Math.sqrt(1 - up * up)];
  const y = GROUND + 0.25;
  const b = y * l[1];
  const far = -b + Math.sqrt(b * b - (y * y - TOP * TOP));
  let r = 0;
  let m = 0;
  let z = 0;
  const N = 48;
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) ** 2;
    const dt = far * ((2 * Math.sqrt(t)) / N);
    const h = Math.max(
      0,
      Math.hypot(y + l[1] * far * t, l[2] * far * t) - GROUND,
    );
    r += Math.exp(-h / 8) * dt;
    m += Math.exp(-h / 1.2) * dt;
    z += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt;
  }
  const gone = smooth(-0.03, 0.012, up);
  return RAYLEIGH.map(
    (k, i) =>
      SUN_POWER * gone * Math.exp(-(k * r + MIE * 1.11 * m + OZONE[i] * z)),
  ) as V3;
}

/** How far open the eye is: wider as it gets dark. */
export const exposure = (up: number) =>
  0.56 + 0.3 * smooth(0.16, 0.5, up) + 0.2 * (1 - clamp(up / 0.05));

/* --- something to make clouds out of --------------------------------------- */

/**
 * Lumps, repeating in every direction, one slice at a time: billows, then
 * finer billows, then finer still; and last, plain drifting noise.
 */
export const LUMPS = `${HEAD}
in vec2 vUv;
out vec4 oLumps;
uniform float uSlice;
vec3 dots(vec3 c, float n) {
  c = mod(c, n) + 1.7;
  return vec3(hash3(c), hash3(c + 41.3), hash3(c + 87.9));
}
float cells(vec3 p, float n) {
  p *= n;
  vec3 i = floor(p), f = p - i;
  float d = 1.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(x, y, z);
    vec3 r = o + dots(i + o, n) - f;
    d = min(d, dot(r, r));
  }
  return 1. - sqrt(d);
}
float smoothed(vec3 p, float n) {
  p *= n;
  vec3 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  float v[8];
  for (int k = 0; k < 8; k++) v[k] = hash3(mod(i + vec3(k & 1, (k >> 1) & 1, k >> 2), n) + 3.1);
  return mix(mix(mix(v[0], v[1], f.x), mix(v[2], v[3], f.x), f.y), mix(mix(v[4], v[5], f.x), mix(v[6], v[7], f.x), f.y), f.z);
}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float a = cells(p, 4.) * .625 + cells(p, 8.) * .25 + cells(p, 16.) * .125;
  float b = cells(p, 8.) * .625 + cells(p, 16.) * .25 + cells(p, 24.) * .125;
  float n = smoothed(p, 4.) * .5 + smoothed(p, 8.) * .27 + smoothed(p, 16.) * .15 + smoothed(p, 32.) * .08;
  float c = clamp((n - (1. - a) * .62) / (1. - (1. - a) * .62), 0., 1.);
  oLumps = vec4(c, a, b, n);
}`;

/* --- clouds ----------------------------------------------------------------- */

const LOW = 1150;
const HIGH = 2050;

/** The clouds over half the world, a strip of them at a time. */
export const CLOUDS = `${HEAD}${SKY_MAP}
in vec2 vUv;
out vec4 oCloud;
uniform sampler3D uLumps;
uniform sampler2D uAir;
uniform float uTurn;
const float BALL = 90000.;
float shell(vec3 d, float h) {
  float b = d.y * BALL;
  return -b + sqrt(b * b + 2. * BALL * h + h * h);
}
float thickness(vec3 p, float h, bool fine) {
  vec3 q = vec3(p.x + uEye.w * 5., p.y, p.z + uEye.w * 2.);
  float where = textureLod(uLumps, q * .000037 + vec3(.13, .5, .37), 0.).a * .75 + textureLod(uLumps, q * .00013, 0.).a * .35;
  // More of them out over the ocean; clear overhead.
  float cover = smoothstep(.53, .72, where) * mix(1., .86, uSun.w);
  float base = textureLod(uLumps, q * .00031, 0.).r;
  float shape = smoothstep(0., .09, h) * smoothstep(1., .28, h);
  float c = base * shape - (1. - cover) * .62;
  c = clamp(c * 2.2, 0., 1.);
  if (!fine || c <= 0.) return c;
  // Heaped up like a cauliflower on top, frayed underneath; and then the
  // edges worn away by smaller heaps of the same.
  vec4 bits = textureLod(uLumps, q * .00115, 0.);
  vec4 finer = textureLod(uLumps, q * .0047, 0.);
  float heap = bits.g * .5 + bits.b * .25 + finer.g * .16 + finer.b * .09;
  heap = mix(1. - heap, heap, smoothstep(.02, .22, h));
  float least = (1. - heap) * .74;
  return clamp((c - least) / (1. - least) * 1.7, 0., 1.);
}
float forward(float mu, float g) { return (1. - g * g) / (4. * PI * pow(1. + g * g - 2. * g * mu, 1.5)); }
void main() {
  vec3 d = skyDir(vec2(vUv.x, .5 + vUv.y * .5));
  d.y = max(d.y, .0008);
  vec3 l = uSun.xyz;
  float mu = dot(d, l);
  float a = shell(d, ${LOW}. - max(uEye.y, 0.)), b = shell(d, ${HIGH}. - max(uEye.y, 0.));
  float turn = fract(grain(gl_FragCoord.xy) + uTurn);
  const int N = 44;
  float dt = min(b - a, 9000.) / float(N);
  vec3 sum = vec3(0.);
  float stay = 1., where = 0., weight = 0.;
  vec3 up = textureLod(uAir, vec2(.5, .97), 0.).rgb;
  vec3 low = textureLod(uAir, skyUv(normalize(vec3(-l.x, .12, -l.z))), 0.).rgb;
  vec3 sun = uSunlight.rgb;
  float phase = mix(forward(mu, .82) * .5 + forward(mu, .35) * .9, forward(mu, -.2), .28);
  for (int i = 0; i < N; i++) {
    float t = a + (float(i) + turn) * dt;
    vec3 p = uEye.xyz + d * t;
    float over = length(vec3(p.x - uEye.x, p.y + BALL, p.z - uEye.z)) - BALL;
    float h = clamp((over - ${LOW}.) / ${HIGH - LOW}., 0., 1.);
    // (Past here they are too thin a line to draw.)
    float c = thickness(p, h, true) * smoothstep(25000., 13000., t);
    if (c <= .003) continue;
    float block = 0.;
    float step_ = 42.;
    vec3 q = p;
    for (int k = 0; k < 5; k++) {
      q += l * step_;
      float hh = h + (l.y * step_ * 1.5) / ${HIGH - LOW}. * float(k + 1);
      block += thickness(q, clamp(hh, 0., 1.), k < 3) * step_;
      step_ *= 1.7;
    }
    float e = c * .021;
    // Deep in a cloud the light has been round the houses, and is softer.
    float beam = exp(-block * .019) + .30 * exp(-block * .0052) + .11 * exp(-block * .0014);
    float powder = 1. - exp(-c * 5.) * .65;
    vec3 light = sun * beam * phase * powder * 1.5 + mix(low * .55, up * 1.15, h) * mix(.27, .17, uSun.w) * (.45 + .55 * h);
    float gone = 1. - exp(-e * dt);
    sum += stay * gone * light;
    where += stay * gone * t; weight += stay * gone;
    stay *= 1. - gone;
    if (stay < .012) { stay = 0.; break; }
  }
  // High up, wisps of ice.
  float hi = shell(d, 7000.);
  vec2 w = (uEye.xz + d.xz * hi) * .00006 + uEye.w * .0002;
  w = mat2(.94, .34, -.34, .94) * w;
  float streak = fbm(w * vec2(1.1, 5.6) + vec2(0., noise(w * 1.3) * 1.6) + 3., 6);
  float wisp = smoothstep(.50, .82, streak) * smoothstep(.35, .6, fbm(w * .7 + 11., 3)) * .5 * smoothstep(.02, .12, d.y);
  sum += stay * wisp * (sun * (forward(mu, .7) * .6 + .055) + up * .12);
  stay *= 1. - wisp * .6;
  // Far ones go the colour of the sky behind them.
  float t = weight > 0. ? where / weight : hi;
  float haze = 1. - exp(-t / 30000.);
  vec3 behind_ = textureLod(uAir, skyUv(d), 0.).rgb;
  sum = mix(sum, behind_ * (1. - stay), haze);
  oCloud = vec4(sum, stay);
}`;

/**
 * Where the sky is, for a wave to get to: near overhead and far at the edges,
 * so that it goes over like a blind coming down, to meet the one on the ground.
 */
const SKY_PLACE = `
vec3 skyPlace(vec3 d) {
  float rag = noise(vec2(atan(d.x, -d.z) * 7., d.y * 11.)) - .5;
  return uEye.xyz + d * (mix(3400., 1000., smoothstep(-.02, .55, d.y)) + 420. * rag);
}`;

/** Both together, small and blurred: what lights things and shines in them. */
export const WHOLE_SKY = `${HEAD}${SKY_MAP}${SKY_PLACE}
in vec2 vUv;
out vec4 oSky;
uniform sampler2D uAir;
uniform sampler2D uClouds;
void main() {
  vec3 d = skyDir(vUv);
  vec3 c = textureLod(uAir, vUv, 0.).rgb;
  float air = reached(4, skyPlace(vec3(d.x, abs(d.y), d.z)));
  if (air > 0.) {
    vec4 cloud = textureLod(uClouds, vec2(vUv.x, abs(vUv.y * 2. - 1.)), 0.);
    c = mix(c, c * cloud.a + cloud.rgb, air);
  }
  oSky = vec4(c, 1.);
}`;

/** The sky itself, behind everything. */
export const SKY_FRAGMENT = `${HEAD}${SKY_MAP}${FLAT_SKY}${SKY_PLACE}
in vec2 vUv;
uniform sampler2D uAir;
uniform sampler2D uClouds;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oThere;

float lobes(vec2 p, float seed) {
  // A cloud as you would cut one out of paper: circles on a flat bottom.
  float d = 1e3;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float r = .30 + .42 * hash1(seed + k * 3.1) * (1. - abs(k - 2.5) * .22);
    d = min(d, length(p - vec2((k - 2.5) * .46, r * .35)) - r);
  }
  return max(d, -p.y);
}
void main() {
  vec4 far = uInvViewProj * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(far.xyz / far.w - uEye.xyz);
  vec3 p = skyPlace(d);
  if (d.y < 0.) p.y = 0.;
  float light = reached(1, p), colour = reached(2, p), detail = reached(3, p), air = reached(4, p);
  vec3 l = uSun.xyz;
  float off = acos(clamp(dot(d, l), -1., 1.));
  float px = 1.4 / uLook.w;

  vec3 c = vec3(1.);
  float drawn = rise(uEye.xyz + vec3(d.x, 0., d.z) * 2040.);
  float ring = smoothstep(px, 0., abs(off - .034) - px * .4);
  c = mix(c, INK, ring * .55 * clamp(drawn, 0., 1.) * step(0., d.y));
  if (light > 0.) c = mix(c, modelSky(d) + vec3(.10, .08, .04) * exp(-off * 5.), light);
  if (colour > 0. && detail < 1.) {
    vec3 f = flatSky(d);
    f = mix(f, vec3(1., .97, .80), smoothstep(.055 + px, .055, off));
    float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1., 1.));
    for (int i = 0; i < 9; i++) {
      float k = float(i);
      float size = .035 + .05 * hash1(k + 2.);
      vec2 at = vec2((hash1(k * 5.3 + 1.) - .5) * 3.6 + uEye.w * .002 * (1. + hash1(k)), .07 + .30 * hash1(k * 2.7 + 4.));
      float e = lobes((vec2(az, el) - at) / size, k * 9.);
      float soft = px / size;
      f = mix(f, vec3(1., .985, .955), smoothstep(soft, 0., e) * .95);
    }
    c = mix(c, min(f, vec3(1.)), colour);
  }
  if (detail > 0.) {
    vec3 real = textureLod(uAir, skyUv(d), 0.).rgb;
    float through = 1.;
    if (air > 0.) {
      vec4 cloud = textureLod(uClouds, vec2(skyUv(d).x, sqrt(asin(clamp(d.y, 0., 1.)) / (PI * .5))), 0.);
      through = mix(1., cloud.a, air);
      real = mix(real, real * cloud.a + cloud.rgb, air);
    }
    // The sun: flattened a little when it is low, as it is.
    vec3 low = d - l; low.y *= mix(1., 1.16, uSun.w);
    float size = mix(.0075, .0125, uSun.w);
    float disc = smoothstep(size * 1.08, size * .92, length(low));
    float limb = sqrt(max(0., 1. - pow(length(low) / size, 2.)));
    real += uSunlight.rgb * disc * (6. + 14. * limb) * through * through;
    c = mix(c, real, detail);
  }
  oColor = vec4(c, detail);
  oThere = vec4(0., 0., 60000., 0.);
}`;
