/**
 * The painter. It looks at a small picture (stage.ts) and copies it in oil,
 * stroke by stroke, on a canvas that is never wiped: what you see is always
 * thousands of strokes laid over older ones.
 *
 * Each frame it tries a few thousand strokes at random. A stroke is laid only
 * where the canvas is wrong, so whatever has just changed is blocked in
 * broadly and then worked over with smaller and smaller brushes, and the rest
 * is left alone but for a touch here and there.
 */

/**
 * Strokes tried each frame, how long and wide they are, and how wrong the
 * canvas has to be. Even the smallest is broad: it can only hint at a thing.
 */
const BRUSHES = [
  { tries: 130, long: 0.13, wide: 0.024, wrong: 0.12 },
  { tries: 650, long: 0.056, wide: 0.0115, wrong: 0.09 },
  { tries: 2400, long: 0.026, wide: 0.0052, wrong: 0.07 },
];
/** Points across the smear, which bends the picture where it was rubbed. */
const GRID = 40;
const MOST_PIXELS = 1100;

const STROKES = `#version 300 es
precision highp float;
uniform sampler2D look, seen, smear;
uniform vec2 size;          // of the picture, with its shorter side 1
uniform vec3 brush;         // long, wide, how wrong before it is worth it
uniform float seed, time, storm, calm;
uniform vec2 ground;        // where it begins, and how much of it is grass
uniform vec4 news[6];       // x, y, radius, how much
uniform int newsCount;
out vec2 at;
out vec3 colour;
out float id;
out float fade;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float grey(vec3 c) { return dot(c, vec3(.3, .59, .11)); }

// What is squeezed out on the palette. There is no black.
const vec3 PIGMENTS[8] = vec3[8](
  vec3(.23, .40, .78), vec3(.44, .36, .72), vec3(.16, .52, .47),
  vec3(.42, .60, .28), vec3(.93, .74, .30), vec3(.90, .50, .28),
  vec3(.86, .50, .56), vec3(.62, .74, .86));

// Colour as they saw it: shadows are blue and violet, light is warm.
vec3 seenAs(vec3 c) {
  float l = grey(c);
  c = mix(vec3(l), c, 1.04);
  c = mix(c, vec3(.27, .28, .47) + c * .45, (1. - smoothstep(.0, .5, l)) * .55);
  return mix(c, vec3(1., .96, .84), smoothstep(.72, 1., l) * .25);
}
// One touch of it. No two are the same, and only from further off do they
// come to the colour that was meant.
vec3 broken(vec3 c, float which, float how, float tone, float much) {
  float l = grey(c);
  // Cool ones for the shadows, warm ones for the light.
  float warm = clamp(l * 1.25 + (how - .5) * .9, 0., .999);
  int i = int(floor(which * 4.)) + (warm > .55 ? 4 : 0);
  vec3 p = PIGMENTS[i];
  p *= l / max(.05, grey(p));
  c = mix(c, p, (.10 + .32 * how * how) * much);
  return c * (1. + tone * .22 * much);
}

void main() {
  float n = float(gl_InstanceID);
  vec2 uv = vec2(hash(vec2(n, seed)), hash(vec2(seed + 7.3, n + 3.1)));
  // A third of them go where something is going on.
  if (newsCount > 0 && hash(vec2(n + 9., seed + 1.)) < .34) {
    vec4 there = news[int(hash(vec2(n, seed + 5.)) * float(newsCount))];
    float a = uv.x * 6.2832;
    uv = there.xy + vec2(cos(a), sin(a)) * sqrt(uv.y) * there.z / size;
  }
  vec2 bent = texture(smear, uv).xy;
  vec2 from = clamp(uv - bent, .002, .998);

  float lod = log2(brush.x * float(textureSize(look, 0).y) * .5);
  vec3 want = seenAs(textureLod(look, from, max(0., lod - 1.)).rgb);
  vec3 have = textureLod(seen, uv, max(0., lod - 1.)).rgb;
  float wrong = distance(want, have);
  float chance = hash(vec2(n + 1.7, seed + 2.9));
  bool lay = wrong > brush.z || chance < .012 * calm;

  // Round the forms of things. In the open the sky drifts, water lies flat
  // and grass stands up.
  vec2 px = vec2(5.) / vec2(textureSize(look, 0));
  float gx = grey(textureLod(look, from + vec2(px.x, 0), 2.5).rgb)
           - grey(textureLod(look, from - vec2(px.x, 0), 2.5).rgb);
  float gy = grey(textureLod(look, from + vec2(0, px.y), 2.5).rgb)
           - grey(textureLod(look, from - vec2(0, px.y), 2.5).rgb);
  float drift = -.35 + (noise(uv * size * 2.2 + time * .03) - .5) * (2.2 + storm * 3.);
  float loose = hash(vec2(n, 1.)) - .5;
  float below = smoothstep(ground.x - .01, ground.x + .03, uv.y);
  float turn = drift + loose * .7;
  turn = mix(turn, loose * .35, below);
  turn = mix(turn, -1.35 + loose * 1.5 + (noise(uv * 7.) - .5), below * ground.y);
  vec2 open = vec2(cos(turn), sin(turn));
  vec2 along = vec2(-gy, gx);
  if (dot(along, open) < 0.) along = -along;
  vec2 dir = normalize(open * .1 + along + bent * size * 3.);

  float grow = .7 + .6 * hash(vec2(n, seed + 11.));
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  // A turn of the wrist: none of them is quite straight.
  float bow = (hash(vec2(n, seed + 13.)) - .5) * .5 * brush.x * corner.x * corner.x;
  vec2 p = uv * size + dir * corner.x * brush.x * grow * .5
         + vec2(-dir.y, dir.x) * (corner.y * brush.y * grow + bow);
  gl_Position = lay ? vec4(p / size * 2. - 1., 0, 1) : vec4(2, 2, 2, 1);
  gl_Position.y *= -1.;

  colour = broken(want, hash(vec2(n, seed + 21.)), hash(vec2(n, seed + 23.)),
                  hash(vec2(n, seed + 31.)) - .5,
                  mix(.62, 1., below) * (1. - .45 * smoothstep(.06, .3, length(along))));
  at = corner;
  id = hash(vec2(n, seed + 41.)) * 90.;
  fade = smoothstep(brush.z * .5, brush.z * 2., wrong) * .25 + .72;
}`;

const STROKE = `#version 300 es
precision highp float;
in vec2 at;
in vec3 colour;
in float id;
in float fade;
layout(location = 0) out vec4 paint;
layout(location = 1) out vec4 body;
float hash(float n) { return fract(sin(n) * 43758.5453); }
float bristle(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f));
}
void main() {
  float hair = bristle(at.y * 3. + id) * .65 + bristle(at.y * 8. + id * 3.) * .35;
  // Rounded where the brush comes down, ragged where it runs dry.
  float round = sqrt(max(0., 1. - pow(abs(at.x), 5.)));
  float edge = 1. - smoothstep(.62, 1., abs(at.y) / max(round, .01) + (hair - .5) * .4);
  float ends = smoothstep(-1., -.8, at.x - hair * .22)
             * (1. - smoothstep(.1 + hair * .8, .35 + hair * .75, at.x));
  float a = edge * ends * fade;
  if (a < .02) discard;
  paint = vec4(colour * (.95 + hair * .1), a);
  body = vec4(vec3(hair * .75 + .25 * (1. - at.y * at.y)), a);
}`;

const WHOLE = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(uv * 2. - 1., 0, 1);
}`;

/** What is on the canvas, with the light catching the ridges of the paint. */
const VIEW = `#version 300 es
precision highp float;
uniform sampler2D paint, body;
in vec2 uv;
out vec4 o;
void main() {
  vec2 px = 1. / vec2(textureSize(paint, 0));
  vec3 c = texture(paint, uv).rgb;
  float l = texture(body, uv - vec2(px.x, 0)).r, r = texture(body, uv + vec2(px.x, 0)).r;
  float d = texture(body, uv - vec2(0, px.y)).r, u = texture(body, uv + vec2(0, px.y)).r;
  float slope = (r - l) * .7 - (u - d);
  c *= 1. + slope * .3;
  c += max(0., slope - .12) * .22;
  o = vec4(c, 1);
}`;

export class Painter {
  private gl: WebGL2RenderingContext;
  private strokes: WebGLProgram;
  private view: WebGLProgram;
  private look: WebGLTexture;
  private seen: WebGLTexture;
  private smearing: WebGLTexture;
  private paint: WebGLTexture;
  private body: WebGLTexture;
  private canvasBuffer: WebGLFramebuffer;
  private seenBuffer: WebGLFramebuffer;
  private bend = new Float32Array(GRID * GRID * 2);
  private bent = false;
  private seenSize = [1, 1];
  private frame = 0;
  private places = new Map<string, WebGLUniformLocation | null>();

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("No WebGL2");
    this.gl = gl;
    this.strokes = this.program(STROKES, STROKE);
    this.view = this.program(WHOLE, VIEW);
    this.look = this.texture(gl.LINEAR_MIPMAP_LINEAR);
    this.seen = this.texture(gl.LINEAR_MIPMAP_LINEAR);
    this.smearing = this.texture(gl.LINEAR);
    this.paint = this.texture(gl.LINEAR);
    this.body = this.texture(gl.LINEAR);
    this.canvasBuffer = gl.createFramebuffer()!;
    this.seenBuffer = gl.createFramebuffer()!;
    gl.bindVertexArray(gl.createVertexArray());
  }

  resize(width: number, height: number, ratio: number) {
    const { gl } = this;
    const k = Math.min(ratio, MOST_PIXELS / Math.max(width, height));
    const w = Math.max(2, Math.round(width * k));
    const h = Math.max(2, Math.round(height * k));
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.seenSize = [w >> 1, h >> 1];
    const blank = (tex: WebGLTexture, tw: number, th: number) => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        tw,
        th,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
    };
    blank(this.paint, w, h);
    blank(this.body, w, h);
    blank(this.seen, this.seenSize[0], this.seenSize[1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.canvasBuffer);
    const [a, b] = [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1];
    gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, this.paint, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, b, gl.TEXTURE_2D, this.body, 0);
    gl.drawBuffers([a, b]);
    // Bare linen.
    gl.clearBufferfv(gl.COLOR, 0, [0.9, 0.87, 0.81, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.seenBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, this.seen, 0);
  }

  /** Drags the picture along under a finger. All in parts of its size. */
  rub(x: number, y: number, dx: number, dy: number, aspect: number) {
    const r = 0.1;
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const ex = ((i + 0.5) / GRID - x) * Math.max(1, aspect);
        const ey = ((j + 0.5) / GRID - y) / Math.min(1, aspect);
        const near = Math.exp(-(ex * ex + ey * ey) / (r * r));
        if (near < 0.01) continue;
        const at = (j * GRID + i) * 2;
        const bend = (v: number, by: number) =>
          Math.max(-0.3, Math.min(0.3, v + by * near));
        this.bend[at] = bend(this.bend[at], dx);
        this.bend[at + 1] = bend(this.bend[at + 1], dy);
      }
    this.bent = true;
  }

  /** `effort` is how much of a frame's strokes to try: 1 is all of them. */
  draw(
    from: HTMLCanvasElement,
    news: { x: number; y: number; r: number }[],
    dt: number,
    { time = 0, storm = 0, effort = 1, ground = [0.58, 0] },
  ) {
    const { gl, canvas } = this;
    this.frame++;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.look);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.generateMipmap(gl.TEXTURE_2D);

    if (this.bent || this.frame === 1) {
      // Rubbed paint creeps back to where it was over ten seconds or so.
      const back = Math.exp(-dt * 0.22);
      let most = 0;
      for (let i = 0; i < this.bend.length; i++) {
        this.bend[i] *= back;
        most = Math.max(most, Math.abs(this.bend[i]));
      }
      if (most < 0.002) this.bend.fill(0);
      this.bent = most >= 0.002;
      gl.bindTexture(gl.TEXTURE_2D, this.smearing);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RG16F,
        GRID,
        GRID,
        0,
        gl.RG,
        gl.FLOAT,
        this.bend,
      );
    }

    gl.useProgram(this.strokes);
    const short = Math.min(canvas.width, canvas.height);
    const at = (name: string) => this.at(this.strokes, name);
    gl.uniform2f(at("size"), canvas.width / short, canvas.height / short);
    gl.uniform1f(at("time"), time);
    gl.uniform1f(at("storm"), storm);
    gl.uniform1f(at("calm"), Math.min(1, effort));
    gl.uniform2f(at("ground"), ground[0], ground[1]);
    gl.uniform1i(at("newsCount"), Math.min(6, news.length));
    news
      .slice(0, 6)
      .forEach((n, i) => gl.uniform4f(at(`news[${i}]`), n.x, n.y, n.r, 1));
    gl.uniform1i(at("look"), 0);
    gl.uniform1i(at("seen"), 1);
    gl.uniform1i(at("smear"), 2);

    BRUSHES.forEach(({ tries, long, wide, wrong }, i) => {
      // A look at the canvas as it is, before the next size of brush.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.canvasBuffer);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.seenBuffer);
      const [sw, sh] = this.seenSize;
      gl.blitFramebuffer(
        ...([0, 0, canvas.width, canvas.height, 0, 0, sw, sh] as const),
        gl.COLOR_BUFFER_BIT,
        gl.LINEAR,
      );
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.seen);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.smearing);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.look);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.canvasBuffer);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(
        gl.SRC_ALPHA,
        gl.ONE_MINUS_SRC_ALPHA,
        gl.ZERO,
        gl.ONE,
      );
      gl.uniform3f(at("brush"), long, wide, wrong);
      gl.uniform1f(at("seed"), ((this.frame * 3 + i) * 0.7548) % 97);
      gl.drawArraysInstanced(
        gl.TRIANGLE_STRIP,
        0,
        4,
        Math.round(tries * effort),
      );
    });

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(this.view);
    gl.bindTexture(gl.TEXTURE_2D, this.paint);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.body);
    gl.uniform1i(this.at(this.view, "paint"), 0);
    gl.uniform1i(this.at(this.view, "body"), 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private at(program: WebGLProgram, name: string) {
    const key = (program === this.view ? "view " : "") + name;
    if (!this.places.has(key))
      this.places.set(key, this.gl.getUniformLocation(program, name));
    return this.places.get(key)!;
  }

  private texture(min: number) {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  private program(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "Shader");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? "Program");
    return program;
  }
}
