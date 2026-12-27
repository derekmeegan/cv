import { isThing, type Motif, type Place } from "./lexicon";
import type { Scene, Seen } from "./mind";
import { glow, MODELS, type Brush, type Model } from "./things";

/**
 * What the painter is looking at: every thing the words have brought in, each
 * coming, going, growing and moving at its own pace, drawn on a small canvas.
 * Nobody sees this canvas. paint.ts copies it, badly, in strokes.
 */

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const mix = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const css = (c: RGB, a = 1) =>
  `rgba(${c.map((v) => Math.round(Math.min(255, Math.max(0, v)))).join()},${a})`;

/** Midnight, dawn, noon, dusk: the sky from the top down, and the light. */
const HOURS = [
  { sky: ["#1c2a5e", "#34508f", "#6f8fb4"], light: "#8a9cd2", sea: "#2a4a80" },
  { sky: ["#7f9cc0", "#d9adb0", "#f6d3a6"], light: "#ffe4cc", sea: "#7d9fae" },
  { sky: ["#5b92cc", "#97bfe0", "#dfe6da"], light: "#fff9e6", sea: "#4d8cab" },
  { sky: ["#6a6ba6", "#cf8088", "#f5b068"], light: "#ffcfa6", sea: "#7a7298" },
].map((h) => ({ sky: h.sky.map(rgb), light: rgb(h.light), sea: rgb(h.sea) }));

const STORMY: RGB = [70, 82, 98];
const HORIZON = 0.58;
const MIDDLE = { x: 0.5, y: 0.5 };

/** How fast things come and go, per second. */
const COME = 0.9;
const MOVE = 2.2;

interface Actor {
  key: string;
  motif?: Motif;
  model?: Model;
  /** The word that has it here at the moment. */
  id: string;
  text: string;
  x: number;
  y: number;
  scale: number;
  /** 0 when it is not there, 1 when it is. */
  here: number;
  to: { x: number; y: number; scale: number; here: number };
}

export interface Touched {
  id: string;
  key: string;
  text: string;
  x: number;
  y: number;
  /** Places cannot be picked up, only things. */
  thing: boolean;
}

const rand = (i: number, k = 1) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export class Stage {
  readonly canvas = document.createElement("canvas");
  /** Where something has just changed, for the painter to go to first. */
  readonly news: { x: number; y: number; r: number; until: number }[] = [];
  private c = this.canvas.getContext("2d", { alpha: false })!;
  private actors = new Map<string, Actor>();
  private hours = [0.05, 0.1, 0.75, 0.1];
  storm = 0;
  private tint = { rgb: [128, 128, 128] as RGB, amount: 0 };
  /** How much the air takes from the colour of what is being drawn. */
  private air = 0;
  private now = 0;
  private t = Math.random() * 100;
  /** The thing in someone's hand goes where the hand goes, at once. */
  held: { key: string; x: number; y: number; scale?: number } | null = null;

  resize(aspect: number) {
    const h = aspect > 1 ? 360 : 420;
    this.canvas.height = h;
    this.canvas.width = Math.round(h * aspect);
  }

  private get W() {
    return this.canvas.width;
  }
  private get H() {
    return this.canvas.height;
  }

  show(scene: Scene, fresh?: string) {
    for (const actor of this.actors.values()) actor.to.here = 0;
    for (const seen of scene.seen) this.bring(seen, seen.id === fresh);
    scene.hours.forEach((h, i) => (this.wanted.hours[i] = h));
    this.wanted.storm = scene.storm;
    this.wanted.tint = scene.tint;
  }
  private wanted = {
    hours: [...this.hours],
    storm: 0,
    tint: { rgb: [128, 128, 128] as RGB, amount: 0 },
  };

  private bring(seen: Seen, fresh: boolean) {
    const thing = !seen.motif || isThing(seen.motif);
    const here = Math.min(1, 0.35 + seen.strength * 1.6);
    let actor = this.actors.get(seen.key);
    if (!actor) {
      const model =
        seen.motif && isThing(seen.motif) ? MODELS[seen.motif] : undefined;
      const { x, y } = seen.place ?? seen.home ?? MIDDLE;
      actor = {
        ...seen,
        model,
        x,
        y,
        here: 0,
        to: { x, y, scale: seen.scale, here },
      };
      this.actors.set(seen.key, actor);
      fresh = true;
    }
    actor.id = seen.id;
    actor.text = seen.text;
    actor.to.here = here;
    actor.to.scale = seen.scale;
    const { x, y } = seen.place ?? seen.home ?? actor.to;
    Object.assign(actor.to, { x, y });
    if (fresh) this.look(actor.to.x, actor.to.y, thing ? 0.2 : 0.6, 1.6);
  }

  /** Sends the painter somewhere for a while. */
  look(x: number, y: number, r: number, seconds: number) {
    this.news.push({ x, y, r, until: this.now + seconds });
    if (this.news.length > 6) this.news.shift();
  }

  /** The nearest thing at a point, or failing that the place it is part of. */
  at(x: number, y: number): Touched | null {
    const unit = Math.min(this.W, this.H);
    let found: Actor | null = null;
    let depth = -1;
    for (const a of this.actors.values()) {
      if (a.here < 0.25 || (a.motif && !a.model)) continue;
      // Rain is everywhere, so it would always be what you caught.
      if (a.key === "rain" || a.key === "stars") continue;
      const h = (a.model ? a.model.size : 0.16) * a.scale * unit;
      const w = h * (a.model ? a.model.wide : a.text.length * 0.55);
      const dx = Math.abs(x - a.x) * this.W;
      const dy = (y - a.y) * this.H + (a.model?.stands ? h / 2 : 0);
      const slack = unit * 0.02;
      if (dx > w / 2 + slack || Math.abs(dy) > h / 2 + slack) continue;
      const d = (a.model?.depth ?? 2) + a.y;
      if (d > depth) [depth, found] = [d, a];
    }
    if (found) return { ...found, thing: true };
    const place = this.placeAt(x, y);
    return place ? { ...place, thing: false } : null;
  }

  private placeAt(x: number, y: number): Actor | null {
    const on = (p: Motif) => {
      const a = this.actors.get(p);
      return a && a.here > 0.3 ? a : null;
    };
    if (y > HORIZON) {
      const low = y > 0.77 ? null : on("sea");
      const near = Math.abs(x - 0.5) < 0.1 + (y - HORIZON) * 0.4;
      return (
        low ??
        (near ? on("road") : null) ??
        on("field") ??
        on("snow") ??
        on("sea") ??
        on("room")
      );
    }
    if (y > 0.3)
      return on("city") ?? on("forest") ?? on("mountain") ?? on("room");
    return on("stars") ?? on("rain") ?? on("room");
  }

  where(id: string): { x: number; y: number } | null {
    for (const a of this.actors.values())
      if (a.id === id && a.here > 0.2) return { x: a.x, y: a.y };
    return null;
  }

  /** `still` lets things arrive and leave, but holds the wind and the waves. */
  update(dt: number, still = false) {
    this.now += dt;
    if (!still) this.t += dt;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    const slow = ease(0.6);
    this.wanted.hours.forEach(
      (h, i) => (this.hours[i] += (h - this.hours[i]) * slow),
    );
    this.storm += (this.wanted.storm - this.storm) * slow;
    const tint = this.wanted.tint;
    if (tint.amount > 0.02) this.tint.rgb = mix(this.tint.rgb, tint.rgb, slow);
    this.tint.amount += (tint.amount - this.tint.amount) * slow;
    for (const a of this.actors.values()) {
      const held = this.held?.key === a.key ? this.held : null;
      const to = held ?? a.to;
      const move = ease(held ? 30 : MOVE);
      a.x += (to.x - a.x) * move;
      a.y += (to.y - a.y) * move;
      a.scale += ((held?.scale ?? a.to.scale) - a.scale) * move;
      const step = COME * dt;
      a.here += Math.max(-step, Math.min(step, a.to.here - a.here));
      if (a.here <= 0 && a.to.here <= 0) this.actors.delete(a.key);
    }
    while (this.news[0]?.until < this.now) this.news.shift();
  }

  /** Where the ground begins, and how much of it is grass. */
  get ground() {
    return [HORIZON, this.amount("field")];
  }

  private amount(place: Place) {
    const here = this.actors.get(place)?.here ?? 0;
    return here * here * (3 - 2 * here);
  }

  draw() {
    const { c, W, H, t, storm } = this;
    const blend = (get: (h: (typeof HOURS)[number]) => RGB) =>
      HOURS.reduce<RGB>(
        (sum, hour, i) => {
          const v = get(hour);
          return [
            sum[0] + v[0] * this.hours[i],
            sum[1] + v[1] * this.hours[i],
            sum[2] + v[2] * this.hours[i],
          ];
        },
        [0, 0, 0],
      );
    const gloom = storm * 0.6;
    const sky = [0, 1, 2].map((i) =>
      mix(
        blend((h) => h.sky[i]),
        STORMY,
        gloom,
      ),
    );
    const light = mix(
      blend((h) => h.light),
      [150, 160, 178],
      gloom * 0.7,
    );
    const sea = mix(
      blend((h) => h.sea),
      [44, 62, 72],
      gloom,
    );
    const dark = Math.min(1, this.hours[0] * 1.2 + this.hours[3] * 0.45);
    // There is air between here and everything else, and it has a colour.
    const lit = (hex: string, bright = 1) => {
      const v = rgb(hex);
      const near: RGB = [
        (v[0] * light[0] * bright) / 255,
        (v[1] * light[1] * bright) / 255,
        (v[2] * light[2] * bright) / 255,
      ];
      return css(mix(near, sky[1], this.air));
    };
    const ground = (hex: string, k = 0.3) => {
      const v = rgb(hex);
      const day: RGB = [
        (v[0] * light[0]) / 255,
        (v[1] * light[1]) / 255,
        (v[2] * light[2]) / 255,
      ];
      return mix(day, sky[1], k);
    };
    const brush: Brush = { c, t, lit, dark, storm };
    const down = (stops: [number, RGB][], y0: number, y1: number) => {
      const g = c.createLinearGradient(0, y0 * H, 0, y1 * H);
      for (const [at, colour] of stops) g.addColorStop(at, css(colour));
      return g;
    };
    const horizon = HORIZON * H;

    // The sky, with some weather in it for the strokes to follow.
    c.globalAlpha = 1;
    c.fillStyle = down(
      [
        [0, sky[0]],
        [0.55, sky[1]],
        [1, sky[2]],
      ],
      0,
      HORIZON,
    );
    c.fillRect(0, 0, W, H);
    // Heaps of broken cloud, lit from above and violet underneath.
    const cloudy = 0.5 + storm * 0.4 - this.hours[0] * 0.3;
    const under = mix(sky[1], [128, 118, 160], 0.35);
    const over = mix(light, [255, 250, 240], 0.45);
    for (let i = 0; i < 11; i++) {
      const y = 0.06 + rand(i, 21) * 0.4;
      const drift = t * (0.003 + storm * 0.02) * (1.3 - y);
      const x = ((rand(i, 22) * 1.5 + drift) % 1.5) - 0.25;
      const wide = (0.07 + rand(i, 23) * 0.1) * (1.4 - y);
      for (let k = 0; k < 9; k++) {
        const up = k > 3;
        c.fillStyle = css(up ? over : under, cloudy * (up ? 0.75 : 0.6));
        c.beginPath();
        c.ellipse(
          (x + (rand(i * 9 + k, 24) - 0.5) * 2 * wide) * W,
          (y + (rand(i * 9 + k, 25) - (up ? 0.9 : 0.2)) * 0.045) * H,
          (0.02 + rand(i * 9 + k, 26) * 0.045) * W,
          (0.008 + rand(i * 9 + k, 27) * 0.014) * H,
          ...([-0.12, 0, 7] as const),
        );
        c.fill();
      }
    }
    this.things(brush, 0);

    // Behind everything: hills, and what stands along the edge of the world.
    const mountain = this.amount("mountain");
    if (mountain > 0)
      for (const [k, top, colour] of [
        [0, 0.2, ground("#8291b4", 0.5)],
        [1, 0.34, ground("#5d6c8c", 0.25)],
      ] as const) {
        const ridge = (x: number) =>
          HORIZON -
          (HORIZON - top) *
            mountain *
            (0.45 +
              0.36 * Math.sin(x * 5.2 + k * 2.4) +
              0.14 * Math.sin(x * 13 + k * 5) +
              0.07 * Math.abs(Math.sin(x * 31 + k)));
        c.fillStyle = css(colour);
        c.beginPath();
        c.moveTo(0, horizon + 4);
        for (let x = 0; x <= 1.001; x += 0.0125) c.lineTo(x * W, ridge(x) * H);
        c.lineTo(W, horizon + 4);
        c.fill();
        // Snow on one side of each top.
        c.fillStyle = css(mix(light, colour, 0.25), 0.85);
        for (let x = 0.02; x < 1; x += 0.0125) {
          const y = ridge(x);
          if (y > top + 0.13 || ridge(x + 0.0125) < y) continue;
          c.fillRect(x * W, y * H, W * 0.014, (top + 0.15 - y) * H * 0.55);
        }
      }

    // Ground. Never nothing: the bare plain takes its colour from the sky.
    const plain = mix(ground("#a8a878", 0.3), sky[2], 0.2);
    c.fillStyle = down(
      [
        [0, plain],
        [1, mix(plain, [70, 78, 110], 0.45)],
      ],
      HORIZON,
      1,
    );
    c.fillRect(0, horizon, W, H - horizon);

    // Trees a long way off, all one blue-green.
    const city = this.amount("city");
    const far = 1 - Math.max(city, mountain * 0.6, this.amount("room"));
    if (far > 0)
      for (let i = 0; i < 44; i++) {
        const x = i / 43;
        const sea = this.amount("sea");
        // Across the water there is only a headland, on one side.
        const high = 0.03 + rand(i, 31) * 0.03 + 0.018 * Math.sin(x * 9);
        const there = far * (1 - sea * Math.min(1, 0.45 + x * 0.9));
        c.fillStyle = css(
          mix(ground(i % 3 ? "#4f7a6c" : "#6d7fa0", 0.45), sky[2], 0.12),
          Math.min(1, there * 1.3),
        );
        c.beginPath();
        c.ellipse(
          ...([x * W, horizon, W * 0.026, H * high * there] as const),
          ...([0, 0, 7] as const),
        );
        c.fill();
      }

    if (city > 0)
      for (let i = 0; i < 26; i++) {
        const row = i % 2;
        const w = (0.045 + rand(i, 4) * 0.05) * W;
        const x = ((i + rand(i, 5) * 0.8) / 26) * W * 1.04 - w * 0.4;
        const tall =
          (0.09 + rand(i, 6) ** 2 * 0.27) * H * city * (row ? 0.8 : 1);
        const base = horizon + H * 0.03;
        c.fillStyle = css(ground(row ? "#4a5080" : "#7c80a8", row ? 0.1 : 0.4));
        c.fillRect(x, base - tall, w, tall);
        c.fillStyle = css(mix(light, sky[1], 0.4), 0.5);
        c.fillRect(x, base - tall, w * 0.2, tall);
        const pane = W * 0.011;
        for (let k = 0; k < 18; k++) {
          const wy = base - tall + H * 0.018 + Math.floor(k / 3) * H * 0.03;
          if (wy > base - H * 0.02 || rand(i * 20 + k) > 0.35 + dark * 0.35)
            continue;
          c.fillStyle = dark > 0.25 ? "#ffd77c" : css(mix(sky[0], light, 0.5));
          c.fillRect(x + w * (0.26 + (k % 3) * 0.24), wy, pane, H * 0.014);
        }
      }

    const field = this.amount("field");
    const road = this.amount("road");
    const snow = this.amount("snow");
    const forest = this.amount("forest");
    const seaHere = this.amount("sea");
    // With land in the picture the sea stops at a shore.
    const shore = 1 - 0.23 * Math.max(field, road, snow, forest * 0.8);

    if (seaHere > 0) {
      c.globalAlpha = seaHere;
      c.fillStyle = down(
        [
          [0, mix(sea, sky[2], 0.55)],
          [0.3, sea],
          [1, mix(sea, [34, 58, 92], 0.5)],
        ],
        HORIZON,
        1,
      );
      c.fillRect(0, horizon, W, H - horizon);
      // The sky and the far side, upside down.
      c.save();
      c.globalAlpha = seaHere * 0.42;
      c.translate(0, horizon * 2);
      c.scale(1, -1);
      c.drawImage(
        this.canvas,
        ...([0, 0, W, horizon, 0, horizon - (H - horizon), W] as const),
        H - horizon,
      );
      c.restore();
      for (let i = 0; i < 26; i++) {
        const near = (i + ((t * (0.12 + storm * 0.2)) % 1)) / 26;
        const y = horizon + near ** 1.6 * (H - horizon);
        const high = (0.002 + near * 0.012) * H * (1 + storm * 3);
        c.strokeStyle = css(
          i % 3 ? mix(sea, light, 0.4) : mix(sea, [40, 72, 96], 0.6),
          0.6,
        );
        c.lineWidth = 1 + near * 5;
        c.beginPath();
        for (let x = 0; x <= W; x += W / 24)
          c.lineTo(
            x,
            y +
              Math.sin(x * (0.05 - near * 0.03) + i * 2.1 + t * (0.7 + storm)) *
                high,
          );
        c.stroke();
        if (storm > 0.35 && i % 3 === 0) {
          c.fillStyle = css([236, 242, 244], storm * 0.8);
          const x = (rand(i, 8) + t * 0.03) % 1;
          c.fillRect(x * W, y - high, W * 0.1 * near, 2 + near * 5);
        }
      }
      // The light it is under, broken up on the water.
      for (const key of ["moon", "sun"]) {
        const a = this.actors.get(key);
        if (!a || a.y > HORIZON) continue;
        for (let i = 0; i < 22; i++) {
          const near = i / 22;
          const w = (0.03 + near * 0.05) * W * a.scale;
          const x = a.x * W + Math.sin(t * 1.4 + i * 1.9) * w * 0.6;
          c.fillStyle =
            key === "moon"
              ? `rgba(240,240,220,${0.75 * a.here})`
              : `rgba(255,158,84,${0.95 * a.here})`;
          c.fillRect(
            x - w / 2,
            horizon + near * (H - horizon),
            w,
            3 + near * 4,
          );
        }
      }
      c.globalAlpha = 1;
    }

    const land = (amount: number, near: string, far: string, edge: number) => {
      const top = seaHere > 0.2 ? shore : HORIZON;
      c.globalAlpha = amount;
      c.fillStyle = down(
        [
          [0, ground(far, 0.15)],
          [1, ground(near, 0)],
        ],
        top,
        1,
      );
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= 1.001; x += 0.05)
        c.lineTo(x * W, (top + Math.sin(x * 5 + edge) * 0.018 - 0.004) * H);
      c.lineTo(W, H);
      c.fill();
      return top;
    };
    if (field > 0) {
      const top = land(field, "#6b9040", "#c8bd72", 1);
      // Patches of light and of shadow, then grass, then poppies.
      for (let i = 0; i < 260; i++) {
        const near = rand(i, 9) ** 1.3;
        const y = (top + 0.015 + near * (1 - top)) * H;
        const x = rand(i, 10) * W;
        const h = (0.01 + near * 0.045) * H;
        const flower = i > 205;
        const lean = Math.sin(t * 1.3 + x * 0.02) * h * (0.25 + storm);
        const which = flower
          ? rand(i, 28) < 0.75
            ? "#dc5038"
            : "#f3e6c8"
          : ["#e2cf74", "#87ab48", "#4f8156", "#7d7fae", "#a9bd5c"][i % 5];
        c.fillStyle = css(ground(which, 0.05), flower ? 1 : 0.65);
        c.beginPath();
        c.ellipse(
          ...([x + lean, y - h / 2, h * (flower ? 0.3 : 0.75)] as const),
          ...([h * (flower ? 0.22 : 0.4), 0, 0, 7] as const),
        );
        c.fill();
      }
    }
    if (snow > 0) land(snow, "#f3f1f6", "#c9d3ea", 3);
    if (road > 0) {
      const top = seaHere > 0.2 ? shore : HORIZON;
      c.globalAlpha = road;
      c.fillStyle = css(ground("#e2cdb4", 0.05));
      c.beginPath();
      const middle = (k: number) =>
        0.5 + Math.sin(k * 3.4) * 0.12 * (1 - k * 0.6);
      for (let k = 0; k <= 1.001; k += 0.05)
        c.lineTo(
          (middle(k) - 0.008 - k * k * 0.17) * W,
          (top + k * (1 - top)) * H,
        );
      for (let k = 1; k >= -0.001; k -= 0.05)
        c.lineTo(
          (middle(k) + 0.008 + k * k * 0.17) * W,
          (top + k * (1 - top)) * H,
        );
      c.fill();
    }
    c.globalAlpha = 1;
    if (forest > 0) {
      const base = seaHere > 0.2 ? shore : HORIZON + 0.06;
      for (let i = 0; i < 30; i++) {
        const row = i < 15 ? 0 : 1;
        const x = (((i % 15) + rand(i, 11)) / 15) * W;
        const h = (0.17 + rand(i, 12) * 0.13) * H * forest * (row ? 1 : 1.2);
        const y = (base + row * 0.035) * H;
        const sway = Math.sin(t + i) * storm * 6;
        const tone = ground(row ? "#34604a" : "#5f8a78", row ? 0.06 : 0.4);
        const shade = mix(tone, [62, 74, 128], 0.4);
        const sun = mix(tone, [232, 214, 120], 0.42);
        c.fillStyle = css(shade);
        c.fillRect(x - h * 0.02, y - h * 0.4, h * 0.04, h * 0.42);
        for (let k = 0; k < 13; k++) {
          // Poplars: tall, narrow, and never still.
          const at = rand(i * 13 + k, 32);
          const w = h * (0.05 + 0.1 * Math.sin(Math.min(1, at + 0.2) * 3));
          c.fillStyle = css(k % 3 ? (k % 3 > 1 ? sun : tone) : shade);
          c.beginPath();
          c.ellipse(
            x + sway * at + (rand(i * 13 + k, 33) - 0.55) * w * 1.6,
            y - h * (0.16 + at * 0.86),
            ...([w * 0.7, w * 0.85, 0, 0, 7] as const),
          );
          c.fill();
        }
      }
    }

    this.things(brush, 1);

    const room = this.amount("room");
    if (room > 0) {
      c.globalAlpha = room;
      const wall = ground("#b9694f", 0.05);
      const [x0, y0, x1, y1] = [0.16 * W, 0.09 * H, 0.74 * W, 0.6 * H];
      c.fillStyle = down(
        [
          [0, wall],
          [1, mix(wall, [40, 26, 34], 0.35)],
        ],
        0,
        0.8,
      );
      c.beginPath();
      c.rect(0, 0, W, 0.8 * H);
      c.rect(x0, y0, x1 - x0, y1 - y0);
      c.fill("evenodd");
      c.fillStyle = down(
        [
          [0, ground("#7b4a34", 0)],
          [1, ground("#c08a56", 0)],
        ],
        0.78,
        1,
      );
      c.fillRect(0, 0.78 * H, W, 0.22 * H);
      c.strokeStyle = css(ground("#f4ead6", 0));
      c.lineWidth = W * 0.024;
      c.strokeRect(x0, y0, x1 - x0, y1 - y0);
      c.lineWidth = W * 0.013;
      c.beginPath();
      c.moveTo((x0 + x1) / 2, y0);
      c.lineTo((x0 + x1) / 2, y1);
      c.moveTo(x0, y0 + (y1 - y0) * 0.45);
      c.lineTo(x1, y0 + (y1 - y0) * 0.45);
      c.stroke();
      // A curtain, moving a little.
      const blow = Math.sin(t * 0.8) * (0.012 + storm * 0.05) * W;
      c.fillStyle = css(ground("#e9d9b0", 0));
      c.beginPath();
      c.moveTo(x1 - W * 0.02, y0 - H * 0.03);
      c.lineTo(x1 + W * 0.13, y0 - H * 0.03);
      c.lineTo(x1 + W * 0.12, y1 + H * 0.1);
      c.quadraticCurveTo(
        x1 + blow,
        y1 - H * 0.1,
        x1 - W * 0.05 + blow * 2,
        y1 + H * 0.09,
      );
      c.fill();
      c.globalAlpha = 1;
    }

    this.things(brush, 2);

    if (snow > 0) {
      c.fillStyle = css(mix(light, [255, 255, 255], 0.6), 0.9 * snow);
      for (let i = 0; i < 60; i++) {
        const y = (rand(i, 13) + t * (0.03 + rand(i, 14) * 0.05)) % 1;
        const x = (rand(i, 15) + Math.sin(t * 0.5 + i) * 0.02 + 1) % 1;
        const r = (0.003 + rand(i, 16) * 0.006) * W;
        c.beginPath();
        c.arc(x * W, y * H, r, 0, 7);
        c.fill();
      }
    }
    if (this.tint.amount > 0.02) {
      c.globalCompositeOperation = "soft-light";
      c.globalAlpha = Math.min(1, this.tint.amount * 1.7);
      c.fillStyle = css(this.tint.rgb);
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = this.tint.amount * 0.22;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  }

  private things(brush: Brush, depth: number) {
    const { c, W, H } = this;
    const unit = Math.min(W, H);
    const here = [...this.actors.values()]
      .filter((a) => (a.motif ? a.model?.depth === depth : depth === 2))
      .sort((a, b) => Number(!a.motif) - Number(!b.motif) || a.y - b.y);
    this.air = [0.05, 0.24, 0.1][depth];
    const wet = this.amount("sea");
    const light = this.actors.get("sun") ?? this.actors.get("moon");
    for (const a of here) {
      const come = Math.min(1, a.here * 1.5);
      if (a.model?.stands && a.y > HORIZON) {
        const s = a.model.size * unit * a.scale;
        const [x, y] = [a.x * W, a.y * H];
        const afloat = wet * (a.key === "boat" || a.y < 0.77 ? 1 : 0.2);
        // Standing on the water it is in it as well, broken and longer.
        if (afloat > 0.05) {
          c.save();
          c.globalAlpha = come * 0.5 * afloat;
          c.translate(x, y);
          c.scale(s, -s * 0.8);
          a.model.draw(brush);
          c.restore();
        }
        // On land it has a shadow, away from the light, and it is not black.
        const side = light ? Math.sign(a.x - light.x) || 1 : 1;
        c.fillStyle = `rgba(74,72,132,${0.42 * come * (1 - afloat)})`;
        c.beginPath();
        c.ellipse(
          x + side * s * a.model.wide * 0.35,
          y,
          ...([s * a.model.wide * 0.62, s * 0.06, 0, 0, 7] as const),
        );
        c.fill();
      }
      c.save();
      c.globalAlpha = come;
      c.translate(a.x * W, a.y * H);
      if (a.model) {
        const s = a.model.size * unit * a.scale * (0.7 + 0.3 * come);
        c.scale(s, s);
        a.model.draw(brush);
      } else {
        // No picture of this one, so it paints the word.
        const size = Math.min(0.17 * unit, (W * 0.8) / (a.text.length * 0.6));
        c.font = `800 ${size * a.scale}px "Libre Franklin", sans-serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = brush.lit("#fff4dc", 1.1);
        c.shadowColor = "rgba(10,14,30,.7)";
        c.shadowBlur = size * 0.12;
        c.fillText(a.text, 0, 0);
      }
      c.restore();
    }
    this.air = 0;
    if (depth === 0 && brush.dark > 0.5)
      glow(c, "120,140,220", W / 2, HORIZON * H, W * 0.6, 0.1 * brush.dark);
  }
}
