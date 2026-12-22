/**
 * What every shader in the game has in common.
 *
 * The idea the whole thing hangs on is in here: `reached(k, p)` says how far
 * the k-th wave has got at a place in the world, and `finish` paints a
 * surface as whatever it should look like there. Every surface knows how it
 * looks drawn on paper, as a white model in the sun, in flat colour and for
 * real; the waves decide which of them you see, one place at a time.
 */

/** The waves, in the order they are let go. */
export const DEPTH = 0;
export const LIGHT = 1;
export const COLOUR = 2;
export const DETAIL = 3;
export const AIR = 4;
export const SUNSET = 5;
export const WAVES = 6;

/** Numbers in the block every shader shares: see Frame in world.ts. */
export const FRAME_FLOATS = 128;

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DShadow;

layout(std140) uniform Frame {
  mat4 uViewProj;
  mat4 uInvViewProj;
  mat4 uShadow0;
  mat4 uShadow1;
  vec4 uEye;      // where the camera is; the time
  vec4 uSun;      // which way the sun is; how low it has got, 0 to 1
  vec4 uSunlight; // its colour on the ground; exposure
  vec4 uScreen;   // size in pixels, and one over it
  vec4 uMode;     // drawing the reflection?; shadow taps; line width; blink
  vec4 uBird;     // where the bird is; how hard it is flying
  vec4 uLook;     // which way the camera faces; pixels per unit at 1 away
  vec4 uPage;     // the page on the ground: left, top, one over its size
  vec4 uFlock;    // how much company it has, 0 to 1
  vec4 uWave[7];
};

const float PI = 3.14159265;
const vec3 INK = vec3(0.0035, 0.0070, 0.0205);
const float SEA = -3.0;

float hash1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec2 hash22(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float hash3(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x),
             mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p, int n) {
  float a = .5, v = 0.;
  mat2 turn = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < n; i++) { v += a * noise(p); p = turn * p * 2.03 + 17.1; a *= .5; }
  return v;
}
/** A different number for each pixel, evenly spread (Jimenez). */
float grain(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(.06711056, .00583715)))); }

/* --- the waves ------------------------------------------------------------ */

/** How far behind the front of a wave this place is (less than 0: ahead). */
float behind(int k, vec3 p) {
  vec4 w = uWave[k];
  if (w.w <= 0.) return -1e6;
  float d = distance(p, w.xyz);
  // Paint creeping over paper does not have a straight edge.
  float rag = noise(p.xz * .045 + p.y * .03) - .5;
  rag += .5 * (noise(p.xz * .17 - p.y * .11) - .5);
  return w.w - d + rag * min(26., w.w * .22);
}
float reached(int k, vec3 p) {
  if (uWave[k].w > 5e4) return 1.;
  return smoothstep(0., 5. + uWave[k].w * .035, behind(k, p));
}
/** Things come up out of the paper with a bounce as the first one passes. */
float rise(vec3 p) {
  if (uWave[0].w > 5e4) return 1.;
  float t = max(0., behind(0, p)) / 95.;
  return t <= 0. ? 0. : 1. - exp(-3.4 * t) * cos(5.6 * t);
}
`;

/** Where in the picture of the whole sky a direction is, and back. */
export const SKY_MAP = `
vec2 skyUv(vec3 d) {
  float t = atan(d.x, -d.z) / PI;
  float e = asin(clamp(d.y, -1., 1.)) / (PI * .5);
  return vec2(.5 + .5 * t * (1.6 - .6 * abs(t)), .5 + .5 * sign(e) * sqrt(abs(e)));
}
vec3 skyDir(vec2 uv) {
  float s = uv.x * 2. - 1., v = uv.y * 2. - 1.;
  float t = sign(s) * (1.6 - sqrt(max(0., 2.56 - 2.4 * abs(s)))) / 1.2;
  float e = sign(v) * v * v * PI * .5, a = t * PI;
  return vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e));
}
`;

/** The sky as it looks drawn, as the backdrop to a model, and in flat colour. */
export const FLAT_SKY = `
vec3 flatHorizon() { return vec3(.985, .905, .765); }
vec3 flatSky(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(flatHorizon(), vec3(.50, .795, .90), smoothstep(.0, .2, h));
  return mix(c, vec3(.17, .48, .77), smoothstep(.12, .75, h));
}
vec3 modelSky(vec3 d) { return mix(vec3(1.), vec3(.80, .835, .885), smoothstep(-.02, .6, d.y)); }
`;

export const SURFACE = `${SKY_MAP}${FLAT_SKY}
uniform sampler2D uSky;
uniform sampler2DShadow uShade0;
uniform sampler2DShadow uShade1;

layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oThere;

struct Surface {
  vec3 p;       // where
  vec3 n;       // which way it faces, with its bumps
  vec3 ng;      // and without
  vec3 paper;   // drawn: what is inside the lines
  vec3 clay;    // as a model: how white
  vec3 flat_;   // in flat colour
  vec3 colour;  // for real
  float rough;
  float metal;
  float ao;
  vec3 glow;    // light of its own
  vec3 through; // light it lets through from behind
  float line;   // how much of an outline it gets
};
Surface surface(vec3 p, vec3 n) {
  return Surface(p, n, n, vec3(1.), vec3(1.), vec3(.9), vec3(.6), .8, 0., 1., vec3(0.), vec3(0.), 1.);
}

float shadeIn(sampler2DShadow map, vec3 at, float spread, float turn, int taps) {
  float lit = 0.;
  for (int i = 0; i < taps; i++) {
    float a = 2.39996 * float(i) + turn, r = sqrt((float(i) + .5) / float(taps));
    lit += texture(map, at + vec3(cos(a), sin(a), 0.) * vec3(r * spread, r * spread, 0.));
  }
  return lit / float(taps);
}
/** Whether the sun gets here: 1 if it does, 0 in shadow. */
float sunAt(vec3 p, vec3 n) {
  float turn = grain(gl_FragCoord.xy) * 6.283;
  int taps = int(uMode.y);
  float slope = 1. - clamp(dot(n, uSun.xyz), 0., 1.);
  vec3 a = (uShadow0 * vec4(p + n * (.12 + .3 * slope), 1.)).xyz * .5 + .5;
  vec2 rim = abs(a.xy - .5);
  float near = max(rim.x, rim.y);
  if (near < .485 && a.z < 1.) {
    float s = shadeIn(uShade0, a - vec3(0., 0., .0007), .0016, turn, taps);
    if (near < .44) return s;
    vec3 b = (uShadow1 * vec4(p + n * (.8 + 1.6 * slope), 1.)).xyz * .5 + .5;
    return mix(s, shadeIn(uShade1, b - vec3(0., 0., .0008), .0009, turn, taps), smoothstep(.44, .485, near));
  }
  vec3 b = (uShadow1 * vec4(p + n * (.8 + 1.6 * slope), 1.)).xyz * .5 + .5;
  vec2 edge = abs(b.xy - .5);
  if (max(edge.x, edge.y) > .495 || b.z > 1.) return 1.;
  return shadeIn(uShade1, b - vec3(0., 0., .0008), .0009, turn, taps);
}

vec3 skyLight(vec3 n) {
  vec3 up = textureLod(uSky, skyUv(normalize(vec3(n.x * .35, .9, n.z * .35))), 5.).rgb;
  vec3 out_ = textureLod(uSky, skyUv(normalize(vec3(n.x, max(n.y, 0.) + .12, n.z - .001))), 5.).rgb;
  vec3 ground = .22 * (uSunlight.rgb * max(uSun.y, .05) / PI + up);
  vec3 c = mix(out_, up, .35 + .45 * clamp(n.y, 0., 1.));
  return mix(ground, c, smoothstep(-.9, .5, n.y));
}
vec3 skyAlong(vec3 d, float rough) {
  d.y = abs(d.y) + .004;
  return textureLod(uSky, skyUv(normalize(d)), rough * 6.5).rgb;
}
/** How much the air between adds and takes away. */
vec3 throughAir(vec3 c, vec3 p, float air) {
  vec3 to = p - uEye.xyz;
  float far = length(to);
  vec3 d = to / far;
  float thick = mix(.000016, .000062, air) * far;
  thick *= exp(-max(p.y, 0.) * .0012);
  vec3 stay = exp(-thick * vec3(.75, 1., 1.42));
  vec3 haze = textureLod(uSky, skyUv(normalize(vec3(d.x, max(d.y, 0.) + .012, d.z))), 2.5).rgb;
  return c * stay + haze * (1. - stay);
}

vec2 packNormal(vec3 n) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  return n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
}

/** The line of light at the front of a wave, as it goes over things. */
vec4 fronts(vec3 p) {
  vec4 on = vec4(0.);
  for (int k = 1; k < 6; k++) {
    if (uWave[k].w <= 0. || uWave[k].w > 5e4) continue;
    float b = behind(k, p), w = 1.6 + uWave[k].w * .012;
    float edge = smoothstep(-w * .5, 0., b) * (1. - smoothstep(0., w * 2.6, b));
    vec3 c = k == 1 ? vec3(1., .93, .78) : k == 2 ? vec3(1., .62, .30) : k == 5 ? vec3(1., .42, .16) : vec3(1., .86, .62);
    on = max(on, vec4(c, edge * (k == 1 ? .45 : .9)));
  }
  return on;
}

void finish(Surface s) {
  if (uMode.x > .5 && s.p.y < SEA - .15) discard;
  vec3 to = uEye.xyz - s.p;
  float far = length(to);
  vec3 v = to / far;
  vec3 l = uSun.xyz;
  float light = reached(1, s.p), colour = reached(2, s.p), detail = reached(3, s.p), air = reached(4, s.p);
  float ndl = dot(s.n, l);
  float sun = light > 0. ? sunAt(s.p, s.ng) : 1.;
  float lit = max(ndl, 0.) * sun;
  float pale = 1. - exp(-far / 5200.);

  // Drawn on paper: fainter further off, but not from straight above.
  vec3 c = mix(s.paper, vec3(1.), .6 - .6 * exp(-max(far - uEye.y * 1.2, 0.) / 5200.));

  // A white model with the sun on it.
  if (light > 0. && colour < 1.) {
    vec3 sky = mix(vec3(.50, .535, .61), vec3(.735, .785, .87), s.n.y * .5 + .5) * s.ao;
    vec3 clay = s.clay * (sky + vec3(.46, .42, .355) * lit);
    c = mix(c, mix(min(clay, vec3(1.)), modelSky(-v), pale), light);
  }
  // Flat colour, in a few tones.
  if (colour > 0. && detail < 1.) {
    float band = smoothstep(.16, .22, lit) * .75 + smoothstep(.62, .68, lit) * .25;
    vec3 tone = mix(vec3(.47, .50, .74), vec3(1.05, 1.02, .96), band);
    vec3 paint = min(s.flat_ * tone * mix(.86, 1., s.ao), vec3(1.)) + s.glow * .02;
    c = mix(c, mix(paint, flatHorizon(), pale * .85), colour);
  }
  // For real.
  if (detail > 0.) {
    vec3 h = normalize(v + l);
    float ndv = max(dot(s.n, v), .02), ndh = max(dot(s.n, h), 0.), vdh = max(dot(v, h), 0.);
    float a = max(s.rough * s.rough, .002), a2 = a * a;
    float dd = ndh * ndh * (a2 - 1.) + 1.;
    float D = a2 / (PI * dd * dd);
    float k = (s.rough + 1.) * (s.rough + 1.) / 8.;
    float G = 1. / ((max(ndl, 0.) * (1. - k) + k) * (ndv * (1. - k) + k) * 4.);
    vec3 f0 = mix(vec3(.04), s.colour, s.metal);
    vec3 F = f0 + (1. - f0) * pow(1. - vdh, 5.);
    vec3 matte = s.colour * (1. - s.metal);
    vec3 real = (matte / PI + min(D * G, 60.) * F) * uSunlight.rgb * lit;
    // (Eyes get used to the blue of the shade, and do not see all of it.)
    vec3 around = skyLight(s.n);
    around = mix(around, vec3(dot(around, vec3(.2126, .7152, .0722))) * vec3(1.06, 1., .95), .42);
    real += matte * around * s.ao * mix(1.75, 1.2, uSun.w);
    vec4 r = s.rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    float e = min(r.x * r.x, exp2(-9.28 * ndv)) * r.x + r.y;
    vec2 ab = vec2(-1.04, 1.04) * e + r.zw;
    real += skyAlong(reflect(-v, s.n), s.rough) * (f0 * ab.x + ab.y) * s.ao * s.ao;
    real += s.through * uSunlight.rgb * sun * (max(-ndl, 0.) * .5 + pow(max(dot(-v, l), 0.), 6.) * .5) / PI;
    real += s.glow;
    real = throughAir(real, s.p, air);
    c = mix(c, real, detail);
  }
  vec4 front = fronts(s.p);
  c = mix(c, front.rgb * mix(1., 5., detail), front.a);
  oColor = vec4(c, detail);
  oThere = vec4(packNormal(s.ng), far, s.line);
}
`;
