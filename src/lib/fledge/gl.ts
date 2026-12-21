/**
 * The few things WebGL2 needs said for it: programs, meshes and somewhere to
 * draw into. Nothing in here knows about the game.
 */

export type GL = WebGL2RenderingContext;
type Value = number | boolean | readonly number[] | Float32Array;

export function context(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  // Light brighter than white needs somewhere to be kept.
  const float = gl.getExtension("EXT_color_buffer_float");
  if (!float && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  gl.getExtension("OES_texture_float_linear");
  gl.getExtension("KHR_parallel_shader_compile");
  return gl;
}

/* --- programs ------------------------------------------------------------- */

export class Program {
  readonly handle: WebGLProgram;
  private slots: Map<
    string,
    { at: WebGLUniformLocation; type: number }
  > | null = null;
  private units = new Map<string, number>();

  constructor(
    private gl: GL,
    readonly name: string,
    private vertex: string,
    private fragment: string,
  ) {
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    this.handle = program;
  }

  /** Whether the driver has finished with it (it works on many at once). */
  ready() {
    const parallel = this.gl.getExtension("KHR_parallel_shader_compile");
    if (!parallel || this.slots) return true;
    return Boolean(
      this.gl.getProgramParameter(this.handle, parallel.COMPLETION_STATUS_KHR),
    );
  }

  private finish() {
    const { gl, handle } = this;
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      if (gl.isContextLost()) throw new Error("The WebGL context was lost");
      const said = (gl.getAttachedShaders(handle) ?? [])
        .map((s) => gl.getShaderInfoLog(s))
        .join("\n");
      const line = Number(said.match(/0:(\d+)/)?.[1] ?? 0);
      const near = [this.vertex, this.fragment]
        .map((s) =>
          s
            .split("\n")
            .slice(Math.max(0, line - 3), line + 2)
            .join("\n"),
        )
        .join("\n---\n");
      throw new Error(
        `${this.name}: ${said || gl.getProgramInfoLog(handle)}\n${near}`,
      );
    }
    this.slots = new Map();
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i)!;
      const at = gl.getUniformLocation(handle, info.name);
      if (at)
        this.slots.set(info.name.replace(/\[0\]$/, ""), {
          at,
          type: info.type,
        });
    }
    const block = gl.getUniformBlockIndex(handle, "Frame");
    if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(handle, block, 0);
  }

  use(values?: Record<string, Value | WebGLTexture | null>) {
    if (!this.slots) this.finish();
    this.gl.useProgram(this.handle);
    if (values) for (const name in values) this.set(name, values[name]);
    return this;
  }

  set(name: string, value: Value | WebGLTexture | null) {
    const { gl } = this;
    const slot = this.slots!.get(name);
    if (!slot || value === null) return;
    const v = value as number & readonly number[];
    switch (slot.type) {
      case gl.FLOAT:
        if (typeof value === "number") gl.uniform1f(slot.at, v);
        else gl.uniform1fv(slot.at, v);
        return;
      case gl.INT:
      case gl.BOOL:
        gl.uniform1i(slot.at, Number(value));
        return;
      case gl.FLOAT_VEC2:
        gl.uniform2fv(slot.at, v);
        return;
      case gl.FLOAT_VEC3:
        gl.uniform3fv(slot.at, v);
        return;
      case gl.FLOAT_VEC4:
        gl.uniform4fv(slot.at, v);
        return;
      case gl.FLOAT_MAT4:
        gl.uniformMatrix4fv(slot.at, false, v);
        return;
      default: {
        // What is left is a texture of some kind.
        let unit = this.units.get(name);
        if (unit === undefined) {
          unit = this.units.size;
          this.units.set(name, unit);
          gl.uniform1i(slot.at, unit);
        }
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(
          slot.type === gl.SAMPLER_3D
            ? gl.TEXTURE_3D
            : slot.type === gl.SAMPLER_2D_ARRAY
              ? gl.TEXTURE_2D_ARRAY
              : gl.TEXTURE_2D,
          value as WebGLTexture,
        );
      }
    }
  }

  delete() {
    this.gl.deleteProgram(this.handle);
  }
}

/* --- meshes --------------------------------------------------------------- */

interface Stream {
  data: Float32Array<ArrayBuffer>;
  /** How many numbers each attribute takes, in order of location. */
  layout: number[];
}

/**
 * Points and triangles, and (if there are copies of it) what is different
 * about each copy. Attributes are numbered in order: the mesh's own first.
 */
export class Mesh {
  private vao: WebGLVertexArrayObject;
  private buffer: WebGLBuffer | null = null;
  private vertices: WebGLBuffer;
  private count: number;
  private indexed: boolean;
  private first: number;
  copies = 0;

  constructor(
    private gl: GL,
    base: Stream,
    index: Uint32Array<ArrayBuffer> | null,
    private each?: Stream,
    private mode: number = gl.TRIANGLES,
  ) {
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.vertices = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, base.data, gl.STATIC_DRAW);
    this.point(base.layout, 0, 0, 0);
    this.first = base.layout.length;
    const stride = base.layout.reduce((a, b) => a + b, 0);
    this.count = base.data.length / stride;
    this.indexed = Boolean(index);
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      this.count = index.length;
    }
    if (each) {
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, each.data, gl.DYNAMIC_DRAW);
      this.point(each.layout, this.first, 1, 0);
      this.copies = each.data.length / this.stride();
    }
    gl.bindVertexArray(null);
  }

  /** (Not one with an index: those are all kept.) */
  delete() {
    this.gl.deleteVertexArray(this.vao);
    this.gl.deleteBuffer(this.vertices);
    this.gl.deleteBuffer(this.buffer);
  }

  private stride() {
    return this.each!.layout.reduce((a, b) => a + b, 0);
  }

  private point(
    layout: number[],
    first: number,
    divisor: number,
    from: number,
  ) {
    const { gl } = this;
    const stride = layout.reduce((a, b) => a + b, 0) * 4;
    let offset = from * stride;
    layout.forEach((size, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(first + i, divisor);
      offset += size * 4;
    });
  }

  /** New numbers for the copies. */
  update(data: Float32Array<ArrayBuffer>, copies: number) {
    const { gl } = this;
    this.copies = copies;
    if (!copies) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, copies * this.stride());
  }

  /** Draws it, or only some of its copies. */
  draw(from = 0, copies = this.copies - from) {
    const { gl } = this;
    if (this.each && copies <= 0) return;
    gl.bindVertexArray(this.vao);
    if (this.each) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      this.point(this.each.layout, this.first, 1, from);
      if (this.indexed)
        gl.drawElementsInstanced(
          this.mode,
          this.count,
          gl.UNSIGNED_INT,
          0,
          copies,
        );
      else gl.drawArraysInstanced(this.mode, 0, this.count, copies);
    } else if (this.indexed)
      gl.drawElements(this.mode, this.count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(this.mode, 0, this.count);
    gl.bindVertexArray(null);
  }
}

/** A triangle bigger than the window: for shaders that are all picture. */
export function screen(gl: GL) {
  return new Mesh(
    gl,
    { data: new Float32Array([-1, -1, 3, -1, -1, 3]), layout: [2] },
    null,
  );
}

/* --- places to draw into -------------------------------------------------- */

export interface TextureKind {
  internal: number;
  format: number;
  type: number;
}

export const kinds = (gl: GL) => ({
  half: {
    internal: gl.RGBA16F,
    format: gl.RGBA,
    type: gl.HALF_FLOAT,
  } as TextureKind,
  full: {
    internal: gl.RGBA32F,
    format: gl.RGBA,
    type: gl.FLOAT,
  } as TextureKind,
  byte: {
    internal: gl.RGBA8,
    format: gl.RGBA,
    type: gl.UNSIGNED_BYTE,
  } as TextureKind,
});

export interface Sampling {
  linear?: boolean;
  repeat?: boolean;
  mips?: boolean;
}

export function texture(
  gl: GL,
  width: number,
  height: number,
  kind: TextureKind,
  { linear = true, repeat = false, mips = false }: Sampling = {},
  data: ArrayBufferView | null = null,
) {
  const handle = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, handle);
  const levels = mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, kind.internal, width, height);
  if (data)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      width,
      height,
      kind.format,
      kind.type,
      data,
    );
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MAG_FILTER,
    linear ? gl.LINEAR : gl.NEAREST,
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mips ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST,
  );
  return handle;
}

export class Target {
  readonly frame: WebGLFramebuffer;
  readonly textures: WebGLTexture[];

  constructor(
    private gl: GL,
    readonly width: number,
    readonly height: number,
    kind: TextureKind,
    count = 1,
    private sampling: Sampling = {},
  ) {
    this.frame = gl.createFramebuffer()!;
    this.textures = Array.from({ length: count }, () =>
      texture(gl, width, height, kind, sampling),
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    this.textures.forEach((t, i) =>
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0 + i,
        gl.TEXTURE_2D,
        t,
        0,
      ),
    );
    gl.drawBuffers(this.textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }

  get texture() {
    return this.textures[0];
  }

  bind() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.frame);
    this.gl.viewport(0, 0, this.width, this.height);
    return this;
  }

  /** Smaller and smaller copies of what is in it, for reading blurred. */
  shrink() {
    if (!this.sampling.mips) return;
    for (const t of this.textures) {
      this.gl.bindTexture(this.gl.TEXTURE_2D, t);
      this.gl.generateMipmap(this.gl.TEXTURE_2D);
    }
  }

  delete() {
    for (const t of this.textures) this.gl.deleteTexture(t);
    this.gl.deleteFramebuffer(this.frame);
  }
}

/** Only depth, compared as it is read: for shadows. */
export class DepthTarget {
  readonly frame: WebGLFramebuffer;
  readonly texture: WebGLTexture;

  constructor(
    private gl: GL,
    readonly size: number,
  ) {
    this.texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ])
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    this.frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.texture,
      0,
    );
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
  }

  bind() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.frame);
    this.gl.viewport(0, 0, this.size, this.size);
  }
}

/**
 * Where the world is drawn: a colour and what is there (which way it faces,
 * how far off), smoothed at the edges, then flattened into two textures.
 */
export class Stage {
  private frame: WebGLFramebuffer;
  private buffers: WebGLRenderbuffer[] = [];
  private halves: WebGLFramebuffer[] = [];
  readonly out: Target;

  constructor(
    private gl: GL,
    readonly width: number,
    readonly height: number,
    samples: number,
  ) {
    const kind = kinds(gl).half;
    const most = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      gl.RGBA16F,
      gl.SAMPLES,
    ) as Int32Array | null;
    const n = Math.min(samples, most?.[0] ?? 0);
    this.out = new Target(gl, width, height, kind, 2);
    this.frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    const attach = (at: number, format: number) => {
      const buffer = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(
        gl.RENDERBUFFER,
        n,
        format,
        width,
        height,
      );
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buffer);
      this.buffers.push(buffer);
    };
    attach(gl.COLOR_ATTACHMENT0, gl.RGBA16F);
    attach(gl.COLOR_ATTACHMENT1, gl.RGBA16F);
    attach(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    // One attachment at a time is all that can be copied across.
    for (const t of this.out.textures) {
      const half = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, half);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        t,
        0,
      );
      this.halves.push(half);
    }
  }

  bind() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.frame);
    this.gl.viewport(0, 0, this.width, this.height);
  }

  /** Only the colour is drawn from here on: for things that let light by. */
  colourOnly() {
    const { gl } = this;
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
  }

  resolve() {
    const { gl, width, height } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.frame);
    this.halves.forEach((half, i) => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, half);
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
    });
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
  }

  delete() {
    const { gl } = this;
    this.out.delete();
    gl.deleteFramebuffer(this.frame);
    for (const half of this.halves) gl.deleteFramebuffer(half);
    for (const buffer of this.buffers) gl.deleteRenderbuffer(buffer);
  }
}
