import type { GL } from "@/lib/fledge/gl";
import { mix, multiply, perspective, view, type V3 } from "@/lib/fledge/math";
import { cutting, WING, type Cut } from "./bird";
import type { Everyone } from "./everyone";

/**
 * The air they fly in, and looking at them in it: the sky, the birds, and the
 * photograph a picture was made from.
 *
 * The photograph is never faded in. When a picture opens, every bird turns its
 * back, spreads its wings and becomes a window on to it; and they grow until
 * they touch, and there is nothing between them that is not the photograph.
 */

export interface Photo {
  texture: WebGLTexture;
  /** Where it hangs: its middle, and half its width and height. */
  at: [x: number, y: number, width: number, height: number];
  /**
   * How far in from each side (left, right, bottom, top) it starts to come
   * apart into birds, as a part of its width. None, where it runs off the page.
   */
  fray?: [number, number, number, number];
  /**
   * How far in from its sides, and from its top and bottom, it gives way to the
   * sky, as a part of it: for one that ends where there is still some window.
   */
  fades?: [sides: number, ends: number];
  /** Hung behind the birds while they are still birds: what is in the photograph and is not them; how much it shows. */
  backing?: { texture: WebGLTexture; much: number };
  /** Where it starts to open, when that is not everywhere at once. */
  first?: [x: number, y: number];
}

export interface Look {
  eye: V3;
  ahead: V3;
  up?: V3;
  /** How much is seen from top to bottom, as an angle. */
  fov: number;
  /**
   * How far the lens is shifted, across and up, in halves of the window: to look
   * straight at something, and have it somewhere else than in the middle.
   */
  shift?: [across: number, up: number];
  /** The sky, at the top and the bottom. */
  top: V3;
  low: V3;
  /** From ink on paper (0) to pale on the dark (1). */
  night: number;
  ink?: V3;
  pale?: V3;
  /** How long a bird is: in the air, and in a picture. */
  body: number;
  picture: number;
  /** How far the birds have opened on to the photograph. */
  open?: number;
  /**
   * Whether, once they have, the photograph is hung behind them too. (It fills
   * the last few gaps; but then nothing can be seen through it when they fly.)
   */
  backed?: boolean;
  photo?: Photo | null;
  /** How far off birds start to go into the haze, and how thick it is. */
  haze?: [from: number, thick: number];
  /** Nearer than this, they have feathers. */
  near?: number;
  /** Only some of us: how many in a hundred, how far gone the rest are; what colour, and how much bigger. */
  some?: {
    share: number;
    rest: number;
    colour?: V3;
    lit?: number;
    big?: number;
  } | null;
  /** How long it is since they were last moved on, in seconds. */
  late?: number;
  /** Light in the sky: where, how wide, what colour. */
  sun?: {
    at: [number, number];
    size: number;
    colour: V3;
    strength: number;
  } | null;
  /** Light in the camera, over everything: where, how wide, how strong. */
  glare?: { at: [number, number]; size: number; strength: number } | null;
  /** Where there are words: birds thin out between these heights (0 to 1, from the bottom), by so much. */
  hush?: { from: number; until: number; much: number } | null;
  /**
   * The same for words anywhere, on a page: four places at most, left, bottom,
   * right and top (0 to 1). Birds near one shut their wings, and nearer still
   * they are gone; so there is only sky behind the words, photograph or no.
   */
  quiet?: [left: number, bottom: number, right: number, top: number][];
  /** How far from those that starts. */
  shy?: [across: number, up: number];
}

/** How much of the photograph there is at a point of it: less, toward a frayed side. */
const FRAY = `
uniform vec4 uFray;
float whole(vec2 uv, float shape) {
  vec4 d = vec4(uv.x, 1. - uv.x, (1. - uv.y) * shape, uv.y * shape);
  vec4 k = smoothstep(vec4(0.), max(uFray, 1e-4), d);
  return k.x * k.y * k.z * k.w;
}`;

/** And how much of that is not sky yet. */
const FADES = `
uniform vec2 uFades;
float held(vec2 uv) {
  if (uFades.x + uFades.y <= 0.) return 1.;
  vec2 k = smoothstep(vec2(0.), max(uFades, 1e-4), min(uv, 1. - uv));
  return k.x * k.y;
}`;

/** How far a photograph has opened at a point of it: all of it at once, or from one place outward. */
const OPENS = `
uniform float uOpen; uniform vec3 uFirst;
float opened(vec2 at) {
  return mix(uOpen, smoothstep(0., 1., uOpen * 2.7 - distance(at, uFirst.xy) * .75), uFirst.z);
}`;

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aC;
layout(location = 1) in vec4 aE;
layout(location = 2) in vec4 iP;
layout(location = 3) in vec4 iV;
layout(location = 4) in vec4 iF;
layout(location = 5) in vec4 iU;
layout(location = 6) in vec4 iC;
layout(location = 7) in vec4 iH;
layout(location = 8) in vec4 iK;
layout(location = 9) in vec4 iT;
layout(location = 10) in vec4 iW;
layout(location = 11) in vec4 iI;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform vec2 uSize;  // in the air; in a picture
uniform vec2 uRange; // how far off this kind of bird is drawn, from and to
uniform float uFine; // whether it has feathers
uniform vec2 uHaze;
uniform float uNight, uLate, uT, uGrown, uSized;
uniform vec3 uInk, uPale;
uniform vec4 uHang;
uniform vec3 uSome; uniform vec3 uLit; uniform float uBig; uniform vec3 uHush;
uniform vec4 uQuiet[4]; uniform vec2 uShy;
out vec3 vC; out float vClear; out float vShow; out float vLit;
${WING}${FRAY}${OPENS}
/** How far among the words somewhere is. */
float quiet(vec3 at) {
  vec4 p = uViewProj * vec4(at, 1.);
  vec2 w = p.xy / p.w * .5 + .5;
  float k = 0.;
  for (int i = 0; i < 4; i++) {
    vec4 q = uQuiet[i];
    vec2 a = smoothstep(q.xy - uShy, q.xy, w) * (1. - smoothstep(q.zw, q.zw + uShy, w));
    k = max(k, a.x * a.y);
  }
  return k;
}
void main() {
  vec3 at = iP.xyz + iV.xyz * uLate;
  float off = distance(uEye, at);
  if (off < uRange.x || off >= uRange.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float show = iC.a, open = opened(at.xy) * show;
  // Along a frayed side they open less, and the last of them not at all.
  vec2 uv = (at.xy - uHang.xy) / uHang.zw * .5 + .5;
  float among = quiet(at);
  float all = whole(vec2(uv.x, 1. - uv.y), uHang.w / uHang.z) * (1. - among);
  open *= smoothstep(.25, .7, all + (fract(iH.w * 13.7 + iK.w * 5.3) - .5) * .9 * step(all, .999));

  // Opening, it spreads its wings, and shows its back.
  Pose w = pose(iP.w + 6.2831853 * iK.x * uLate, iF.w * (1. - open));
  w.arm *= 1. - open; w.hand *= 1. - open;
  vec3 q = shaped(aC, aE, w);
  float turn = iK.w * 6.2831853;
  vec3 f = normalize(mix(iF.xyz, vec3(sin(turn) * .8, 1., .1), open));
  vec3 u = mix(iU.xyz, vec3(0., 0., 1.), open);
  u = normalize(u - dot(u, f) * f);
  vec3 r = cross(f, u);

  // (Any that are picked out are picked out by their size too.)
  float one = step(fract(iH.w * 7.13 + iK.w * 3.7), uSome.x);
  // From one picture to the next it grows, or shrinks, on the way.
  float size = mix(iI.w, iT.w, uSized);
  float len = mix(uSize.x * iK.y, uSize.y * size, show) * (1. + uBig * one * uSome.z);
  // Enough, all told, that nothing is left between it and its neighbours.
  len = mix(len, max(len, min(iW.z, .06) * uGrown), open * open);
  vec3 x = at + (f * q.x + r * q.y + u * q.z) * len;
  gl_Position = uViewProj * vec4(x, 1.);

  // Between day and night they turn one at a time, not all at once.
  float lit = smoothstep(-.04, .04, uNight - .25 - .5 * iH.w);
  vec3 ink = mix(uInk, uPale, lit);
  vec3 up = normalize(u + r * (aC.w * (aC.y + aC.z) * -.4 * sin(w.arm)) * step(aC.y, 5.));
  if (aC.y > 5.) up = normalize(r * cos(aC.z * 6.2831853) + u * sin(aC.z * 6.2831853));
  float sky = .5 + .5 * up.y;
  ink += (aE.z + (sky - .5) * .07) * mix(1., -1.2, lit) * mix(.6, 1., uFine);
  ink = mix(ink, uLit, one * uSome.z);
  vC = mix(ink, iC.rgb, show * (1. - one * uSome.z));
  vLit = open;
  vShow = show;
  vClear = (1. - clamp((off - uHaze.x) * uHaze.y, 0., .72) * (1. - show)) * smoothstep(iW.w - .2, iW.w + .9, uT);
  vClear *= 1. - (1. - one) * uSome.y;
  float y = gl_Position.y / gl_Position.w * .5 + .5;
  vClear *= 1. - uHush.z * smoothstep(uHush.x - .05, uHush.x + .02, y) * smoothstep(uHush.y + .07, uHush.y - .01, y) * (1. - open);
  // (Some of them come nearer to words than others, so there is no edge to it.)
  vClear *= 1. - smoothstep(.45, .75, among + (fract(iH.w * 5.7 + iK.w * 11.3) - .5) * .5);
  // Nor does anyone who can't be seen hide anyone who can.
  if (vClear < .004 && open < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;

/** Where on the photograph a point on the screen looks at. */
const PLANE = `
uniform mat3 uLook; uniform vec3 uFrom; uniform vec4 uAt; uniform vec2 uSize2;
vec2 plane() {
  vec3 d = uLook * vec3(gl_FragCoord.xy / uSize2 * 2. - 1., 1.);
  vec2 p = uFrom.xy - d.xy * uFrom.z / d.z;
  vec2 uv = (p - uAt.xy) / uAt.zw * .5 + .5;
  return vec2(uv.x, 1. - uv.y);
}
float within(vec2 uv) { vec2 k = step(vec2(0.), uv) * step(uv, vec2(1.)); return k.x * k.y; }`;

const SKY = `
uniform vec3 uTop, uLow; uniform vec4 uSun; uniform vec3 uGlow; uniform float uTall;
vec3 sky(vec2 uv) {
  vec3 c = mix(uLow, uTop, smoothstep(0., 1., uv.y));
  if (uSun.w > 0.) {
    vec2 d = (uv - uSun.xy) * vec2(1. / uTall, 1.);
    float r = length(d) / uSun.z;
    c += uGlow * uSun.w * (exp(-r * r) * .6 + .4 / (1. + r * r * 3.));
  }
  return c;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vC; in float vClear; in float vShow; in float vLit;
uniform sampler2D uPhoto; uniform float uHas;
${PLANE}${FADES}${SKY}
out vec4 o;
void main() {
  vec3 behind = sky(gl_FragCoord.xy / uSize2);
  vec3 c = mix(behind, vC, vClear);
  if (vLit > 0. && uHas > 0.) {
    vec2 uv = plane();
    float lit = smoothstep(.0, .3, vLit);
    c = mix(c, texture(uPhoto, uv).rgb, lit * within(uv));
    c = mix(behind, c, 1. - lit * (1. - held(uv)));
  }
  o = vec4(c, 1.);
}`;

const FULL = `#version 300 es
const vec2 at[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
void main() { gl_Position = vec4(at[gl_VertexID], 0., 1.); }`;

/** The sky, and the photograph once there is no more to it than that. */
const BEHIND = `#version 300 es
precision highp float;
uniform sampler2D uPhoto, uBacking; uniform vec2 uHung; // how much of each is there
${PLANE}${FRAY}${FADES}${OPENS}${SKY}
out vec4 o;
void main() {
  vec3 c = sky(gl_FragCoord.xy / uSize2);
  if (uHung.x + uHung.y > 0.) {
    vec2 uv = plane();
    float there = within(uv) * held(uv) * smoothstep(.72, 1., whole(uv, uAt.w / uAt.z));
    c = mix(c, texture(uBacking, uv).rgb, uHung.y * there);
    vec2 at = uAt.xy + (vec2(uv.x, 1. - uv.y) * 2. - 1.) * uAt.zw;
    c = mix(c, texture(uPhoto, uv).rgb, uHung.x * there * smoothstep(.72, .98, opened(at)));
  }
  o = vec4(c, 1.);
}`;

/** Light adds up; the numbers on a screen do not, until they are squared. */
const ADD = `#version 300 es
precision highp float;
uniform sampler2D uFrom; uniform float uPart;
out vec4 o;
void main() { vec3 c = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(pow(c, vec3(2.2)) * uPart, 1.); }`;

const LAST = `#version 300 es
precision highp float;
uniform sampler2D uFrom; uniform float uSeed, uLinear;
uniform vec4 uGlare; uniform vec2 uSize2;
out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).rgb;
  if (uLinear > .5) c = pow(c, vec3(1. / 2.2));
  if (uGlare.w > 0.) {
    vec2 d = (gl_FragCoord.xy / uSize2 - uGlare.xy) * vec2(uSize2.x / uSize2.y, 1.);
    float r = length(d) / uGlare.z, a = atan(d.y, d.x), w = uGlare.w;
    float rays = pow(.5 + .5 * cos(a * 6. + .5), 60.) + .5 * pow(.5 + .5 * cos(a * 9. + 2.), 90.);
    float light = 2.2 * exp(-r * r * 60.) + .5 * exp(-r * r * 7.) + .14 / (1. + r * r * 10.) + rays * .1 * exp(-r * 2.2);
    // Then there is too much of it for the film, what was bright already first.
    float over = max(0., w - 1.);
    // (One that fills the sky is a fire, and goes out as one: amber, and no rays.)
    float hot = uGlare.z > 1. ? 1. - smoothstep(1.2, 5., w) : 0.;
    light -= hot * rays * .1 * exp(-r * 2.2);
    vec3 kind = mix(vec3(2.4, 2.36, 2.26), vec3(2.6, 1.15, .42), hot);
    c = clamp(c, 0., 1.);
    c = c * (1. + over * 1.6);
    c = 1. - (1. - min(c, 1.)) * exp(-light * w * (1. + over * .6) * kind - over * over * .16);
  }
  o = vec4(c + (hash(gl_FragCoord.xy + uSeed) + hash(gl_FragCoord.yx - uSeed) - 1.) / 255., 1.);
}`;

export const INK: V3 = [0.035, 0.04, 0.06];
export const PALE: V3 = [0.95, 0.94, 0.9];

type Slots = Record<string, WebGLUniformLocation>;
interface Shader {
  program: WebGLProgram;
  at: Slots;
}

/** The most there is to draw, in pixels, however big and fine the window. */
export const MOST = 3.7e6;

export function look(canvas: HTMLCanvasElement) {
  return canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
}

export class Air {
  width = 0;
  height = 0;
  private birds: Shader;
  private behind: Shader;
  private add: Shader;
  private last: Shader;
  private cuts: Record<"far" | "plain" | "feathered", Cut>;
  private vao: WebGLVertexArrayObject;
  private empty: WebGLVertexArrayObject;
  private blank: WebGLTexture;
  private frame: WebGLFramebuffer | null = null;
  private colour: WebGLRenderbuffer | null = null;
  private depth: WebGLRenderbuffer | null = null;
  private flat: { texture: WebGLTexture; frame: WebGLFramebuffer } | null =
    null;
  private sum: { texture: WebGLTexture; frame: WebGLFramebuffer } | null = null;
  private summing = false;
  private shot = 0;

  constructor(
    readonly gl: GL,
    private samples = 4,
  ) {
    this.birds = this.shader(VERTEX, FRAGMENT);
    this.behind = this.shader(FULL, BEHIND);
    this.add = this.shader(FULL, ADD);
    this.last = this.shader(FULL, LAST);
    this.cuts = {
      far: cutting(gl, "far"),
      plain: cutting(gl, "plain"),
      feathered: cutting(gl, "feathered"),
    };
    this.vao = gl.createVertexArray()!;
    this.empty = gl.createVertexArray()!;
    this.blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array(4),
    );
  }

  private shader(vertex: string, fragment: string): Shader {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(`Air: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`Air: ${gl.getProgramInfoLog(program)}`);
    const at: Slots = {};
    const count =
      (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number) ?? 0;
    for (let i = 0; i < count; i++) {
      const { name } = gl.getActiveUniform(program, i)!;
      at[name] = gl.getUniformLocation(program, name)!;
    }
    return { program, at };
  }

  private target(kind: number) {
    const { gl, width, height } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, kind, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    return { texture, frame };
  }

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    const { gl } = this;
    this.drop();
    this.width = width;
    this.height = height;
    const most = gl.getParameter(gl.MAX_SAMPLES) as number;
    const n = Math.min(this.samples, most ?? 0);
    this.frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    this.colour = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.colour);
    gl.renderbufferStorageMultisample(
      gl.RENDERBUFFER,
      n,
      gl.RGBA8,
      width,
      height,
    );
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.RENDERBUFFER,
      this.colour,
    );
    this.depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorageMultisample(
      gl.RENDERBUFFER,
      n,
      gl.DEPTH_COMPONENT24,
      width,
      height,
    );
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      this.depth,
    );
    this.flat = this.target(gl.RGBA8);
  }

  private drop() {
    const { gl } = this;
    gl.deleteFramebuffer(this.frame);
    gl.deleteRenderbuffer(this.colour);
    gl.deleteRenderbuffer(this.depth);
    for (const t of [this.flat, this.sum]) {
      if (!t) continue;
      gl.deleteTexture(t.texture);
      gl.deleteFramebuffer(t.frame);
    }
    this.flat = this.sum = null;
  }

  /** The camera, as numbers: for drawing with, and for saying what a pointer is over. */
  lens({
    eye,
    ahead,
    up = [0, 1, 0],
    fov,
    shift = [0, 0],
  }: Pick<Look, "eye" | "ahead" | "up" | "fov" | "shift">) {
    const shape = this.width / this.height;
    const seen = view(eye, ahead, up);
    const all = multiply(perspective(fov, shape, 0.02, 60), seen);
    for (let i = 0; i < 16; i += 4) {
      all[i] -= shift[0] * all[i + 3];
      all[i + 1] -= shift[1] * all[i + 3];
    }
    // A point on the screen, as a way to look.
    const t = Math.tan(fov / 2);
    const right: V3 = [seen[0], seen[4], seen[8]];
    const over: V3 = [seen[1], seen[5], seen[9]];
    const back: V3 = [seen[2], seen[6], seen[10]];
    const ways = new Float32Array([
      ...right.map((v) => v * t * shape),
      ...over.map((v) => v * t),
      ...back.map(
        (v, i) => right[i] * t * shape * shift[0] + over[i] * t * shift[1] - v,
      ),
    ]);
    return { all, ways };
  }

  private sky({ program, at }: Shader, o: Look, ways: Float32Array) {
    const { gl, width, height } = this;
    gl.useProgram(program);
    gl.uniform3fv(at.uTop, o.top);
    gl.uniform3fv(at.uLow, o.low);
    gl.uniform1f(at.uTall, height / width);
    const { sun, photo } = o;
    gl.uniform4f(
      at.uSun,
      sun?.at[0] ?? 0,
      sun?.at[1] ?? 0,
      sun?.size ?? 1,
      sun?.strength ?? 0,
    );
    gl.uniform3fv(at.uGlow, sun?.colour ?? [0, 0, 0]);
    gl.uniform2f(at.uSize2, width, height);
    gl.uniformMatrix3fv(at.uLook, false, ways);
    gl.uniform3fv(at.uFrom, o.eye);
    gl.uniform4fv(at.uAt, photo?.at ?? [0, 0, 1, 1]);
    gl.uniform4fv(at.uFray, photo?.fray ?? [0, 0, 0, 0]);
    gl.uniform2fv(at.uFades, photo?.fades ?? [0, 0]);
    gl.uniform4fv(at.uHang, photo?.at ?? [0, 0, 1, 1]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, photo?.texture ?? this.blank);
    gl.uniform1i(at.uPhoto, 0);
    gl.uniform1f(at.uOpen, photo ? (o.open ?? 0) : 0);
    gl.uniform3f(
      at.uFirst,
      photo?.first?.[0] ?? 0,
      photo?.first?.[1] ?? 0,
      photo?.first ? 1 : 0,
    );
  }

  /** Draws everything there is to see, once. */
  private scene(everyone: Everyone, o: Look) {
    const { gl, width, height, birds, behind } = this;
    const { all, ways } = this.lens(o);
    const open = o.photo ? (o.open ?? 0) : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    this.sky(behind, o, ways);
    const backed = o.backed ?? true;
    gl.uniform2f(
      behind.at.uHung,
      backed && open > 0 ? 1 : 0,
      o.photo?.backing?.much ?? 0,
    );
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, o.photo?.backing?.texture ?? this.blank);
    gl.uniform1i(behind.at.uBacking, 1);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (backed && open > 0.995 && !o.photo?.fray?.some(Boolean)) return;

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.sky(birds, o, ways);
    const { at } = birds;
    gl.uniformMatrix4fv(at.uViewProj, false, all);
    gl.uniform3fv(at.uEye, o.eye);
    gl.uniform2fv(at.uHaze, o.haze ?? [3, 0.42]);
    gl.uniform1f(at.uT, everyone.time);
    gl.uniform1f(at.uSized, everyone.sized);
    gl.uniform1f(at.uLate, o.late ?? 0);
    gl.uniform1f(at.uNight, o.night);
    gl.uniform1f(at.uGrown, backed ? 5.4 : 9);
    gl.uniform1f(at.uHas, o.photo ? 1 : 0);
    gl.uniform3fv(at.uInk, o.ink ?? INK);
    gl.uniform3fv(at.uPale, o.pale ?? PALE);
    gl.uniform3f(
      at.uSome,
      o.some?.share ?? 1,
      o.some?.rest ?? 0,
      o.some?.lit ?? 0,
    );
    gl.uniform3fv(at.uLit, o.some?.colour ?? PALE);
    gl.uniform1f(at.uBig, o.some?.big ?? 0.6);
    const quiet = new Float32Array(16).fill(9);
    o.quiet?.slice(0, 4).forEach((words, i) => quiet.set(words, i * 4));
    gl.uniform4fv(at["uQuiet[0]"], quiet);
    gl.uniform2fv(at.uShy, o.shy ?? [0.1, 0.1]);
    gl.uniform3f(
      at.uHush,
      o.hush?.from ?? 0,
      o.hush?.until ?? 0,
      o.hush?.much ?? 0,
    );
    const near = o.near ?? 0;
    gl.uniform2f(at.uSize, o.body, o.picture);
    const draw = (
      cut: Cut,
      range: [number, number],
      from = 0,
      copies = everyone.count,
    ) => {
      gl.uniform2fv(at.uRange, range);
      gl.uniform1f(at.uFine, cut === this.cuts.feathered ? 1 : 0);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, cut.buffer);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
        gl.vertexAttribDivisor(i, 0);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cut.order);
      everyone.attach(2, from);
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        cut.count,
        gl.UNSIGNED_SHORT,
        0,
        copies,
      );
    };
    // Those with feathers; those among them; and everyone else.
    const { far, plain, feathered } = this.cuts;
    const among = near > 0 ? near + 1.4 : 0;
    draw(far, [among, 1e3]);
    if (among > 0) draw(plain, [near, among]);
    if (near > 0)
      for (const i of everyone.near(o.eye, near + 0.15))
        draw(feathered, [0, near], i, 1);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  }

  private flatten() {
    const { gl, width, height } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.flat!.frame);
    gl.blitFramebuffer(
      0,
      0,
      width,
      height,
      0,
      0,
      width,
      height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
  }

  private show(from: WebGLTexture, linear: boolean, glare: Look["glare"]) {
    const { gl, last } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(last.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from);
    gl.uniform1i(last.at.uFrom, 0);
    gl.uniform1f(last.at.uLinear, linear ? 1 : 0);
    gl.uniform1f(last.at.uSeed, (this.shot++ % 64) * 7.1);
    gl.uniform2f(last.at.uSize2, this.width, this.height);
    gl.uniform4f(
      last.at.uGlare,
      glare?.at[0] ?? 0,
      glare?.at[1] ?? 0,
      glare?.size ?? 1,
      glare?.strength ?? 0,
    );
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  /** As it happens. */
  draw(everyone: Everyone, o: Look) {
    this.scene(everyone, o);
    this.flatten();
    this.show(this.flat!.texture, false, o.glare);
  }

  /** For film: the shutter stays open while so many of these are added up. */
  expose(everyone: Everyone, o: Look, part: number) {
    const { gl, add } = this;
    if (!this.sum) {
      gl.getExtension("EXT_color_buffer_float");
      this.sum = this.target(gl.RGBA16F);
    }
    if (!this.summing) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sum.frame);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.summing = true;
    }
    this.scene(everyone, o);
    this.flatten();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sum.frame);
    gl.viewport(0, 0, this.width, this.height);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(add.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.flat!.texture);
    gl.uniform1i(add.at.uFrom, 0);
    gl.uniform1f(add.at.uPart, part);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }

  /** The shutter closes. */
  close(glare?: Look["glare"]) {
    if (!this.sum) return;
    this.summing = false;
    this.show(this.sum.texture, true, glare);
  }

  photograph(image: TexImageSource) {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /** A photograph of nothing but light. */
  light([r, g, b]: V3) {
    const texel = new ImageData(1, 1);
    texel.data.set([r * 255, g * 255, b * 255, 255]);
    return this.photograph(texel);
  }

  delete() {
    const { gl } = this;
    this.drop();
    for (const s of [this.birds, this.behind, this.add, this.last])
      gl.deleteProgram(s.program);
    for (const cut of Object.values(this.cuts)) {
      gl.deleteBuffer(cut.buffer);
      gl.deleteBuffer(cut.order);
    }
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.empty);
    gl.deleteTexture(this.blank);
  }
}
