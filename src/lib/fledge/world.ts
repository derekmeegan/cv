import { BIRD_FLOATS, BIRD_FRAGMENT, BIRD_VERTEX, birdMesh } from "./bird";
import {
  BEAM_FLOATS,
  BEAM_FRAGMENT,
  BEAM_VERTEX,
  buildBridge,
  LAMP_VERTEX,
  ROD_FLOATS,
  ROD_FRAGMENT,
  ROD_VERTEX,
  rodMesh,
} from "./bridge";
import {
  boatMeshes,
  boats,
  BOX_FLOATS,
  BOX_FRAGMENT,
  BOX_VERTEX,
  boxData,
  boxMesh,
  build,
  type Building,
  KIND,
  leafMesh,
  streets,
} from "./city";
import { BRIDGE, course } from "./course";
import type { Flight, Obstacles } from "./flight";
import {
  DepthTarget,
  type GL,
  kinds,
  Mesh,
  Program,
  screen,
  Stage,
  Target,
  texture,
} from "./gl";
import { FRAME_FLOATS, HEAD } from "./glsl";
import { HEIGHTS, LAND, LAND_FRAGMENT, LAND_VERTEX, landMesh } from "./land";
import {
  ROOF_CUT,
  ROOF_FRAGMENT,
  ROOF_VERTEX,
  WALL_FRAGMENT,
  WALL_VERTEX,
} from "./letters";
import {
  add,
  cross,
  dot,
  invert,
  multiply,
  orthographic,
  perspective,
  scale,
  unit,
  type V3,
  view,
  smooth,
} from "./math";
import { type Letters, type Page, ROOF_FLOATS, WALL_FLOATS } from "./page";
import {
  BACKDROP_VERTEX,
  BRIGHT,
  COMPOSE,
  DEVELOP,
  FOG,
  LAMP_FRAGMENT,
  NOTHING,
  SCREEN_VERTEX,
  SMOOTH,
  SPARK_FLOATS,
  SPARK_FRAGMENT,
  SPARK_VERTEX,
  SPREAD,
} from "./post";
import {
  ADD,
  COPY,
  GRID,
  SEA_FRAGMENT,
  SEA_VERTEX,
  seaMesh,
  SLOPES,
  spectrum,
  STIR,
} from "./sea";
import {
  AIR_FRAGMENT,
  CLOUDS,
  exposure,
  LUMPS,
  SKY_FRAGMENT,
  sunlight,
  WHOLE_SKY,
} from "./sky";

/**
 * Draws it all. Each frame, in order: the sky and the sea are brought up to
 * date, then what is in shadow, then what the water reflects, then the world,
 * then the fog in it and the lines round it, then everything made of light,
 * and last of all the picture is developed.
 */

/** How much trouble to go to: less on a phone. */
export interface Care {
  samples: number;
  shadow: number;
  taps: number;
  fog: number;
  steps: number;
  clouds: [number, number];
  mirror: number;
  /** The most pixels to draw, whatever the size of the window. */
  pixels: number;
}
export const FINE: Care = {
  samples: 4,
  shadow: 2048,
  taps: 9,
  fog: 2,
  steps: 26,
  clouds: [2048, 768],
  mirror: 2,
  pixels: 2.3e6,
};
export const LIGHTER: Care = {
  samples: 2,
  shadow: 1024,
  taps: 5,
  fog: 3,
  steps: 16,
  clouds: [1024, 384],
  mirror: 3,
  pixels: 1.1e6,
};

const FAR = 16000;
const SEA_LEVEL = -3;
/** The clouds are painted in this many strips, one a frame. */
const STRIPS = 8;

/** The world from one point of view: what a pass needs to be told. */
interface Sight {
  buffer: WebGLBuffer;
  data: Float32Array<ArrayBuffer>;
}

export class World {
  private programs = new Map<string, Program>();
  private quad: Mesh;
  private land: Mesh;
  private sea: Mesh;
  private boxes: Mesh;
  private island: Mesh;
  private hulls: Mesh;
  private sails: Mesh;
  private street: Mesh;
  private leaves: Mesh;
  private beams: Mesh;
  private rods: Mesh;
  private lamps: Mesh;
  private bird: Mesh;
  private birds: Mesh;
  private sparks: Mesh;
  private walls: Mesh | null = null;
  private roofs: Mesh | null = null;
  private letters: Letters | null = null;
  private type: WebGLTexture | null = null;
  private rest: WebGLTexture | null = null;
  private pageBox: number[] = [0, 0, 1, 1];

  private sights: Record<"main" | "mirror" | "near" | "wide", Sight>;
  private heights: Target;
  private lumps: WebGLTexture;
  private air: Target;
  private clouds: Target;
  private whole: Target;
  private shade0: DepthTarget;
  private shade1: DepthTarget;
  private start: WebGLTexture[];
  private waves: [Target, Target];
  private slopes: Target;
  private stage!: Stage;
  private mirror!: Target;
  private mirrorDepth!: WebGLRenderbuffer;
  private fog!: Target;
  private composed!: Target;
  private glow: Target[] = [];
  private developed!: Target;
  private width = 0;
  private height = 0;

  private strip = 0;
  private painted = false;
  private paintedAt = -9;
  private airFor = -9;
  private frame = 0;
  readonly things: Obstacles;
  readonly buildings: Building[];
  private houses: Float32Array<ArrayBuffer>;

  constructor(
    private gl: GL,
    private care: Care,
  ) {
    const { half, byte, full } = kinds(gl);
    const wide = gl.getExtension("EXT_color_buffer_float") ? full : half;

    // Everything is asked for at once, so that the driver can get on with
    // all of it together while the page is still being read.
    const make = (name: string, vertex: string, fragment: string) =>
      this.programs.set(name, new Program(gl, name, vertex, fragment));
    make("heights", SCREEN_VERTEX, HEIGHTS);
    make("lumps", SCREEN_VERTEX, LUMPS);
    make("land", LAND_VERTEX, LAND_FRAGMENT);
    make("wall", WALL_VERTEX, WALL_FRAGMENT);
    make("roof", ROOF_VERTEX, ROOF_FRAGMENT);
    make("box", BOX_VERTEX, BOX_FRAGMENT);
    make("beam", BEAM_VERTEX, BEAM_FRAGMENT);
    make("rod", ROD_VERTEX, ROD_FRAGMENT);
    make("bird", BIRD_VERTEX, BIRD_FRAGMENT);
    make("wall:shade", WALL_VERTEX, NOTHING);
    make(
      "roof:shade",
      ROOF_VERTEX,
      `${HEAD}${ROOF_CUT}void main() { if (texture(uType, vUv).a < .5) discard; }`,
    );
    make("box:shade", BOX_VERTEX, NOTHING);
    make("beam:shade", BEAM_VERTEX, NOTHING);
    make("rod:shade", ROD_VERTEX, NOTHING);
    make("bird:shade", BIRD_VERTEX, NOTHING);
    make("sea", SEA_VERTEX, SEA_FRAGMENT);
    make("stir", SCREEN_VERTEX, STIR);
    make("add", SCREEN_VERTEX, ADD);
    make("slopes", SCREEN_VERTEX, SLOPES);
    make("copy", SCREEN_VERTEX, COPY);
    make("air", SCREEN_VERTEX, AIR_FRAGMENT);
    make("clouds", SCREEN_VERTEX, CLOUDS);
    make("whole", SCREEN_VERTEX, WHOLE_SKY);
    make("sky", BACKDROP_VERTEX, SKY_FRAGMENT);
    make("fog", SCREEN_VERTEX, FOG);
    make("compose", SCREEN_VERTEX, COMPOSE);
    make("spark", SPARK_VERTEX, SPARK_FRAGMENT);
    make("lamp", LAMP_VERTEX, LAMP_FRAGMENT);
    make("bright", SCREEN_VERTEX, BRIGHT);
    make("spread", SCREEN_VERTEX, SPREAD);
    make("develop", SCREEN_VERTEX, DEVELOP);
    make("smooth", SCREEN_VERTEX, SMOOTH);

    this.quad = screen(gl);
    const sight = (): Sight => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.UNIFORM_BUFFER, buffer);
      gl.bufferData(gl.UNIFORM_BUFFER, FRAME_FLOATS * 4, gl.DYNAMIC_DRAW);
      return { buffer, data: new Float32Array(FRAME_FLOATS) };
    };
    this.sights = {
      main: sight(),
      mirror: sight(),
      near: sight(),
      wide: sight(),
    };

    // The land, and how high it is, which the houses need to know.
    this.heights = new Target(gl, 1024, 1136, wide, 1);
    this.heights.bind();
    gl.disable(gl.DEPTH_TEST);
    this.upload(this.sights.main);
    this.from(this.sights.main);
    this.use("heights");
    this.quad.draw();
    const [hw, hh] = [this.heights.width, this.heights.height];
    const high = new Float32Array(hw * hh * 4);
    gl.readPixels(0, 0, hw, hh, gl.RGBA, gl.FLOAT, high);
    const ground = (x: number, z: number) => {
      const u = ((x - LAND[0]) / LAND[2]) * hw - 0.5;
      const v = ((z - LAND[1]) / LAND[3]) * hh - 0.5;
      const i = Math.max(0, Math.min(hw - 2, Math.floor(u)));
      const j = Math.max(0, Math.min(hh - 2, Math.floor(v)));
      const f = Math.max(0, Math.min(1, u - i));
      const g = Math.max(0, Math.min(1, v - j));
      const at = (a: number, b: number) => high[(b * hw + a) * 4];
      return (
        (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) +
        (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
      );
    };
    const grid = landMesh(340, 440);
    this.land = new Mesh(gl, { data: grid.data, layout: [2] }, grid.index);
    const rings = seaMesh(240, 190);
    this.sea = new Mesh(gl, { data: rings.data, layout: [2] }, rings.index);

    // (Where on the page the bird starts makes no odds to the city.)
    const way = course(0, -290);
    this.buildings = build(way, ground);
    const afloat = boats(way);
    this.things = {
      letters: null,
      buildings: [
        ...this.buildings.filter((b) => Math.abs(b.x) < 260 && b.z < -2100),
        ...afloat.boxes.filter((b) => b.x > 300 && b.w > 4),
      ],
      boats: afloat.spots,
      ground,
    };
    const box = boxMesh();
    this.houses = boxData(this.buildings, ground);
    const boxLayout = [4, 4, 4];
    this.boxes = new Mesh(gl, box.base, box.index, {
      data: this.houses,
      layout: boxLayout,
    });
    const some = (
      from: { base: typeof box.base; index: typeof box.index },
      list: Building[],
    ) =>
      new Mesh(gl, from.base, from.index, {
        data: boxData(list, ground),
        layout: boxLayout,
      });
    this.island = some(box, afloat.boxes);
    const [hull, sails] = boatMeshes();
    this.hulls = some(hull, afloat.afloat);
    this.sails = some(
      sails,
      afloat.afloat.map((b) => ({ ...b, kind: KIND.sail })),
    );
    const town = streets(way);
    this.street = some(box, town.boxes);
    this.leaves = some(leafMesh(), town.leaves);
    const bridge = buildBridge();
    this.beams = new Mesh(gl, box.base, box.index, {
      data: bridge.beams,
      layout: [4, 4, 4],
    });
    const rod = rodMesh();
    this.rods = new Mesh(gl, rod.base, rod.index, {
      data: bridge.rods,
      layout: [4, 4],
    });
    const corners = {
      data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      layout: [2],
    };
    this.lamps = new Mesh(
      gl,
      corners,
      null,
      { data: bridge.lamps, layout: [4, 4] },
      gl.TRIANGLE_STRIP,
    );
    this.sparks = new Mesh(
      gl,
      corners,
      null,
      { data: new Float32Array(SPARK_FLOATS * 640), layout: [4, 4, 4] },
      gl.TRIANGLE_STRIP,
    );
    const pose = [4, 4, 4, 4];
    const fine = birdMesh(true);
    this.bird = new Mesh(gl, fine.base, fine.index, {
      data: new Float32Array(BIRD_FLOATS),
      layout: pose,
    });
    const plain = birdMesh(false);
    this.birds = new Mesh(gl, plain.base, plain.index, {
      data: new Float32Array(BIRD_FLOATS * 64),
      layout: pose,
    });

    // Something to make clouds and fog out of.
    this.lumps = this.carve(64);
    this.air = new Target(gl, 384, 256, half);
    this.clouds = new Target(gl, care.clouds[0], care.clouds[1], half);
    this.whole = new Target(gl, 512, 256, half, 1, { mips: true });
    this.shade0 = new DepthTarget(gl, care.shadow);
    this.shade1 = new DepthTarget(gl, care.shadow);

    this.start = [0, 1, 2].map((i) =>
      texture(gl, GRID, GRID, full, { linear: false }, spectrum(i)),
    );
    const water = () =>
      new Target(gl, GRID, GRID, wide === full ? full : half, 3, {
        repeat: true,
        linear: wide === half,
      });
    this.waves = [water(), water()];
    this.moved = new Target(gl, GRID, GRID, half, 3, {
      repeat: true,
      mips: true,
    });
    this.slopes = new Target(gl, GRID, GRID, half, 3, {
      repeat: true,
      mips: true,
    });
    if (gl.getExtension("EXT_texture_filter_anisotropic"))
      for (const t of this.slopes.textures) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameterf(gl.TEXTURE_2D, 0x84fe, 8);
      }
  }

  private moved: Target;

  /** Whether everything it asked the driver for is done. */
  ready() {
    for (const p of this.programs.values()) if (!p.ready()) return false;
    return true;
  }

  private use(name: string, values?: Parameters<Program["use"]>[0]) {
    return this.programs.get(name)!.use(values);
  }

  private carve(size: number) {
    const { gl } = this;
    const lumps = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, lumps);
    gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, size, size, size);
    for (const wrap of [
      gl.TEXTURE_WRAP_S,
      gl.TEXTURE_WRAP_T,
      gl.TEXTURE_WRAP_R,
    ])
      gl.texParameteri(gl.TEXTURE_3D, wrap, gl.REPEAT);
    gl.texParameteri(
      gl.TEXTURE_3D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, size, size);
    const program = this.use("lumps");
    for (let i = 0; i < size; i++) {
      gl.framebufferTextureLayer(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        lumps,
        0,
        i,
      );
      program.set("uSlice", (i + 0.5) / size);
      this.quad.draw();
    }
    gl.deleteFramebuffer(frame);
    gl.bindTexture(gl.TEXTURE_3D, lumps);
    gl.generateMipmap(gl.TEXTURE_3D);
    return lumps;
  }

  /** Lays the page on the ground, and its words with it. */
  lay(page: Page, letters: Letters) {
    const { gl } = this;
    const upload = (canvas: HTMLCanvasElement) => {
      const t = texture(
        gl,
        canvas.width,
        canvas.height,
        kinds(gl).byte,
        { mips: true },
        null,
      );
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        canvas,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp)
        gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    };
    // (The last page, if this is another go.)
    gl.deleteTexture(this.type);
    gl.deleteTexture(this.rest);
    this.walls?.delete();
    this.roofs?.delete();
    this.type = upload(page.type);
    this.rest = upload(page.rest);
    const [x, z] = page.place(page.left, 0);
    this.pageBox = [
      x,
      z,
      1 / (page.width * page.scale),
      1 / (page.height * page.scale),
    ];
    this.letters = letters;
    this.things.letters = letters;
    this.walls = new Mesh(
      gl,
      { data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), layout: [2] },
      null,
      { data: letters.walls, layout: [4, 4, 4] },
      gl.TRIANGLE_STRIP,
    );
    this.roofs = new Mesh(
      gl,
      { data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), layout: [2] },
      null,
      { data: letters.roofs, layout: [4, 2] },
      gl.TRIANGLE_STRIP,
    );
    void WALL_FLOATS;
    void ROOF_FLOATS;
    void ROD_FLOATS;
    void BEAM_FLOATS;
  }

  /** The size of the picture, in its own pixels. */
  resize(width: number, height: number, detail = 1) {
    const { gl, care } = this;
    const k = Math.min(1, Math.sqrt(care.pixels / (width * height))) * detail;
    const w = Math.max(2, Math.round(width * k));
    const h = Math.max(2, Math.round(height * k));
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    const { half, byte } = kinds(gl);
    this.stage?.delete();
    this.stage = new Stage(gl, w, h, care.samples);
    this.mirror?.delete();
    gl.deleteRenderbuffer(this.mirrorDepth ?? null);
    this.mirror = new Target(
      gl,
      Math.ceil(w / care.mirror),
      Math.ceil(h / care.mirror),
      half,
    );
    this.mirrorDepth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.mirrorDepth);
    gl.renderbufferStorage(
      gl.RENDERBUFFER,
      gl.DEPTH_COMPONENT24,
      this.mirror.width,
      this.mirror.height,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mirror.frame);
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      this.mirrorDepth,
    );
    this.fog?.delete();
    this.fog = new Target(
      gl,
      Math.ceil(w / care.fog),
      Math.ceil(h / care.fog),
      half,
    );
    this.composed?.delete();
    this.composed = new Target(gl, w, h, half);
    this.developed?.delete();
    this.developed = new Target(gl, w, h, byte);
    for (const t of this.glow) t.delete();
    this.glow = [];
    let gw = w;
    let gh = h;
    for (let i = 0; i < 6 && gw > 12 && gh > 12; i++) {
      gw = Math.ceil(gw / 2);
      gh = Math.ceil(gh / 2);
      this.glow.push(new Target(gl, gw, gh, half));
    }
  }

  private upload(s: Sight) {
    const { gl } = this;
    gl.bindBuffer(gl.UNIFORM_BUFFER, s.buffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, s.data);
  }
  private from(s: Sight) {
    this.gl.bindBufferBase(this.gl.UNIFORM_BUFFER, 0, s.buffer);
  }

  /** The sun's own view, of a circle of the world: what it cannot see is dark. */
  private lightView(middle: V3, radius: number, size: number, toward: V3) {
    const up: V3 = [0, 1, 0];
    const back = unit(toward);
    const r = unit(cross(up, back));
    const u = cross(back, r);
    // Moved only by whole pixels, so that edges do not crawl.
    const step = (radius * 2) / size;
    const a = Math.round(dot(middle, r) / step) * step;
    const b = Math.round(dot(middle, u) / step) * step;
    const c = dot(middle, back);
    const at = add(add(scale(r, a), u, b), back, c + 1400);
    return multiply(
      orthographic(radius, 1, 3400),
      view(at, scale(back, -1), up),
    );
  }

  /**
   * Draws everything there is once, very small and out of sight, so that the
   * driver has seen it all before and nothing is held up on the way.
   */
  warm(flight: Flight) {
    for (const wave of flight.waves) wave.radius = 1e5;
    this.width = 0;
    this.resize(64, 36);
    this.painted = true;
    this.paintedAt = flight.time;
    this.draw(flight, { width: 1, height: 1 });
    for (const wave of flight.waves) wave.radius = 300;
    this.draw(flight, { width: 1, height: 1 });
    this.painted = false;
    this.airFor = -9;
    this.strip = 0;
    this.gl.finish();
  }

  /** Draws one frame, onto whatever the canvas is. */
  draw(flight: Flight, canvas: { width: number; height: number }, fade = 0) {
    const { gl, care } = this;
    const { watch, waves, sun } = flight;
    const on = (k: number) => waves[k].radius > 0;
    const z = flight.at[2];
    this.frame++;
    const aspect = this.width / this.height;
    const light = sunlight(sun.up);

    /* What every pass is told. */
    const project = perspective(watch.fov, aspect, 1.5, FAR);
    const look = view(watch.eye, watch.ahead, watch.up);
    const through = multiply(project, look);
    const nearMiddle: V3 = add(flight.at, [0, 0, -1], 105);
    const wideMiddle: V3 =
      z < -3600 ? [0, 60, BRIDGE.z + 160] : [flight.at[0] * 0.4, 40, z - 520];
    const shade0 = this.lightView(nearMiddle, 150, care.shadow, sun.toward);
    const shade1 = this.lightView(
      wideMiddle,
      z < -3600 ? 960 : 740,
      care.shadow,
      sun.toward,
    );
    const tell = (
      s: Sight,
      viewProj: Float32Array,
      eye: V3,
      mirror: number,
      w: number,
      h: number,
      taps: number,
    ) => {
      const d = s.data;
      d.set(viewProj, 0);
      d.set(invert(viewProj), 16);
      d.set(shade0, 32);
      d.set(shade1, 48);
      d.set([...eye, flight.time], 64);
      d.set([...sun.toward, sun.low], 68);
      d.set([...light, exposure(sun.up)], 72);
      d.set([w, h, 1 / w, 1 / h], 76);
      d.set([mirror, taps, Math.max(1, this.height / 900), flight.knock], 80);
      d.set([...flight.at, flight.power], 84);
      d.set([...watch.ahead, h / 2 / Math.tan(watch.fov / 2)], 88);
      d.set(this.pageBox, 92);
      d.set([smooth(1, 9, flight.flock.length)], 96);
      waves.forEach((wave, i) => d.set([...wave.at, wave.radius], 100 + i * 4));
      this.upload(s);
    };
    const { main, mirror, near, wide } = this.sights;
    tell(main, through, watch.eye, 0, this.width, this.height, care.taps);

    this.pose(flight);
    this.light(flight);

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    this.from(main);

    /* The sky. */
    if (Math.abs(sun.up - this.airFor) > 0.0006) {
      this.airFor = sun.up;
      this.air.bind();
      this.use("air");
      this.quad.draw();
    }
    if (on(3)) {
      // Come back to after a while, they are all painted again at once.
      if (Math.abs(flight.time - this.paintedAt) > 0.4) this.painted = false;
      this.paintedAt = flight.time;
      this.clouds.bind();
      this.use("clouds", {
        uLumps: this.lumps,
        uAir: this.air.texture,
        uTurn: (this.frame * 0.61803) % 1,
      });
      gl.enable(gl.SCISSOR_TEST);
      const strips = this.painted ? 1 : STRIPS;
      if (this.painted) {
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, 0.35);
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      }
      for (let i = 0; i < strips; i++) {
        const wideStrip = this.clouds.width / STRIPS;
        gl.scissor(this.strip * wideStrip, 0, wideStrip, this.clouds.height);
        this.quad.draw();
        this.strip = (this.strip + 1) % STRIPS;
      }
      this.painted = true;
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      this.whole.bind();
      this.use("whole", {
        uAir: this.air.texture,
        uClouds: this.clouds.texture,
      });
      this.quad.draw();
      this.whole.shrink();
    }

    /* The sea. */
    const wet = on(0);
    if (wet && on(1)) this.stir();

    /* Shadows. */
    if (on(1)) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      tell(near, shade0, watch.eye, 0, care.shadow, care.shadow, 0);
      tell(wide, shade1, watch.eye, 0, care.shadow, care.shadow, 0);
      this.from(near);
      this.shade0.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.solids(":shade", z + 90, z - 330, true);
      this.from(wide);
      this.shade1.bind();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.solids(":shade", wideMiddle[2] + 900, wideMiddle[2] - 1000, false);
    }

    /* What stands in the water. */
    const shines = on(3) && z < -2500;
    if (shines) {
      const flip = new Float32Array([
        1,
        0,
        0,
        0,
        0,
        -1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        2 * SEA_LEVEL,
        0,
        1,
      ]);
      const eye: V3 = [
        watch.eye[0],
        2 * SEA_LEVEL - watch.eye[1],
        watch.eye[2],
      ];
      tell(
        mirror,
        multiply(through, flip),
        eye,
        1,
        this.mirror.width,
        this.mirror.height,
        1,
      );
      this.from(mirror);
      this.mirror.bind();
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.ground();
      this.solids("", z + 40, -9999, true);
    }

    /* The world. */
    this.from(main);
    this.stage.bind();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(1, 1, 1, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.solids("", watch.eye[2] + 30, -9999, true);
    this.ground();
    if (wet) {
      this.use("sea", {
        uMove0: this.moved.textures[0],
        uMove1: this.moved.textures[1],
        uSlope0: this.slopes.textures[0],
        uSlope1: this.slopes.textures[1],
        uSlope2: this.slopes.textures[2],
        uMirror: this.mirror.texture,
        uHeights: this.heights.texture,
        uSky: this.whole.texture,
        uShade0: this.shade0.texture,
        uShade1: this.shade1.texture,
      });
      this.sea.draw();
    }
    this.use("sky", {
      uAir: this.air.texture,
      uClouds: this.clouds.texture,
    });
    this.quad.draw();
    this.stage.resolve();
    gl.disable(gl.DEPTH_TEST);

    /* The fog, and the lines. */
    const [colour, there] = this.stage.out.textures;
    const foggy = on(4);
    if (foggy) {
      this.fog.bind();
      this.use("fog", {
        uThere: there,
        uSky: this.whole.texture,
        uLumps: this.lumps,
        uShade1: this.shade1.texture,
        uSteps: care.steps,
      });
      this.quad.draw();
    }
    this.composed.bind();
    this.use("compose", {
      uWorld: colour,
      uThere: there,
      uFog: this.fog.texture,
      uFogSize: [this.fog.width, this.fog.height],
      uFoggy: foggy,
      uInky: waves[3].radius < 5e4,
    });
    this.quad.draw();

    /* Things made of light. */
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    this.use("spark", { uThere: there });
    this.sparks.draw();
    if (on(5)) {
      this.use("lamp", { uThere: there });
      this.lamps.draw();
    }
    gl.disable(gl.BLEND);

    /* What is bright spills over. */
    const bloom = on(3);
    if (bloom) {
      let from: Target = this.composed;
      const bright = this.use("bright");
      this.glow.forEach((to, i) => {
        to.bind();
        bright.set("uFrom", from.texture);
        bright.set("uStep", [1 / from.width, 1 / from.height]);
        bright.set("uFirst", i === 0);
        this.quad.draw();
        from = to;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const spread = this.use("spread");
      for (let i = this.glow.length - 1; i > 0; i--) {
        const to = this.glow[i - 1];
        to.bind();
        spread.set("uFrom", this.glow[i].texture);
        spread.set("uStep", [1 / this.glow[i].width, 1 / this.glow[i].height]);
        spread.set("uGain", 0.86);
        this.quad.draw();
      }
      gl.disable(gl.BLEND);
    } else {
      this.glow[0].bind();
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }

    /* And the picture is developed. */
    const sunFar = add(watch.eye, sun.toward, 9000);
    const cx =
      through[0] * sunFar[0] +
      through[4] * sunFar[1] +
      through[8] * sunFar[2] +
      through[12];
    const cy =
      through[1] * sunFar[0] +
      through[5] * sunFar[1] +
      through[9] * sunFar[2] +
      through[13];
    const cw =
      through[3] * sunFar[0] +
      through[7] * sunFar[1] +
      through[11] * sunFar[2] +
      through[15];
    const inFront = cw > 0;
    const sx = inFront ? (cx / cw) * 0.5 + 0.5 : -9;
    const sy = inFront ? (cy / cw) * 0.5 + 0.5 : -9;
    const edge = Math.max(
      0,
      Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5)) - 0.5,
    );
    this.developed.bind();
    this.use("develop", {
      uWorld: this.composed.texture,
      uThere: there,
      uGlow: this.glow[0].texture,
      uSunAt: [
        sx,
        sy,
        Math.max(0, 1 - edge * 3) * (on(4) ? 1 : 0),
        0.25 + 0.75 * sun.low,
      ],
      uRush: flight.calm ? 0 : flight.rush * 0.8 + flight.burstNow * 0.6,
      uKnock: flight.knock,
      uFade: fade,
    });
    this.quad.draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    this.use("smooth", {
      uFrom: this.developed.texture,
      uStep: [1 / this.width, 1 / this.height],
    });
    this.quad.draw();
  }

  /** Every wave on the water, added up. */
  private stir() {
    let [to, from] = this.waves;
    to.bind();
    this.use("stir", {
      uStart0: this.start[0],
      uStart1: this.start[1],
      uStart2: this.start[2],
    });
    this.quad.draw();
    const sum = this.use("add");
    for (const down of [false, true])
      for (let span = 2; span <= GRID; span *= 2) {
        [to, from] = [from, to];
        to.bind();
        sum.set("uA", from.textures[0]);
        sum.set("uB", from.textures[1]);
        sum.set("uC", from.textures[2]);
        sum.set("uSpan", span);
        sum.set("uDown", down);
        this.quad.draw();
      }
    this.slopes.bind();
    this.use("slopes", {
      uA: to.textures[0],
      uB: to.textures[1],
      uC: to.textures[2],
    });
    this.quad.draw();
    this.slopes.shrink();
    // A copy that can be read between its pixels, and from far off.
    this.moved.bind();
    this.use("copy", {
      uA: to.textures[0],
      uB: to.textures[1],
      uC: to.textures[2],
    });
    this.quad.draw();
    this.moved.shrink();
  }

  private get around() {
    return {
      uSky: this.whole.texture,
      uShade0: this.shade0.texture,
      uShade1: this.shade1.texture,
    };
  }

  private ground() {
    this.use("land", {
      ...this.around,
      uHeights: this.heights.texture,
      uType: this.type,
      uRest: this.rest,
    });
    this.land.draw();
  }

  /** Everything that stands up, from one place on the way to another. */
  private solids(
    kind: "" | ":shade",
    from: number,
    to: number,
    small: boolean,
  ) {
    const around = kind ? {} : this.around;
    if (this.letters && this.walls && this.roofs) {
      const { rows } = this.letters;
      // The words run up the page, so what is wanted is all together.
      let a = rows.findIndex((r) => r.z < from + 40);
      if (a >= 0) {
        a = Math.max(0, a - 1);
        let b = rows.findIndex((r) => r.z < to - 40);
        if (b < 0) b = rows.length;
        const last = rows[b];
        const wall = rows[a].wall;
        const roof = rows[a].roof;
        this.use(`wall${kind}`, around);
        this.walls.draw(wall, (last?.wall ?? this.walls.copies) - wall);
        this.use(`roof${kind}`, { ...around, uType: this.type });
        this.roofs.draw(roof, (last?.roof ?? this.roofs.copies) - roof);
      }
    }
    const list = this.buildings;
    let a = 0;
    while (a < list.length && list[a].z > from + 60) a++;
    let b = list.length;
    if (kind) while (b > a && list[b - 1].z < to - 60) b--;
    this.use(`box${kind}`, around);
    this.boxes.draw(a, b - a);
    if (from > -2960 && to < -2160 && from < -1500) {
      this.street.draw();
      this.leaves.draw();
    }
    if (from < -2300 || to < -2600) {
      this.island.draw();
      this.hulls.draw();
      this.sails.draw();
    }
    if (!kind || to < BRIDGE.z + 420) {
      this.use(`beam${kind}`, around);
      this.beams.draw();
      this.use(`rod${kind}`, around);
      this.rods.draw();
    }
    if (small) {
      this.use(`bird${kind}`, around);
      this.bird.draw();
      this.birds.draw();
    }
  }

  private posed = new Float32Array(BIRD_FLOATS * 64);

  /** Where every bird is, and what it is doing. */
  private pose(flight: Flight) {
    const [f, u] = flight.facing();
    const one = new Float32Array(BIRD_FLOATS);
    one.set([
      ...flight.at,
      flight.size,
      ...f,
      flight.beat,
      ...u,
      flight.power,
      flight.flap,
      flight.tuck,
      flight.fan,
      // (Less than nothing: it is the one you fly.)
      -0.37,
    ]);
    this.bird.update(one, 1);
    let n = 0;
    for (const b of flight.flock) {
      if (n >= 64) break;
      const dt = 1 / 60;
      const climb = Math.max(
        -0.5,
        Math.min(0.5, (b.at[1] - b.was[1]) / dt / 60),
      );
      const yaw = Math.max(-0.8, Math.min(0.8, (b.at[0] - b.was[0]) / dt / 60));
      const [bf, bu] = flight.facing(yaw, climb, b.bank);
      const glide = Math.sin(flight.time * 0.8 + b.seed * 40) > 0.45 ? 0.15 : 1;
      this.posed.set(
        [
          ...b.at,
          2.05 + 0.3 * b.seed,
          ...bf,
          b.beat,
          ...bu,
          0.72,
          glide,
          0,
          0.16,
          b.seed,
        ],
        n * BIRD_FLOATS,
      );
      n++;
    }
    this.birds.update(this.posed, n);
  }

  private lit = new Float32Array(SPARK_FLOATS * 640);

  /** Everything made of light, furthest first. */
  private light(flight: Flight) {
    const { lit } = this;
    const z = flight.at[2];
    let n = 0;
    const put = (
      at: V3,
      size: number,
      tint: V3,
      much: number,
      kind: number,
      seed: number,
      turn = 0,
      stretch = 0,
    ) => {
      if (n >= 640) return;
      lit.set(
        [...at, size, ...tint, much, kind, seed, turn, stretch],
        n * SPARK_FLOATS,
      );
      n++;
    };
    const { course: c, time } = flight;
    const started = Math.min(1, Math.max(0, (time - 1.6) / 1.2));
    for (const gate of [...c.gates].reverse()) {
      const far = z - gate.at[2];
      if (gate.passed ? far < -4 : far < -30 || far > 1100) continue;
      if (gate.passed && far > 60) continue;
      const turn = Math.atan2(c.x(gate.at[2] - 8) - c.x(gate.at[2] + 8), 16);
      const grow = 1 - Math.max(0, (far - 700) / 400);
      put(
        gate.at,
        gate.size,
        [1, 0.56, 0.22],
        started * grow,
        1,
        gate.wave * 0.37,
        turn,
      );
    }
    for (let i = c.motes.length - 1; i >= 0; i--) {
      const mote = c.motes[i];
      const far = z - mote.at[2];
      if (mote.taken || far < -12 || far > 620) continue;
      const near = Math.min(1, (620 - far) / 200) * Math.min(1, (far + 12) / 6);
      const bob = Math.sin(time * 2.1 + i) * 0.25;
      put(
        [mote.at[0], mote.at[1] + bob, mote.at[2]],
        2.1,
        [1, 0.58, 0.22],
        near * started,
        0,
        i * 0.17,
      );
    }
    for (const b of flight.bits) {
      const t = b.life / b.lasts;
      if (b.kind === 2)
        put(
          b.at,
          b.size * (0.7 + 0.9 * Math.sqrt(t)),
          b.tint,
          (1 - t) ** 2,
          2,
          b.seed,
        );
      else put(b.at, b.size, b.tint, Math.min(1, 6 * t) * (1 - t), 3, b.seed);
    }
    this.sparks.update(lit, n);
  }

  get size() {
    return [this.width, this.height] as const;
  }

  delete() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
