import type { GL } from "@/lib/fledge/gl";
import { mix } from "@/lib/fledge/math";

import type { Air } from "./air";
import {
  ACROSS,
  center,
  DOWN,
  round,
  SHEET,
  sheetFor,
  turning,
  WALL,
} from "./calendar";

/**
 * One Earth, big enough to see where you are.
 *
 * There is a photograph for each day, and between one day and the next the globe
 * has turned. So it is not faded from one to the other: both are wrapped round a
 * ball, the way they were taken, and the ball turns.
 */

const VERTEX = `#version 300 es
uniform vec4 uAt; // its middle, and half its width and height
out vec2 vP;
void main() {
  vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  gl_Position = vec4(uAt.xy + vP * uAt.zw, 0., 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP;
uniform sampler2D uA, uB;
uniform vec4 uInA, uInB;  // where each is in its sheet: its middle, and half its size
uniform mat3 uToA, uToB;  // from how the ball is turned, to how it was for each
uniform float uT, uRound, uShown, uLight;
out vec4 o;
void main() {
  float r = length(vP);
  float inside = clamp((1. - r) * uRound, 0., 1.) * uShown;
  if (inside <= 0.) discard;
  vec3 v = vec3(vP, sqrt(max(0., 1. - r * r)));
  vec3 a = uToA * v, b = uToB * v;
  // Each knows best what was in the middle of it, and nothing of the far side.
  float ka = smoothstep(-.02, .4, a.z) * (1. - uT), kb = smoothstep(-.02, .4, b.z) * uT;
  vec3 c = texture(uA, uInA.xy + a.xy * vec2(.985, -.985) * uInA.zw).rgb * ka
         + texture(uB, uInB.xy + b.xy * vec2(.985, -.985) * uInB.zw).rgb * kb;
  o = vec4(c / max(ka + kb, 1e-3) * uLight, 1.) * inside;
}`;

/** How many sheets are kept: each is ten megabytes, unpacked. */
const KEPT = 3;

type Three = [number, number, number];

/** Which way is right, up, and toward us, over somewhere on the globe. */
function facing([east, north]: [number, number]): Three[] {
  const [l, p] = [(east * Math.PI) / 180, (north * Math.PI) / 180];
  const { sin, cos } = Math;
  return [
    [-sin(l), cos(l), 0],
    [-sin(p) * cos(l), -sin(p) * sin(l), cos(p)],
    [cos(p) * cos(l), cos(p) * sin(l), sin(p)],
  ];
}

/** From one way of facing to another, for a shader. */
function turned(from: Three[], to: Three[]) {
  const out = new Float32Array(9);
  for (let c = 0; c < 3; c++)
    for (let r = 0; r < 3; r++)
      out[c * 3 + r] =
        to[r][0] * from[c][0] + to[r][1] * from[c][1] + to[r][2] * from[c][2];
  return out;
}

export class Globe {
  /** All of them, small: to make do with until the bigger ones are here. */
  wall: WebGLTexture | null = null;

  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private sheets = new Map<number, { texture?: WebGLTexture }>();
  private gone = new AbortController();

  /** From one day to another; and where it should end up. */
  private a = 0;
  private b = 0;
  private t = 1;
  private to = 0;
  private light = 1;
  private lit = 1;

  constructor(
    private air: Air,
    private onLoad: () => void,
  ) {
    const { gl } = air;
    this.program = this.link(gl);
    this.vao = gl.createVertexArray()!;
  }

  private link(gl: GL) {
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`Globe: ${gl.getProgramInfoLog(program)}`);
    for (const name of [
      "uAt",
      "uA",
      "uB",
      "uInA",
      "uInB",
      "uToA",
      "uToB",
      "uT",
      "uRound",
      "uShown",
      "uLight",
    ])
      this.at[name] = gl.getUniformLocation(program, name);
    return program;
  }

  /** The day to turn to. (`there` is whether the camera caught it.) */
  turnTo(day: number, there: boolean) {
    this.to = day;
    this.lit = there ? 1 : 0.22;
    this.fetch(Math.floor(day / ACROSS));
  }

  /** On by so many seconds. Whether there is any more to come. */
  step(dt: number) {
    this.light += (this.lit - this.light) * Math.min(1, dt * 14);
    if (this.t < 1) {
      const long = Math.min(0.42, turning(this.a, this.b));
      // (Behind, it hurries.)
      const far = Math.abs(this.to - this.b);
      this.t = Math.min(1, this.t + (dt / long) * (far > 1 ? 3 : 1));
    }
    if (this.t >= 1) {
      this.a = this.b;
      if (this.to !== this.a) {
        // A few days off, it goes by way of them. Any more, it goes straight there.
        const off = this.to - this.a;
        this.b = Math.abs(off) <= 3 ? this.a + Math.sign(off) : this.to;
        while (!center(this.b) && this.b !== this.to) this.b += Math.sign(off);
        this.t = 0;
      }
    }
    return this.t < 1 || Math.abs(this.light - this.lit) > 0.01;
  }

  /** Sends for a row of them, if it isn't here; and lets go of the oldest. */
  fetch(row: number) {
    const { sheets, air } = this;
    if (row < 0 || row >= DOWN) return;
    const held = sheets.get(row) ?? {};
    const fresh = !sheets.has(row);
    sheets.delete(row);
    sheets.set(row, held);
    for (const [old, { texture }] of sheets) {
      if (sheets.size <= KEPT) break;
      if (texture) air.gl.deleteTexture(texture);
      sheets.delete(old);
    }
    if (!fresh) return;
    void load(sheetFor(row), this.gone.signal).then(
      (image) => {
        if (this.gone.signal.aborted || sheets.get(row) !== held) return;
        held.texture = air.photograph(image);
        if ("close" in image) image.close();
        this.onLoad();
      },
      () => {
        // There are always the small ones. (It can be asked for again.)
        if (sheets.get(row) === held) sheets.delete(row);
      },
    );
  }

  /** Where a day's picture is to be had from: its sheet, or the wall of them all. */
  private from(day: number) {
    const [row, i] = [Math.floor(day / ACROSS), day % ACROSS];
    const { texture } = this.sheets.get(row) ?? {};
    if (texture) {
      const [w, h] = [1 / SHEET.across, 1 / SHEET.down];
      return {
        texture,
        at: [
          ((i % SHEET.across) + 0.5) * w,
          (Math.floor(i / SHEET.across) + 0.5) * h,
          w / 2,
          h / 2,
        ],
      };
    }
    const [w, h] = [WALL.width / ACROSS, WALL.height / DOWN];
    return {
      texture: this.wall,
      at: [
        WALL.left + (i + 0.5) * w,
        WALL.top + (row + 0.5) * h,
        // (They were hung with a little room between them.)
        w * 0.465,
        h * 0.465,
      ],
    };
  }

  /** On top of whatever has been drawn: at a place in the window, so big. */
  draw(x: number, y: number, radius: number, shown: number) {
    const { gl, width, height } = this.air;
    const { at, a, b, t } = this;
    const [ca, cb] = [center(a), center(b)];
    if (!ca || !cb || radius < 1 || shown <= 0) return;
    const [from, to] = [this.from(a), this.from(b)];
    if (!from.texture || !to.texture) return;

    const off = round(ca[0], cb[0]);
    const [fa, fb] = [facing(ca), facing(cb)];
    // (So far round that neither has seen what is between: then it is only faded.)
    const far = Math.abs(off) > 70;
    const now = facing([ca[0] + off * t, mix(ca[1], cb[1], t)]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(
      at.uAt,
      (x / width) * 2 - 1,
      1 - (y / height) * 2,
      (radius / width) * 2,
      (radius / height) * 2,
    );
    gl.uniform4fv(at.uInA, from.at);
    gl.uniform4fv(at.uInB, to.at);
    gl.uniformMatrix3fv(at.uToA, false, turned(far ? fa : now, fa));
    gl.uniformMatrix3fv(at.uToB, false, turned(far ? fb : now, fb));
    gl.uniform1f(at.uT, t);
    gl.uniform1f(at.uRound, radius);
    gl.uniform1f(at.uShown, shown);
    gl.uniform1f(at.uLight, this.light);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, to.texture);
    gl.uniform1i(at.uB, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform1i(at.uA, 0);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  delete() {
    const { gl } = this.air;
    this.gone.abort();
    for (const { texture } of this.sheets.values())
      if (texture) gl.deleteTexture(texture);
    this.sheets.clear();
    gl.deleteProgram(this.program);
    gl.deleteVertexArray(this.vao);
  }
}

/** Unpacked away from the page, where it can be: or everything else would wait. */
async function load(url: string, signal: AbortSignal) {
  if ("createImageBitmap" in window) {
    const answer = await fetch(url, { signal });
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    return createImageBitmap(await answer.blob());
  }
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
