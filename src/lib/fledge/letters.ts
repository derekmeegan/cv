import { HEAD, SURFACE } from "./glsl";

/**
 * The words of the page, standing up: walls round the outline of every
 * letter, and the letter itself, as it was printed, for a roof.
 */

/** What people paint houses in San Francisco. */
export const PAINT = `
vec3 painted(float s) {
  s = fract(s * 7.31);
  vec3 c = vec3(.93, .87, .76);
  if (s < .12) c = vec3(.95, .62, .50);
  else if (s < .24) c = vec3(.98, .82, .50);
  else if (s < .36) c = vec3(.56, .77, .78);
  else if (s < .48) c = vec3(.93, .72, .72);
  else if (s < .58) c = vec3(.67, .78, .62);
  else if (s < .70) c = vec3(.60, .68, .85);
  else if (s < .80) c = vec3(.88, .50, .42);
  return c * c;
}
`;

export const WALL_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iEnds;
layout(location = 2) in vec4 iMore; // facing at each end, height, a number of its own
layout(location = 3) in vec4 iAlong; // the middle of its word; how far round the letter
out vec3 vPos;
out vec3 vNormal;
out vec4 vWall; // along, up, height, number
void main() {
  float tall = iMore.z * rise(vec3(iAlong.x, 0., iAlong.y));
  vPos = vec3(mix(iEnds.xy, iEnds.zw, aCorner.x), aCorner.y * tall).xzy;
  float a = mix(iMore.x, iMore.y, aCorner.x);
  if (abs(iMore.x - iMore.y) > 3.) a = aCorner.x < .5 ? iMore.x : iMore.y;
  vNormal = vec3(cos(a), 0., sin(a));
  vWall = vec4(mix(iAlong.z, iAlong.w, aCorner.x), vPos.y, iMore.z, iMore.w);
  gl_Position = uViewProj * vec4(vPos, 1.);
}`;

export const WALL_FRAGMENT = `${HEAD}${SURFACE}${PAINT}
in vec3 vPos;
in vec3 vNormal;
in vec4 vWall;
void main() {
  vec3 n = normalize(vNormal);
  if (dot(n, uEye.xyz - vPos) < 0.) n = -n;
  Surface s = surface(vPos, n);
  // It gets darker toward the street.
  s.ao = mix(.52, 1., smoothstep(0., min(vWall.z, 16.), vWall.y));
  s.paper = vec3(1.);
  s.clay = vec3(1.);
  vec3 paint = painted(vWall.w);
  // Windows, on anything tall enough to have floors.
  vec2 cell = vec2(vWall.x / 2.6, vWall.y / 3.3);
  vec2 f = fract(cell), id = floor(cell);
  vec2 soft = fwidth(cell) * .75 + .001;
  float seen = 1. - smoothstep(.25, .7, max(soft.x, soft.y));
  float pane = smoothstep(.27 - soft.x, .27 + soft.x, f.x) * smoothstep(.73 + soft.x, .73 - soft.x, f.x)
    * smoothstep(.26 - soft.y, .26 + soft.y, f.y) * smoothstep(.80 + soft.y, .80 - soft.y, f.y);
  pane = mix(.24, pane, seen) * step(8., vWall.z) * step(vWall.y, vWall.z - 1.4);
  float cornice = smoothstep(vWall.z - 1.1, vWall.z - 1., vWall.y);
  s.flat_ = mix(paint, vec3(.20, .30, .42), pane * .85);
  s.flat_ = mix(s.flat_, vec3(1., .97, .9), cornice);
  float wear = fbm(vPos.xz * .4 + vPos.y * .23, 3);
  s.colour = mix(paint * (.55 + .3 * wear), vec3(.02, .025, .03), pane);
  s.colour = mix(s.colour, vec3(.62, .58, .5), cornice);
  s.rough = mix(.85, .12, pane);
  s.line = .8;
  finish(s);
}`;

export const ROOF_VERTEX = `${HEAD}
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 iBox;
layout(location = 2) in vec2 iMore;
out vec3 vPos;
out vec2 vUv;
flat out float vSeed;
void main() {
  vec2 at = iBox.xy + iBox.zw * aCorner;
  float k = rise(vec3(iBox.x + iBox.z * .5, 0., iBox.y + iBox.w * .5));
  vPos = vec3(at.x, .06 + iMore.x * k, at.y);
  vUv = (at - uPage.xy) * uPage.zw;
  vSeed = iMore.y;
  // Flat on the page it is still part of the page.
  gl_Position = k > 0. ? uViewProj * vec4(vPos, 1.) : vec4(2., 2., 2., 1.);
}`;

/** (Its shadow is letter-shaped too, so this is shared.) */
export const ROOF_CUT = `
uniform sampler2D uType;
in vec3 vPos;
in vec2 vUv;
flat in float vSeed;
`;

export const ROOF_FRAGMENT = `${HEAD}${SURFACE}${PAINT}${ROOF_CUT}
void main() {
  vec4 type = texture(uType, vUv);
  if (type.a < .5) discard;
  Surface s = surface(vPos, vec3(0., 1., 0.));
  vec3 ink = pow(type.rgb, vec3(2.2));
  s.paper = ink;
  s.clay = mix(ink + .2, vec3(1.), .86);
  s.flat_ = mix(painted(vSeed) * .75, vec3(.30, .16, .15), .35);
  float wear = fbm(vPos.xz * .9, 3);
  s.colour = mix(vec3(.18, .17, .16), painted(vSeed) * .5, .4) * (.7 + .5 * wear);
  s.rough = .9;
  s.line = .8;
  finish(s);
}`;
