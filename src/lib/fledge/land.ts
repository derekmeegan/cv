import { HEAD, SURFACE } from "./glsl";

/**
 * The ground: the page and the streets beyond it, flat; then San Francisco
 * to the left, the headlands to the right, and an island or two. How high it
 * all is gets worked out once, by the graphics card, into a picture.
 */

/** What the picture of the heights covers: left, far edge, width, depth. */
export const LAND = [-5400, -11200, 11200, 12400] as const;

const MAP = `
const vec4 LAND = vec4(${LAND.map((v) => v.toFixed(1)).join(", ")});
vec2 landUv(vec2 p) { return (p - LAND.xy) / LAND.zw; }
`;

export const HEIGHTS = `${HEAD}${MAP}
in vec2 vUv;
out vec4 oHeight;

float ss(float a, float b, float v) { return smoothstep(a, b, v); }
/** Where the shore is, on the San Francisco side and the Marin side. */
float south(float z) {
  float x = 900.;
  x -= 1270. * ss(-2950., -3040., z);
  x -= 60. * ss(-3100., -4200., z);
  x -= 130. * ss(-4300., -5000., z);
  x += 90. * ss(-5020., -5200., z);
  x -= 230. * ss(-5230., -5560., z);
  x -= 560. * ss(-5500., -6700., z);
  x -= 1200. * ss(-6700., -9500., z);
  return x;
}
float north(float z) {
  float x = 3700.;
  x -= 1300. * ss(-3000., -4500., z);
  x -= 1100. * ss(-4400., -4980., z);
  x -= 660. * ss(-4900., -5440., z);
  x += 110. * ss(-5640., -6100., z);
  x += 150. * ss(-6300., -7600., z);
  x -= 250. * ss(-8000., -9000., z);
  return x;
}
float ridges(vec2 p, int n) {
  float a = .55, v = 0., w = 1.;
  mat2 turn = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < n; i++) {
    float r = 1. - abs(noise(p) * 2. - 1.);
    r *= r;
    v += r * a * w;
    w = clamp(r * 1.6, 0., 1.);
    p = turn * p * 2.05 + 9.7;
    a *= .48;
  }
  return v;
}
float height(vec2 p) {
  // Shores wander.
  float jag = (fbm(p * .006, 5) - .5) * 150. + (fbm(p * .03, 3) - .5) * 26.;
  float calm = ss(-3060., -3200., p.y);
  float l = south(p.y) - p.x + jag * mix(.12, 1., calm) * ss(-300., -380., p.x);
  float r = p.x - north(p.y) + jag;

  float h = -6. - 24. * clamp(min(-l, -r) / 160., 0., 1.);

  // San Francisco: low by the water, then hills, one behind another.
  if (l > -40.) {
    float inland = ss(20., 700., l);
    float hills = fbm(p * .0021 + 3.1, 6);
    float up = 2.5 + 26. * ss(0., 90., l) * ss(-4600., -5150., p.y);
    up += inland * (hills * hills * 330. - 8.);
    up += 190. * exp(-pow(length((p - vec2(-2050., -3300.)) / vec2(520., 420.)), 2.));
    // Past the bridge it is cliffs.
    float cliff = ss(-5300., -5700., p.y);
    up += cliff * (ss(0., 55., l) * 44. + ridges(p * .0055, 5) * 38. * ss(0., 200., l));
    h = mix(h, max(up, 1.5), ss(-6., 9., l));
  }
  // Marin: straight up out of the water.
  if (r > -40.) {
    float up = ss(0., 90., r) * 46. + ss(0., 520., r) * 105.;
    up *= .55 + .75 * fbm(p * .004 + 8.3, 4);
    up += ridges(p * .0023 + 1.7, 7) * 185. * ss(-10., 420., r);
    float east = ss(-4800., -3900., p.y);
    up = mix(up, up * .55, east);
    h = max(h, mix(h, up, ss(-6., 10., r)));
  }
  // Alcatraz, and Angel Island behind it.
  vec2 a = (p - vec2(372., -3775.)) / vec2(122., 50.);
  float rock = 1. - length(a) + (fbm(p * .045, 4) - .5) * .5;
  h = max(h, mix(-20., 17. + 11. * fbm(p * .05, 4), ss(-.06, .30, rock)));
  vec2 b = (p - vec2(1520., -4120.)) / vec2(470., 330.);
  float isle = 1. - length(b) + (fbm(p * .007, 4) - .5) * .6;
  h = max(h, mix(-20., 215. * pow(max(isle, 0.), .9) * (.65 + .6 * ridges(p * .005, 5)) + 6., ss(-.02, .06, isle)));

  // The page, and downtown past it, are as flat as paper.
  float inner = max(abs(p.x) - 770., p.y - 2000.);
  float flat_ = (1. - ss(0., 180., inner)) * step(-2960., p.y);
  if (p.x > 0.) flat_ = step(p.x, 880.) * step(-2960., p.y);
  if (p.y > -2960.) h = mix(h, 0., flat_);
  else h = mix(h, -26., ss(-2960., -2964., p.y) * step(-370., p.x) * step(p.x, 900.) * step(-3040., p.y));
  return h;
}
void main() {
  vec2 p = LAND.xy + vUv * LAND.zw;
  const float e = 5.;
  float h = height(p);
  vec3 n = normalize(vec3(height(p - vec2(e, 0.)) - height(p + vec2(e, 0.)), 2. * e, height(p - vec2(0., e)) - height(p + vec2(0., e))));
  oHeight = vec4(h, n.x, n.z, 1.);
}`;

export const LAND_VERTEX = `${HEAD}${MAP}
layout(location = 0) in vec2 aAt;
uniform sampler2D uHeights;
out vec3 vPos;
out float vHigh;
void main() {
  float h = textureLod(uHeights, landUv(aAt), 0.).r;
  float k = rise(vec3(aAt.x, 0., aAt.y));
  vHigh = h;
  vPos = vec3(aAt.x, h * k, aAt.y);
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const LAND_FRAGMENT = `${HEAD}${SURFACE}${MAP}
uniform sampler2D uHeights;
uniform sampler2D uType;
uniform sampler2D uRest;
in vec3 vPos;
in float vHigh;

vec3 bumps(vec2 p, float far) {
  vec2 g = vec2(0.);
  float a = 1., f = .045;
  for (int i = 0; i < 4; i++) {
    float keep = 1. - smoothstep(.10, .45, f * far * .0022);
    if (keep <= 0.) break;
    float e = .35 / f * .2;
    float c = noise(p * f);
    g += keep * a * vec2(c - noise((p + vec2(e, 0.)) * f), c - noise((p + vec2(0., e)) * f)) / e * 5.;
    f *= 2.9; a *= .42;
  }
  return vec3(g.x, 0., g.y);
}

void main() {
  vec2 uv = landUv(vPos.xz);
  vec4 map = texture(uHeights, uv);
  float far = distance(vPos, uEye.xyz);
  bool level = vPos.z > -2962. && abs(vPos.x) < 900. && abs(vHigh) < .01;
  float up = rise(vec3(vPos.x, 0., vPos.z));
  vec3 ng = normalize(vec3(map.g * up, sqrt(max(0., 1. - map.g * map.g - map.b * map.b)) , map.b * up));
  if (level) ng = vec3(0., 1., 0.);
  Surface s = surface(vPos, ng);

  if (level) {
    // The page: exactly as it was. The words are lifted off it.
    vec2 at = (vPos.xz - uPage.xy) * uPage.zw;
    vec3 rest = vec3(1.);
    vec4 type = vec4(0.);
    if (at.x > 0. && at.y > 0. && at.x < 1. && at.y < 1.) {
      rest = texture(uRest, at).rgb;
      type = texture(uType, at);
      type.a *= 1. - smoothstep(.0, .12, up);
    }
    // (Laid over one another the way a browser does it, or it comes out paler.)
    s.paper = pow(mix(rest, type.rgb, type.a), vec3(2.2));
    rest = pow(rest, vec3(2.2));
    type.rgb = pow(type.rgb, vec3(2.2));
    s.clay = mix(vec3(1.), rest, .55);
    // Streets, with a sidewalk either side of each.
    vec2 block_ = (vPos.xz + vec2(0., 38.)) / 76.;
    vec2 lot = abs(fract(block_) - .5) * 76.;
    float px = far / uLook.w * 1.5 + .02;
    float beyond = smoothstep(-2150., -2170., vPos.z);
    vec2 on = smoothstep(29. - px, 29. + px, lot);
    float road = max(on.x, on.y);
    float walk = max(smoothstep(24.5 - px, 24.5 + px, lot.x), smoothstep(24.5 - px, 24.5 + px, lot.y)) * (1. - road);
    float curb = smoothstep(.35 + px, .15, abs(max(lot.x, lot.y) - 28.8)) * (1. - road);
    // Paint: down the middle, between the lanes, and where you cross.
    float cross_ = on.x * on.y;
    vec2 mid = 38. - lot;
    vec2 dashes = step(.5, fract(vPos.zx / 7.));
    vec2 yellow = smoothstep(.12 + px, .04, abs(mid - .28)) * on * (1. - cross_);
    vec2 white = smoothstep(.10 + px, .04, abs(mid - 4.6)) * dashes * on * (1. - cross_);
    vec2 zebra = step(.5, fract(vPos.xz / 1.5)) * on * (1. - cross_) * smoothstep(24.6 - px, 24.6 + px, lot.yx) * (1. - smoothstep(27.8 - px, 27.8 + px, lot.yx));
    float dash = max(max(yellow.x, yellow.y), max(max(white.x, white.y), max(zebra.x, zebra.y))) * beyond;
    float gold = max(yellow.x, yellow.y);
    road *= beyond;
    vec3 pave = mix(vec3(.90, .835, .72), rest, .5 * step(dot(rest, vec3(1.)), 2.9));
    s.flat_ = mix(pave, vec3(.46, .49, .56), road);
    s.flat_ = mix(s.flat_, mix(vec3(1.), vec3(1., .82, .4), gold), dash * .85);
    s.flat_ = mix(s.flat_, vec3(.97, .93, .85), walk * beyond * .6);
    float wear = fbm(vPos.xz * .13, 5), fine = fbm(vPos.xz * 1.7, 3);
    vec3 ground_ = mix(vec3(.30, .285, .26), vec3(.30, .29, .275), walk);
    vec2 slab = abs(fract(vPos.xz / 1.6) - .5);
    ground_ *= 1. - .28 * walk * smoothstep(.47 - px * .3, .49, max(slab.x, slab.y)) * exp(-px * 6.);
    vec3 tar = vec3(.060, .061, .065) * mix(1., .72, smoothstep(1.4, .4, abs(abs(min(mid.x, mid.y) - 2.4) - .8)) * .5);
    s.colour = mix(ground_, tar, road) * (.62 + .70 * wear) * (.8 + .4 * fine);
    s.colour = mix(s.colour, vec3(.42, .41, .39), curb * beyond * .7);
    s.colour = mix(s.colour, mix(vec3(.52), vec3(.52, .33, .05), gold), dash * (.55 + .4 * fine));
    s.rough = mix(.92, .55, road * smoothstep(.3, .7, wear));
    s.line = 0.;
    finish(s);
    return;
  }
  if (vHigh < SEA - 7. && up > .5) discard;

  vec3 n = normalize(ng + bumps(vPos.xz, far) * up * vec3(1., 0., 1.));
  s.n = n;
  float steep = 1. - ng.y;
  // Drawn, it is a map: a line for every so many feet.
  float step_ = 14.;
  float level_ = vHigh / step_, wide = fwidth(level_);
  float line = 1. - smoothstep(.55, 1.5, abs(fract(level_ - .5) - .5) / max(wide, 1e-4));
  line *= (1. - smoothstep(.16, .5, wide)) * smoothstep(.3, .8, up) * step(1., vHigh);
  s.paper = mix(vec3(1.), INK, line * .42 * exp(-far / 4500.));
  s.line = .55;
  // In flat colour: sand, dry grass, scrub, rock.
  float patch_ = fbm(vPos.xz * .012, 5), scrub = fbm(vPos.xz * .06 + 4., 4);
  float rock = smoothstep(.18, .34, steep + (scrub - .5) * .22);
  float sand = 1. - smoothstep(.5, 4.5, vHigh + (scrub - .5) * 3.);
  vec3 grass = mix(vec3(.80, .66, .33), vec3(.38, .50, .25), smoothstep(.40, .56, patch_));
  s.flat_ = mix(grass, vec3(.63, .40, .30), rock * .9);
  s.flat_ = mix(s.flat_, vec3(.95, .85, .62), sand);
  // For real.
  float tuft = fbm(vPos.xz * .5, 3) ;
  vec3 dry = mix(vec3(.23, .165, .075), vec3(.32, .24, .115), tuft);
  vec3 green = mix(vec3(.030, .043, .017), vec3(.085, .10, .035), tuft);
  vec3 real = mix(dry, green, smoothstep(.36, .56, patch_ + (scrub - .5) * .4));
  float strata = noise(vec2(vPos.y * .28 + scrub * 3., vPos.x * .02));
  vec3 stone = mix(vec3(.10, .075, .058), vec3(.27, .195, .14), strata * .7 + tuft * .3);
  real = mix(real, stone, rock);
  real = mix(real, vec3(.40, .32, .22), sand * (1. - rock * .7));
  real *= mix(.35, 1., smoothstep(-2.6, -.4, vPos.y)); // wet at the edge
  s.colour = real;
  s.rough = mix(.95, .5, (1. - smoothstep(-2.6, -.6, vPos.y)));
  s.ao = mix(.62, 1., smoothstep(.2, .7, scrub));
  finish(s);
}`;

/** The grid it is hung on: finer in the middle, where the flight goes. */
export function landMesh(across: number, down: number) {
  const data = new Float32Array((across + 1) * (down + 1) * 2);
  const index = new Uint32Array(across * down * 6);
  let k = 0;
  for (let j = 0; j <= down; j++) {
    const z = LAND[1] + (LAND[3] * j) / down;
    for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1;
      data[k++] = 200 + 1500 * u + 3900 * u * u * u;
      data[k++] = z;
    }
  }
  k = 0;
  for (let j = 0; j < down; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.set([a, b, a + 1, a + 1, b, b + 1], k);
      k += 6;
    }
  return { data, index };
}
