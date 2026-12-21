import { FLAT_SKY, HEAD, SKY_MAP } from "./glsl";

/**
 * Everything that is done to the picture rather than in the world: the fog
 * that lies in it, the ink lines round things, the glow of what is bright,
 * and at last the developing of it.
 */

/** For shaders that are all picture. */
export const SCREEN_VERTEX = `#version 300 es
layout(location = 0) in vec2 aAt;
out vec2 vUv;
void main() {
  vUv = aAt * .5 + .5;
  gl_Position = vec4(aAt, 0., 1.);
}`;
/** The same, but behind everything. */
export const BACKDROP_VERTEX = SCREEN_VERTEX.replace("0., 1.);", "1., 1.);");

/**
 * The fog that comes in through the Gate: a slab of it, lying on the water,
 * walked through from front to back with the shadows of the bridge in it.
 */
export const FOG = `${HEAD}${SKY_MAP}
in vec2 vUv;
out vec4 oFog;
uniform sampler2D uThere;
uniform sampler2D uSky;
uniform sampler3D uLumps;
uniform sampler2DShadow uShade1;
uniform int uSteps;
const float CEILING = 150.;
float slab(vec3 p) {
  // Low on the bay, deep over the ocean, pouring through between.
  float out_ = smoothstep(-4250., -6300., p.z);
  float high = mix(5., 50., smoothstep(-4500., -5750., p.z)) + 42. * smoothstep(-5500., -6500., p.z);
  high *= .72 + .5 * smoothstep(60., 460., p.x) * out_;
  return high * smoothstep(-3700., -4700., p.z);
}
float fog(vec3 p, bool fine) {
  float high = slab(p);
  if (high < 1. || p.y > high * 1.9) return 0.;
  vec3 q = p + vec3(uEye.w * 1.4, -uEye.w * .35, uEye.w * 7.);
  vec4 big = textureLod(uLumps, q * vec3(.0017, .0031, .0017), 0.);
  float top = high * (.35 + 1.45 * big.a);
  float c = smoothstep(top, top - 16. - high * .22, p.y);
  c *= smoothstep(.34, .62, big.a + .24 * smoothstep(-5350., -6200., p.z) + .06 * smoothstep(8., 0., p.y));
  if (fine && c > 0.) {
    vec4 bits = textureLod(uLumps, q * vec3(.0088, .0125, .0088), 0.);
    c = clamp(c - (1. - bits.r * .5 - bits.g * .5) * .55 * (1.25 - c), 0., 1.);
  }
  return c;
}
float forward(float mu, float g) { return (1. - g * g) / (4. * PI * pow(1. + g * g - 2. * g * mu, 1.5)); }
/** Sixteen different numbers, arranged so that any four by four has them all. */
float tiled(ivec2 p) {
  int x = p.x & 3, y = p.y & 3, a = x ^ y;
  return (float(((a & 1) << 3) | ((y & 1) << 2) | (a & 2) | ((y & 2) >> 1)) + .5) / 16.;
}
void main() {
  vec4 end = uInvViewProj * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(end.xyz / end.w - uEye.xyz);
  float reach = min(textureLod(uThere, vUv, 0.).z, 7000.);
  float a = 0., b = reach;
  if (abs(d.y) > 1e-4) {
    float t0 = (SEA - uEye.y) / d.y, t1 = (CEILING - uEye.y) / d.y;
    a = max(a, min(t0, t1)); b = min(b, max(t0, t1));
  }
  oFog = vec4(0., 0., 0., 1.);
  if (b <= a) return;
  vec3 l = uSun.xyz;
  float mu = dot(d, l);
  float phase = forward(mu, .78) * .55 + forward(mu, .25) * .75;
  float glow = forward(mu, .62);
  vec3 up = textureLod(uSky, skyUv(vec3(0., 1., 0.)), 5.).rgb;
  vec3 low = textureLod(uSky, skyUv(normalize(vec3(d.x, .10, d.z))), 5.).rgb;
  vec3 sun = uSunlight.rgb;
  float turn = tiled(ivec2(gl_FragCoord.xy));
  vec3 sum = vec3(0.);
  float stay = 1.;
  float n = float(uSteps);
  float last = a;
  for (int i = 0; i < uSteps; i++) {
    float e = (float(i) + 1.) / n;
    float next = a + (b - a) * e * e;
    float t = mix(last, next, turn), dt = next - last;
    last = next;
    vec3 p = uEye.xyz + d * t;
    float here = reached(4, p);
    if (here <= 0.) continue;
    float c = fog(p, true);
    vec3 at = (uShadow1 * vec4(p, 1.)).xyz * .5 + .5;
    float lit = max(abs(at.x - .5), abs(at.y - .5)) < .495 && at.z < 1. ? texture(uShade1, at - vec3(0., 0., .001)) : 1.;
    // Even clear air has something in it, for the light to show up in.
    float thin = .00010 * exp(-max(p.y, 0.) / 60.) * (1. + .8 * uSun.w);
    float thick = c * .021;
    float all = (thick + thin) * here;
    if (all < 1e-6) continue;
    float block = 0.;
    if (c > 0.) block = fog(p + l * 16., false) * 22. + fog(p + l * 50., false) * 48. + fog(p + l * 130., false) * 110.;
    float beam = exp(-block * .017) + .32 * exp(-block * .0045) + .10;
    vec3 light = sun * lit * mix(glow, beam * phase, thick / (thick + thin));
    light += mix(low, up, .45) * (.30 + .3 * smoothstep(0., 60., p.y)) * mix(.75, 1., thick / (thick + thin));
    float gone = 1. - exp(-all * dt);
    sum += stay * gone * light;
    stay *= 1. - gone;
    if (stay < .01) { stay = 0.; break; }
  }
  oFog = vec4(sum, stay);
}`;

/** The world, its lines, and the fog over it. */
export const COMPOSE = `${HEAD}
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uWorld;
uniform sampler2D uThere;
uniform sampler2D uFog;
uniform vec2 uFogSize;
uniform bool uFoggy;
uniform bool uInky;

vec3 unpack(vec2 e) {
  vec3 n = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y);
  if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
  return normalize(n);
}
void main() {
  vec4 c = texture(uWorld, vUv);
  vec4 here = texture(uThere, vUv);
  float far = here.z;
  if (uInky) {
    vec4 end = uInvViewProj * vec4(vUv * 2. - 1., 1., 1.);
    vec3 d = normalize(end.xyz / end.w - uEye.xyz);
    vec2 px = uScreen.zw * uMode.z;
    vec4 r = texture(uThere, vUv + vec2(px.x, 0.)), l = texture(uThere, vUv - vec2(px.x, 0.));
    vec4 t = texture(uThere, vUv + vec2(0., px.y)), b = texture(uThere, vUv - vec2(0., px.y));
    // Whichever is nearest is the thing the line belongs to.
    vec4 near = here;
    if (r.z < near.z) near = r;
    if (l.z < near.z) near = l;
    if (t.z < near.z) near = t;
    if (b.z < near.z) near = b;
    float z = near.z;
    // A flat thing seen at a slant is not an edge: how far off its
    // neighbours are would change evenly.
    float bend = max(abs(r.z + l.z - 2. * here.z), abs(t.z + b.z - 2. * here.z)) / z;
    float gap = smoothstep(.012, .05, bend);
    vec3 n = unpack(here.xy);
    float crease = here.z > 5e4 ? 0. : max(max(1. - dot(n, unpack(r.xy)), 1. - dot(n, unpack(l.xy))), max(1. - dot(n, unpack(t.xy)), 1. - dot(n, unpack(b.xy))));
    crease = smoothstep(.27, .5, crease);
    float weight = max(max(near.w, here.w), max(max(r.w, l.w), max(t.w, b.w)));
    float line = max(gap, crease * .8) * step(z, 5e4) * weight;
    vec3 p = uEye.xyz + d * z;
    line *= mix(.16, 1., exp(-z / 850.));
    float light = reached(1, p), colour = reached(2, p), detail = reached(3, p);
    line *= mix(mix(1., .34, light), .30, colour) * (1. - detail);
    vec3 pen = mix(INK, mix(vec3(.22, .27, .36), c.rgb * c.rgb * .4, colour), light);
    c.rgb = mix(c.rgb, pen, clamp(line, 0., 1.));
  }
  if (uFoggy) {
    // The fog was done small: of the four nearest, whichever were looking at
    // something about as far off as this.
    vec2 at = vUv * uFogSize - .5, f = fract(at);
    ivec2 i = ivec2(floor(at)), most = ivec2(uFogSize) - 1;
    vec4 sum = vec4(0.);
    float all = 0.;
    for (int k = 0; k < 16; k++) {
      ivec2 o = ivec2(k & 3, k >> 2) - 1;
      ivec2 q = clamp(i + o, ivec2(0), most);
      float z = textureLod(uThere, (vec2(q) + .5) / uFogSize, 0.).z;
      vec2 e = abs(vec2(o) - f);
      float w = max(0., 2. - e.x) * max(0., 2. - e.y);
      w *= 1. / (.004 + abs(min(z, 7000.) - min(far, 7000.)) / min(far, 7000.));
      sum += texelFetch(uFog, q, 0) * w;
      all += w;
    }
    sum /= all;
    c.rgb = mix(c.rgb, c.rgb * sum.a + sum.rgb, c.a);
  }
  oColor = c;
}`;

/** What is bright enough to spill. Then smaller and smaller, and back up. */
export const BRIGHT = `${HEAD}
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform bool uFirst;
vec3 take(vec2 o) {
  vec4 c = textureLod(uFrom, vUv + o * uStep, 0.);
  if (!uFirst) return c.rgb;
  vec3 e = c.rgb * uSunlight.w;
  float m = max(e.r, max(e.g, e.b));
  // One dazzling dot should not flicker the whole picture.
  return c.a * c.rgb * smoothstep(.55, 2.2, m) / (1. + m * .035);
}
void main() {
  vec3 c = take(vec2(0.)) * .125;
  c += (take(vec2(-1., -1.)) + take(vec2(1., -1.)) + take(vec2(-1., 1.)) + take(vec2(1., 1.))) * .125;
  c += (take(vec2(-2., 0.)) + take(vec2(2., 0.)) + take(vec2(0., -2.)) + take(vec2(0., 2.))) * .0625;
  c += (take(vec2(-2., -2.)) + take(vec2(2., -2.)) + take(vec2(-2., 2.)) + take(vec2(2., 2.))) * .03125;
  oColor = vec4(max(c, 0.), 1.);
}`;
export const SPREAD = `${HEAD}
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uGain;
vec3 take(float x, float y) { return textureLod(uFrom, vUv + vec2(x, y) * uStep, 0.).rgb; }
void main() {
  vec3 c = take(0., 0.) * 4.;
  c += (take(-1., 0.) + take(1., 0.) + take(0., -1.) + take(0., 1.)) * 2.;
  c += take(-1., -1.) + take(1., -1.) + take(-1., 1.) + take(1., 1.);
  oColor = vec4(c / 16. * uGain, 1.);
}`;

/** Developing it. */
export const DEVELOP = `${HEAD}${SKY_MAP}
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uWorld;
uniform sampler2D uThere;
uniform sampler2D uGlow;
uniform vec4 uSunAt;   // where on the picture the sun is; whether it is; how much gets through
uniform float uRush;
uniform float uKnock;
uniform float uFade;

/** Film (AgX, by Troy Sobotka; fitted by Benjamin Wrensch), a little richer. */
vec3 film(vec3 c) {
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051,
           .0784335999999992, .878468636469772, .0784336,
           .0792237451477643, .0791661274605434, .879142973793104) * c;
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
  float grey = dot(c, vec3(.2126, .7152, .0722));
  c = pow(max(c, 0.), vec3(1.22));
  c = grey + 1.34 * (c - pow(max(grey, 0.), 1.22)) + (pow(max(grey, 0.), 1.22) - grey);
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438,
           -.0980208811401368, 1.15190312990417, -.0980434501171241,
           -.0990297440797205, -.0989611768448433, 1.15107367264116) * c;
  return pow(clamp(c, 0., 1.), vec3(2.2));
}
vec3 look(vec2 uv, out float real) {
  vec4 c = texture(uWorld, uv);
  real = c.a;
  vec3 glow = texture(uGlow, uv).rgb;
  vec3 seen = (c.rgb + glow * mix(.035, .075, uSun.w)) * uSunlight.w;
  return mix(clamp(c.rgb + glow * uSunlight.w * .10 * (1. - c.a), 0., 1.), film(max(seen, 0.)), c.a);
}
vec3 toScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() {
  vec2 mid = vUv - .5;
  float real;
  vec3 c = look(vUv, real);
  // Going fast, the edges stream; and the lens splits them a little.
  float rush = uRush * dot(mid, mid) * 1.6 + uKnock * .02;
  if (rush > .0015) {
    vec3 sum = c;
    float r2;
    float turn = grain(gl_FragCoord.xy);
    for (int i = 1; i < 6; i++) sum += look(vUv - mid * rush * (float(i) - turn) * .055, r2);
    c = sum / 6.;
  }
  if (real > .01) {
    vec2 split = mid * dot(mid, mid) * .0065;
    float r2;
    // (Not while it streams: these are not blurred, and would come apart.)
    float still = real * (1. - smoothstep(.0015, .012, rush));
    c.r = mix(c.r, look(vUv + split, r2).r, still);
    c.b = mix(c.b, look(vUv - split, r2).b, still);
    // The sun in the lens.
    if (uSunAt.z > 0.) {
      vec2 wide = vec2(uScreen.x / uScreen.y, 1.);
      vec2 s = (vUv - uSunAt.xy) * wide;
      vec3 hue = normalize(uSunlight.rgb + .001);
      float veil = exp(-length(s) * 3.4) * .13 + exp(-length(s * vec2(.34, 9.)) * 3.) * .10;
      vec2 across = (.5 - uSunAt.xy);
      float ghosts = 0.;
      for (int i = 0; i < 4; i++) {
        float k = float(i);
        vec2 g = (vUv - (uSunAt.xy + across * (.62 + .48 * k))) * wide;
        float size = .022 + .026 * fract(k * .618 + .2);
        ghosts += smoothstep(size, size * .55, length(g)) * .013;
      }
      c += hue * (veil + ghosts) * uSunAt.z * uSunAt.w * real;
    }
    // Warm lights, cool shadows; darker at the corners.
    float grey = dot(c, vec3(.2126, .7152, .0722));
    vec3 cool = mix(vec3(.93, .985, 1.08), vec3(.96, .88, 1.22), uSun.w), hot = mix(vec3(1.045, 1., .94), vec3(1.055, .985, .95), uSun.w);
    c = mix(c, c * mix(cool, hot, smoothstep(.0, .5, grey)), real * .85);
    c = max(mix(vec3(grey), c, 1. + real * mix(.05, .06, uSun.w)), 0.);
    // And a little more between the darks and the lights, as the sun goes.
    c = mix(c, c * c * (3. - 2. * min(c, vec3(1.))) , real * .16 * uSun.w);
    c *= 1. - real * .42 * smoothstep(.18, .95, dot(mid, mid) * 2.3);
  }
  c = toScreen(clamp(c, 0., 1.));
  c += real * (hash2(gl_FragCoord.xy + fract(uEye.w * 7.13) * 311.) - .5) * .020 * (1. - .5 * dot(c, vec3(.333)));
  c = mix(c, vec3(1.), uFade);
  oColor = vec4(c, dot(c, vec3(.299, .587, .114)));
}`;

/** Smooths what steps are left (after FXAA, by Timothy Lottes). */
export const SMOOTH = `${HEAD}
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uFrom;
uniform vec2 uStep;
void main() {
  vec4 m = textureLod(uFrom, vUv, 0.);
  float nw = textureLod(uFrom, vUv + vec2(-.5, -.5) * uStep, 0.).a, ne = textureLod(uFrom, vUv + vec2(.5, -.5) * uStep, 0.).a;
  float sw = textureLod(uFrom, vUv + vec2(-.5, .5) * uStep, 0.).a, se = textureLod(uFrom, vUv + vec2(.5, .5) * uStep, 0.).a;
  float lo = min(m.a, min(min(nw, ne), min(sw, se))), hi = max(m.a, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(.045, hi * .11)) { oColor = vec4(m.rgb, 1.); return; }
  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  float least = 1. / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008));
  d = clamp(d * least, -8., 8.) * uStep;
  vec3 a = .5 * (textureLod(uFrom, vUv + d * (1. / 3. - .5), 0.).rgb + textureLod(uFrom, vUv + d * (2. / 3. - .5), 0.).rgb);
  vec4 e0 = textureLod(uFrom, vUv - d * .5, 0.), e1 = textureLod(uFrom, vUv + d * .5, 0.);
  vec3 b = a * .5 + .25 * (e0.rgb + e1.rgb);
  float luma = dot(b, vec3(.299, .587, .114));
  oColor = vec4(luma < lo || luma > hi ? a : b, 1.);
}`;

/* --- things made of light -------------------------------------------------- */

export const SPARK_FLOATS = 12;

/**
 * Whatever is to be caught, flown through or left behind: flat, always
 * facing you, and drawn over the finished world (so each looks for itself
 * whether anything is in front of it).
 */
export const SPARK_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iAt;    // where, and how big
layout(location = 2) in vec4 iTint;  // colour, and how much
layout(location = 3) in vec4 iKind;  // what; a number of its own; turned; stretched
out vec2 vAt;
out vec4 vTint;
flat out vec4 vKind;
out float vFar;
out vec3 vPos;
flat out float vSize;
void main() {
  vec3 to = iAt.xyz - uEye.xyz;
  float far = length(to);
  vec3 f = to / far;
  vec3 r, u;
  if (iKind.x > .5 && iKind.x < 1.5) {
    // A gate stands across the way, not facing you.
    f = vec3(sin(iKind.z), 0., -cos(iKind.z));
  }
  r = normalize(cross(f, vec3(0., 1., 0.)) + vec3(1e-5, 0., 0.));
  u = cross(r, f);
  if (iKind.x > 2.5) { float c = cos(iKind.z), s = sin(iKind.z); vec3 k = r * c + u * s; u = u * c - r * s; r = k; }
  float size = iAt.w * (iKind.x < .5 || iKind.x > 1.5 ? 1. : 1.);
  // Never so small that it cannot be seen.
  if (iKind.x < .5) size = max(size, far * 7. / uLook.w);
  float pad = iKind.x > .5 && iKind.x < 1.5 ? 1.5 : 1.;
  vAt = aCorner * pad;
  vPos = iAt.xyz + (r * vAt.x * (1. + iKind.w) + u * vAt.y) * size;
  vTint = iTint; vKind = iKind; vFar = distance(vPos, uEye.xyz); vSize = size;
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const SPARK_FRAGMENT = `${HEAD}${SKY_MAP}${FLAT_SKY}
in vec2 vAt;
in vec4 vTint;
flat in vec4 vKind;
in float vFar;
in vec3 vPos;
flat in float vSize;
uniform sampler2D uThere;
layout(location = 0) out vec4 oColor;
void main() {
  float r = length(vAt);
  float z = texture(uThere, gl_FragCoord.xy * uScreen.zw).z;
  float soft = clamp((z - vFar) / (vKind.x > 2.5 ? 1.6 : .4) + .5, 0., 1.);
  if (soft <= 0.) discard;
  float light = reached(1, vPos), colour = reached(2, vPos), detail = reached(3, vPos);
  float px = fwidth(r) + 1e-5;
  vec3 warm = vTint.rgb;
  float fade = exp(-vFar / 1500.);
  // Colour with how much it covers; and what it only adds.
  vec4 flat_ = vec4(0.);
  vec3 glow = vec3(0.);
  if (vKind.x < .5) {
    // Something to catch. On paper: the dot from the line beside a list.
    float edge = smoothstep(.52 + px, .52, r), hole = smoothstep(.36, .36 + px, r);
    vec3 line = mix(INK * 1. + .03, vec3(.16, .20, .30), light);
    flat_ = vec4(mix(vec3(1.), line, hole), edge);
    vec4 disc = vec4(mix(vec3(1., .985, .9), vec3(.98, .56, .12), smoothstep(.26, .30, r)), edge);
    flat_ = mix(flat_, disc, colour);
    float pulse = .85 + .15 * sin(uEye.w * 5. + vKind.y * 40.);
    glow = (warm * 26. * exp(-r * r * 42.) + warm * 1.5 * exp(-r * 5.2)) * smoothstep(1., .6, r) * pulse;
    fade = 1.;
  } else if (vKind.x < 1.5) {
    // A gate: a circle drawn with one stroke, then one made of light.
    float a = atan(vAt.y, vAt.x);
    float wob = (noise(vec2(a * 1.7 + vKind.y * 9., uEye.w * .7)) - .5) * .02;
    float wide = max(.013 + .009 * sin(a * .5 + vKind.y * 6. + uEye.w * .4), px * .9);
    float ring = smoothstep(wide + px, wide - px * .3, abs(r - 1. + wob));
    float thin = smoothstep(px * 1.3, 0., abs(r - 1.09 - wob)) * .5;
    flat_ = vec4(mix(INK, mix(vec3(.15, .2, .32), vec3(.97, .42, .16), colour), light), max(ring, thin));
    float sparkle = pow(noise(vec2(a * 9. - uEye.w * 2., r * 12.)), 4.);
    glow = warm * (18. * exp(-pow((r - 1.) / .014, 2.)) + 2.4 * exp(-abs(r - 1.) * 22.) + sparkle * 12. * exp(-abs(r - 1.) * 30.));
    glow += warm * .10 * smoothstep(1., .2, r) * (.5 + .5 * noise(vAt * 5. + uEye.w));
    fade = 1.;
  } else if (vKind.x < 2.5) {
    // A ring going out from where something was caught.
    float ring = smoothstep(.035 + px, .0, abs(r - .86));
    flat_ = vec4(mix(INK, vec3(.97, .52, .16), colour), ring * .8);
    glow = warm * 5. * ring;
    fade = 1.;
  } else if (vKind.x < 3.5) {
    // A bit of something: spray, dust, a scrap of light.
    float dot_ = smoothstep(1., .1, r);
    flat_ = vec4(mix(INK, warm, light), step(r, .55) * .9);
    glow = warm * dot_ * dot_;
  } else {
    // The air off a wingtip.
    float side = smoothstep(1., .0, abs(vAt.y));
    flat_ = vec4(mix(vec3(.55, .58, .64), vec3(1.), colour), side * .55);
    glow = warm * side * side * .5;
  }
  // Nothing in your eye.
  if (vKind.x > 1.5) fade *= smoothstep(5., 14., vFar);
  flat_.a *= vTint.a * soft * fade;
  glow *= vTint.a * soft * fade;
  // Laid over, or added: both can be said with one kind of blending.
  float cover = flat_.a * (1. - detail);
  oColor = vec4(flat_.rgb * cover + glow * detail, cover);
}`;

export const LAMP_FRAGMENT = `${HEAD}
in vec2 vAt;
in vec4 vGlow;
in float vFar;
uniform sampler2D uThere;
layout(location = 0) out vec4 oColor;
void main() {
  if (texture(uThere, gl_FragCoord.xy * uScreen.zw).z < vFar - 3.) discard;
  float r = length(vAt);
  oColor = vec4(vGlow.rgb * vGlow.a * (exp(-r * r * 9.) * 2.2 + .05 * smoothstep(1., 0., r)) * exp(-vFar / 5200.), 0.);
}`;

/** For shadows: nothing but how far off it is. */
export const NOTHING = `#version 300 es
precision highp float;
void main() {}`;
