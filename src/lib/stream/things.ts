import type { Thing } from "./lexicon";

/**
 * The things the painter can paint. These are only its models: it looks at
 * them and lays strokes (see paint.ts), so what matters here is a clear shape
 * and where the light falls, not detail.
 *
 * Each is drawn about its own origin in a space where it is roughly 1 high.
 * Standing things have their feet at the origin; the rest are centred on it.
 */
export interface Brush {
  c: CanvasRenderingContext2D;
  /** Seconds, for whatever moves. */
  t: number;
  /** A colour as it looks in this light. */
  lit: (hex: string, bright?: number) => string;
  /** 0 by day, 1 at night: whether lamps are worth lighting. */
  dark: number;
  storm: number;
}

export interface Model {
  /** Its height, as a part of the picture's shorter side. */
  size: number;
  /** How wide it is for its height, for catching hold of it. */
  wide: number;
  stands: boolean;
  /** 0 in the sky, 1 far off, 2 near. */
  depth: 0 | 1 | 2;
  /** Where it likes to be. */
  spots: [number, number][];
  draw: (b: Brush) => void;
}

type C = CanvasRenderingContext2D;

const poly = (c: C, fill: string, ...points: number[]) => {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
};
const oval = (
  c: C,
  fill: string,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  turn = 0,
) => {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  c.fill();
};
const box = (
  c: C,
  fill: string,
  x: number,
  y: number,
  w: number,
  h: number,
) => {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
};
/** A curve through control points: start, then (control, end) pairs. */
const line = (c: C, stroke: string, width: number, ...p: number[]) => {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(p[0], p[1]);
  if (p.length === 4) c.lineTo(p[2], p[3]);
  else
    for (let i = 2; i < p.length; i += 4)
      c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
  c.stroke();
};
export const glow = (
  c: C,
  rgb: string,
  x: number,
  y: number,
  r: number,
  a: number,
) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.4, `rgba(${rgb},${a * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
};
/** The same numbers every time, for things that are scattered. */
const scatter = (i: number, k = 1) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function legs(b: Brush, colour: string, xs: number[], top: number, w: number) {
  xs.forEach((x, i) => {
    const swing = Math.sin(b.t * 2 + i * 2.2) * 0.05;
    line(b.c, colour, w, x, top, x + swing * 0.3, top / 2, x + swing, 0);
  });
}

export const MODELS: Record<Thing, Model> = {
  sun: {
    size: 0.115,
    wide: 1,
    stands: false,
    depth: 0,
    spots: [
      [0.7, 0.24],
      [0.3, 0.3],
      [0.52, 0.5],
    ],
    draw: ({ c, dark }) => {
      glow(c, "255,196,130", 0, 0, 5, 0.6);
      oval(c, dark > 0.3 ? "#ee5c34" : "#ffc858", 0, 0, 0.5);
      oval(c, dark > 0.3 ? "#ff7c44" : "#fff0b8", -0.05, -0.05, 0.36);
    },
  },
  moon: {
    size: 0.115,
    wide: 1,
    stands: false,
    depth: 0,
    spots: [
      [0.3, 0.2],
      [0.72, 0.18],
      [0.5, 0.32],
    ],
    draw: ({ c }) => {
      glow(c, "206,220,240", 0, 0, 4.5, 0.55);
      oval(c, "#f6efd2", 0, 0, 0.5);
      oval(c, "#e6dcb8", 0.12, 0.08, 0.2);
    },
  },
  stars: {
    size: 0.5,
    wide: 1.9,
    stands: false,
    depth: 0,
    spots: [
      [0.5, 0.24],
      [0.4, 0.22],
    ],
    draw: ({ c, t }) => {
      for (let i = 0; i < 17; i++) {
        const x = (scatter(i) - 0.5) * 1.9;
        const y = (scatter(i, 2) - 0.5) * 0.95;
        const r = 0.012 + scatter(i, 3) * 0.013;
        const on = 0.7 + 0.3 * Math.sin(t * 1.5 + i * 3);
        glow(c, "255,240,190", x, y, r * 4.5, 0.7 * on);
        oval(c, "#fff8dc", x, y, r * on);
      }
    },
  },
  cloud: {
    size: 0.2,
    wide: 2.4,
    stands: false,
    depth: 0,
    spots: [
      [0.34, 0.18],
      [0.66, 0.26],
      [0.5, 0.12],
    ],
    draw: ({ c, t, lit }) => {
      const puffs = [-0.85, 0.1, 0.32, -0.45, -0.12, 0.42, 0, -0.2, 0.5];
      puffs.push(0.45, -0.06, 0.42, 0.88, 0.12, 0.3);
      for (const [fill, dx, dy, k] of [
        [lit("#9fb0c4"), 0.03, 0.12, 1],
        [lit("#dfe6ec"), 0, 0, 1],
        [lit("#ffffff"), -0.05, -0.1, 0.72],
      ] as const)
        for (let i = 0; i < puffs.length; i += 3)
          oval(
            c,
            fill,
            puffs[i] + dx + Math.sin(t * 0.3 + i) * 0.03,
            puffs[i + 1] + dy,
            puffs[i + 2] * k,
            puffs[i + 2] * 0.72 * k,
          );
    },
  },
  rain: {
    size: 0.95,
    wide: 1.1,
    stands: false,
    depth: 2,
    spots: [[0.5, 0.5]],
    draw: ({ c, t, storm }) => {
      const lean = 0.05 + storm * 0.2;
      for (let i = 0; i < 70; i++) {
        const y = ((scatter(i, 2) + t * (0.9 + scatter(i, 3) * 0.5)) % 1) - 0.5;
        const x = (scatter(i) - 0.5) * 1.5 - y * lean * 2;
        const long = 0.07 + scatter(i, 4) * 0.08;
        c.globalAlpha *= 0.6;
        line(c, "#c6d6e6", 0.006, x, y, x - long * lean * 2, y + long);
        c.globalAlpha /= 0.6;
      }
    },
  },
  lightning: {
    size: 0.5,
    wide: 0.5,
    stands: false,
    depth: 0,
    spots: [
      [0.6, 0.3],
      [0.3, 0.3],
    ],
    draw: ({ c, t }) => {
      const on = Math.sin(t * 0.9) + Math.sin(t * 7.3) * 0.6 > 0.5 ? 1 : 0.35;
      glow(c, "220,225,255", 0, -0.1, 0.9, 0.55 * on);
      c.globalAlpha *= on;
      poly(
        c,
        "#fffbe0",
        ...[0.08, -0.5, -0.14, -0.05, 0, -0.07, -0.1, 0.5, 0.2, -0.14],
        ...[0.05, -0.12, 0.2, -0.5],
      );
      c.globalAlpha /= on;
    },
  },
  birds: {
    size: 0.3,
    wide: 1.7,
    stands: false,
    depth: 1,
    spots: [
      [0.44, 0.34],
      [0.62, 0.2],
      [0.3, 0.42],
    ],
    draw: ({ c, t, lit }) => {
      const ink = lit("#20232e");
      for (let i = 0; i < 9; i++) {
        const x = (scatter(i, 5) - 0.5) * 1.6 + Math.sin(t * 0.4 + i) * 0.07;
        const y =
          (scatter(i, 6) - 0.5) * 0.85 + Math.sin(t * 0.6 + i * 2) * 0.05;
        const s = 0.09 + scatter(i, 7) * 0.07;
        const flap = Math.sin(t * 6 + i * 1.7) * 0.6;
        line(
          c,
          ink,
          s * 0.3,
          ...[x - s * 1.5, y - s * flap, x - s * 0.7, y - s * 0.6, x, y],
          ...[x + s * 0.7, y - s * 0.6, x + s * 1.5, y - s * flap],
        );
      }
    },
  },
  bridge: {
    size: 0.32,
    wide: 3,
    stands: true,
    depth: 1,
    spots: [[0.5, 0.68]],
    draw: ({ c, lit }) => {
      const red = lit("#b8452f");
      const shade = lit("#7c2c26");
      for (const x of [-0.75, 0.75]) {
        box(c, shade, x - 0.05, -1, 0.13, 1.05);
        box(c, red, x - 0.06, -1, 0.07, 1.05);
      }
      line(
        c,
        red,
        0.045,
        ...[-1.7, -0.32, -1.1, -0.5, -0.75, -0.97, 0, 0.1, 0.75, -0.97],
        ...[1.1, -0.5, 1.7, -0.32],
      );
      for (let x = -1.5; x <= 1.5; x += 0.15) {
        const sag =
          Math.abs(x) < 0.75 ? 0.43 + 0.95 * x * x : 1.4 - Math.abs(x) * 0.65;
        line(c, red, 0.012, x, -0.3, x, -Math.max(0.3, sag));
      }
      box(c, shade, -1.75, -0.3, 3.5, 0.09);
      box(c, red, -1.75, -0.32, 3.5, 0.05);
    },
  },
  lighthouse: {
    size: 0.42,
    wide: 0.4,
    stands: true,
    depth: 1,
    spots: [
      [0.82, 0.64],
      [0.17, 0.64],
    ],
    draw: ({ c, t, lit, dark }) => {
      const turn = Math.cos(t * 0.7);
      if (dark > 0.3) {
        c.globalAlpha *= 0.5 * dark;
        const far = turn * 2.6;
        poly(c, "#fff2b8", 0, -0.87, far, -1.15, far, -0.6);
        c.globalAlpha /= 0.5 * dark;
      }
      poly(c, lit("#5a5550"), -0.3, 0.04, -0.18, -0.07, 0.2, -0.07, 0.34, 0.04);
      poly(c, lit("#f3ede0"), -0.12, 0, -0.075, -0.78, 0.075, -0.78, 0.12, 0);
      poly(c, lit("#b9b3ac"), 0.03, 0, 0.03, -0.78, 0.075, -0.78, 0.12, 0);
      for (const y of [-0.62, -0.36, -0.12])
        poly(
          c,
          lit("#c23b2e"),
          ...[-0.1 - y * -0.03, y, -0.09, y - 0.12, 0.09, y - 0.12, 0.1, y],
        );
      box(c, "#fff0a8", -0.055, -0.9, 0.11, 0.12);
      poly(c, lit("#8f2b26"), -0.09, -0.9, 0, -1, 0.09, -0.9);
      glow(c, "255,236,160", 0, -0.85, 0.3, 0.5 + dark * 0.4);
    },
  },
  house: {
    size: 0.26,
    wide: 1.2,
    stands: true,
    depth: 1,
    spots: [
      [0.28, 0.72],
      [0.72, 0.7],
      [0.5, 0.68],
    ],
    draw: ({ c, t, lit, dark }) => {
      box(c, lit("#8d3f34"), 0.2, -0.98, 0.12, 0.3);
      for (let i = 0; i < 4; i++) {
        const up = (t * 0.12 + i / 4) % 1;
        c.globalAlpha *= (1 - up) * 0.5;
        oval(
          c,
          lit("#d8d8dc"),
          0.26 + up * 0.35,
          -1.05 - up * 0.7,
          0.05 + up * 0.14,
        );
        c.globalAlpha /= (1 - up) * 0.5;
      }
      box(c, lit("#efe0c4"), -0.5, -0.55, 0.62, 0.55);
      box(c, lit("#bda385"), 0.12, -0.55, 0.38, 0.55);
      poly(
        c,
        lit("#a5432f"),
        -0.58,
        -0.52,
        -0.38,
        -0.92,
        0.36,
        -0.92,
        0.58,
        -0.52,
      );
      poly(c, lit("#7a2f29"), 0.12, -0.52, 0.36, -0.92, 0.58, -0.52);
      const pane = dark > 0.25 ? "#ffd772" : lit("#4b6b88");
      box(c, pane, -0.4, -0.4, 0.14, 0.17);
      box(c, pane, 0.24, -0.4, 0.13, 0.17);
      box(c, lit("#4a3428"), -0.14, -0.34, 0.15, 0.34);
      if (dark > 0.25) glow(c, "255,200,100", -0.33, -0.3, 0.45, 0.5 * dark);
    },
  },
  train: {
    size: 0.13,
    wide: 5,
    stands: true,
    depth: 1,
    spots: [
      [0.52, 0.72],
      [0.46, 0.64],
    ],
    draw: ({ c, t, lit, dark }) => {
      const along = Math.sin(t * 0.25) * 0.5;
      c.translate(along, 0);
      for (let i = 0; i < 6; i++) {
        const up = (t * 0.25 + i / 6) % 1;
        c.globalAlpha *= (1 - up) * 0.7;
        oval(
          c,
          lit("#eceae6"),
          2.1 - up * 2.4,
          -1.1 - up * 1.3,
          0.14 + up * 0.5,
        );
        c.globalAlpha /= (1 - up) * 0.7;
      }
      for (let i = 0; i < 3; i++) {
        const x = -2.5 + i * 1.32;
        box(c, lit(i % 2 ? "#2f5d4e" : "#a63d30"), x, -0.85, 1.22, 0.7);
        box(c, lit("#2b2a30"), x, -0.92, 1.22, 0.1);
        for (let k = 0; k < 4; k++)
          box(
            c,
            dark > 0.25 ? "#ffdf8a" : lit("#cfe0e6"),
            x + 0.1 + k * 0.28,
            -0.7,
            0.18,
            0.24,
          );
      }
      box(c, lit("#1e2026"), 1.46, -0.8, 1, 0.62);
      box(c, lit("#1e2026"), 1.46, -1.05, 0.38, 0.4);
      box(c, lit("#1e2026"), 2.05, -1.1, 0.16, 0.34);
      for (let x = -2.3; x < 2.5; x += 0.42)
        oval(c, lit("#15161a"), x, -0.1, 0.13);
    },
  },
  tree: {
    size: 0.5,
    wide: 0.75,
    stands: true,
    depth: 1,
    spots: [
      [0.8, 0.8],
      [0.18, 0.82],
      [0.6, 0.72],
    ],
    draw: ({ c, t, lit, storm }) => {
      const sway = Math.sin(t * 0.9) * (0.01 + storm * 0.05);
      const bark = lit("#4c3527");
      poly(c, bark, -0.06, 0.02, -0.03, -0.5, 0.03, -0.5, 0.07, 0.02);
      line(c, bark, 0.035, 0, -0.35, -0.1, -0.5, -0.2, -0.58);
      line(c, bark, 0.03, 0, -0.42, 0.1, -0.52, 0.18, -0.62);
      // Leaves: dark ones first, the ones in the sun last, and the sky
      // showing through where there are none.
      const greens = ["#38565c", "#3f6b48", "#6a9150", "#a9b858", "#e0cf7c"];
      for (let i = 0; i < 64; i++) {
        const a = scatter(i, 5) * 6.283;
        const r = Math.sqrt(scatter(i, 6)) * (0.25 + 0.06 * Math.sin(a * 3));
        const [x, y] = [Math.cos(a) * r * 1.2, -0.68 + Math.sin(a) * r];
        const sunny =
          (i / 64) * 2.6 + (-x * 2 - (y + 0.68) * 3) + scatter(i, 7);
        const fill = greens[Math.max(0, Math.min(4, Math.floor(sunny)))];
        const size = 0.035 + scatter(i, 8) * 0.05;
        oval(c, lit(fill), x + sway * -y * 2, y, size * 1.3, size, a);
      }
    },
  },
  boat: {
    size: 0.26,
    wide: 1,
    stands: true,
    depth: 1,
    spots: [
      [0.42, 0.74],
      [0.66, 0.7],
      [0.24, 0.78],
    ],
    draw: ({ c, t, lit, storm }) => {
      c.translate(0, Math.sin(t * 1.1) * (0.015 + storm * 0.06));
      c.rotate(Math.sin(t * 0.8) * (0.03 + storm * 0.16));
      line(c, lit("#3d2b22"), 0.025, 0, -0.18, 0, -1);
      poly(c, lit("#fbf3e2"), -0.03, -0.97, -0.03, -0.25, -0.44, -0.25);
      poly(c, lit("#d2b896"), 0.03, -0.9, 0.03, -0.25, 0.32, -0.25);
      poly(c, lit("#8c3324"), -0.5, -0.2, 0.5, -0.2, 0.34, 0.02, -0.34, 0.02);
      poly(c, lit("#54201c"), 0.06, -0.2, 0.5, -0.2, 0.34, 0.02, 0, 0.02);
      box(c, lit("#e9d6ae"), -0.5, -0.22, 1, 0.04);
    },
  },
  stairs: {
    size: 0.42,
    wide: 1.1,
    stands: true,
    depth: 2,
    spots: [
      [0.68, 0.94],
      [0.3, 0.94],
    ],
    draw: ({ c, lit }) => {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const x = -0.55 + (i * 1.1) / n;
        const y = -((i + 1) / n);
        box(c, lit("#8b7c74"), x, y, 1.1 / n + 0.005, -y);
        box(c, lit("#f0e4d0"), x - 0.01, y, 1.1 / n + 0.02, 0.045);
      }
    },
  },
  door: {
    size: 0.46,
    wide: 0.55,
    stands: true,
    depth: 2,
    spots: [
      [0.5, 0.9],
      [0.24, 0.9],
      [0.78, 0.9],
    ],
    draw: ({ c, t, lit }) => {
      const ajar = 0.55 + Math.sin(t * 0.4) * 0.18;
      box(c, lit("#e6d9c1"), -0.3, -1, 0.6, 1);
      // Whatever is on the other side has its lights on.
      box(c, "#ffdf95", -0.23, -0.93, 0.46, 0.93);
      const x = -0.23 + 0.46 * ajar;
      poly(c, lit("#275a6b"), -0.23, -0.93, x, -0.99, x, 0.07, -0.23, 0);
      poly(
        c,
        lit("#1b4150"),
        -0.17,
        -0.82,
        x - 0.05,
        -0.86,
        x - 0.05,
        -0.52,
        -0.17,
        -0.5,
      );
      poly(
        c,
        lit("#1b4150"),
        -0.17,
        -0.4,
        x - 0.05,
        -0.4,
        x - 0.05,
        -0.05,
        -0.17,
        -0.09,
      );
      oval(c, "#f1c75b", x - 0.035, -0.46, 0.02);
      glow(c, "255,215,130", 0.1, -0.4, 0.8, 0.45);
    },
  },
  person: {
    size: 0.32,
    wide: 0.42,
    stands: true,
    depth: 2,
    spots: [
      [0.4, 0.88],
      [0.62, 0.86],
      [0.2, 0.9],
    ],
    draw: (b) => {
      const { c, t, lit } = b;
      const sway = Math.sin(t * 0.8) * 0.01;
      legs(b, lit("#23222c"), [-0.05, 0.06], -0.34, 0.075);
      poly(
        c,
        lit("#e6dfe4"),
        ...[-0.1 + sway, -0.8, 0.1 + sway, -0.8, 0.21, -0.08, -0.2, -0.08],
      );
      poly(
        c,
        lit("#9a9cc4"),
        ...[0.03 + sway, -0.8, 0.1 + sway, -0.8, 0.21, -0.08, 0.05, -0.08],
      );
      line(c, lit("#e6dfe4"), 0.06, -0.09, -0.74, -0.2, -0.6, -0.14, -0.43);
      line(c, lit("#9a9cc4"), 0.06, 0.1, -0.74, 0.2, -0.6, 0.16, -0.43);
      oval(c, lit("#e0b08c"), sway, -0.89, 0.075, 0.09);
      oval(c, lit("#d8b068"), sway, -0.95, 0.13, 0.045);
      oval(c, lit("#c4574a"), sway, -0.97, 0.075, 0.045);
    },
  },
  horse: {
    size: 0.32,
    wide: 1.2,
    stands: true,
    depth: 2,
    spots: [
      [0.62, 0.86],
      [0.32, 0.86],
    ],
    draw: (b) => {
      const { c, t, lit } = b;
      const coat = lit("#8a5230");
      const dark = lit("#4c2a1e");
      legs(b, dark, [-0.26, 0.24], -0.44, 0.06);
      legs(b, coat, [-0.33, 0.17], -0.44, 0.07);
      oval(c, coat, -0.05, -0.52, 0.37, 0.18);
      oval(c, lit("#b57a48"), -0.1, -0.59, 0.27, 0.08);
      const nod = Math.sin(t * 0.7) * 0.03;
      poly(
        c,
        coat,
        ...[0.12, -0.6, 0.34, -0.42, 0.46, -0.82 + nod, 0.35, -0.96 + nod],
      );
      oval(c, coat, 0.52, -0.84 + nod, 0.15, 0.075, 0.5);
      poly(c, coat, 0.36, -0.9 + nod, 0.4, -1.02 + nod, 0.45, -0.9 + nod);
      line(c, dark, 0.07, 0.36, -0.95 + nod, 0.2, -0.86, 0.13, -0.66);
      line(c, dark, 0.06, -0.41, -0.56, -0.56, -0.5, -0.5, -0.2);
    },
  },
  dog: {
    size: 0.18,
    wide: 1.3,
    stands: true,
    depth: 2,
    spots: [
      [0.36, 0.92],
      [0.7, 0.92],
    ],
    draw: (b) => {
      const { c, t, lit } = b;
      const coat = lit("#c98d4b");
      const dark = lit("#5b3a26");
      legs(b, dark, [-0.3, 0.22], -0.4, 0.08);
      legs(b, coat, [-0.38, 0.14], -0.4, 0.09);
      oval(c, coat, -0.08, -0.5, 0.4, 0.17);
      oval(c, lit("#e9bd80"), -0.14, -0.57, 0.27, 0.07);
      const wag = Math.sin(t * 7) * 0.12;
      line(c, coat, 0.08, -0.45, -0.55, -0.6, -0.6, -0.62 + wag, -0.85);
      oval(c, coat, 0.36, -0.76, 0.18, 0.16);
      oval(c, coat, 0.52, -0.7, 0.13, 0.08);
      oval(c, dark, 0.64, -0.73, 0.04);
      oval(c, dark, 0.27, -0.76, 0.07, 0.16, 0.3);
    },
  },
  fish: {
    size: 0.16,
    wide: 1.9,
    stands: false,
    depth: 2,
    spots: [
      [0.6, 0.86],
      [0.32, 0.84],
      [0.5, 0.4],
    ],
    draw: ({ c, t, lit }) => {
      const swish = Math.sin(t * 3) * 0.14;
      c.rotate(Math.sin(t * 0.7) * 0.12);
      poly(
        c,
        lit("#c5532f"),
        -0.5,
        0,
        -0.92,
        -0.36 + swish,
        -0.8,
        0,
        -0.92,
        0.36 + swish,
      );
      oval(c, lit("#e2703a"), 0, 0, 0.64, 0.32);
      oval(c, lit("#f8c987"), 0.02, 0.12, 0.5, 0.15);
      poly(c, lit("#b8452c"), -0.25, -0.26, 0.05, -0.52, 0.25, -0.26);
      oval(c, "#fff6df", 0.38, -0.07, 0.085);
      oval(c, "#17171c", 0.4, -0.07, 0.045);
    },
  },
  flowers: {
    size: 0.26,
    wide: 1.6,
    stands: true,
    depth: 2,
    spots: [
      [0.26, 0.98],
      [0.72, 0.98],
      [0.5, 0.98],
    ],
    draw: ({ c, t, lit, storm }) => {
      const colours = ["#d8344a", "#f0a02e", "#f3e3ea", "#c94f9a", "#e95a34"];
      for (let i = 0; i < 9; i++) {
        const x = -0.72 + i * 0.18 + scatter(i, 8) * 0.06;
        const h = 0.55 + scatter(i, 9) * 0.42;
        const lean = Math.sin(t * 1.1 + i) * (0.02 + storm * 0.1);
        line(c, lit("#2f6137"), 0.03, x, 0, x, -h / 2, x + lean, -h);
        oval(c, lit("#4c8a47"), x + 0.05, -h * 0.4, 0.08, 0.03, -0.7);
        const fill = lit(colours[i % colours.length], 1.1);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          oval(
            c,
            fill,
            x + lean + Math.cos(a) * 0.06,
            -h + Math.sin(a) * 0.06,
            0.058,
          );
        }
        oval(c, lit("#ffd95e", 1.1), x + lean, -h, 0.036);
      }
    },
  },
  fire: {
    size: 0.32,
    wide: 0.7,
    stands: true,
    depth: 2,
    spots: [
      [0.56, 0.9],
      [0.3, 0.88],
      [0.78, 0.9],
    ],
    draw: ({ c, t, lit }) => {
      glow(c, "255,140,50", 0, -0.35, 1.5, 0.65);
      line(c, lit("#4a2c20"), 0.08, -0.3, 0, 0.25, -0.1);
      line(c, lit("#2f1c18"), 0.08, 0.3, 0, -0.25, -0.1);
      const lick = (fill: string, w: number, h: number, k: number) => {
        c.fillStyle = fill;
        const tip = Math.sin(t * 5 + k) * 0.08;
        const high = h * (0.9 + 0.1 * Math.sin(t * 8 + k * 2));
        c.beginPath();
        c.moveTo(-w, -0.08);
        c.quadraticCurveTo(-w * 1.2, -high * 0.5, tip, -high);
        c.quadraticCurveTo(w * 1.2, -high * 0.45, w, -0.08);
        c.fill();
      };
      lick("#e2431f", 0.3, 1, 0);
      lick("#ff8a26", 0.22, 0.76, 1);
      lick("#ffdf6b", 0.12, 0.5, 2);
    },
  },
  umbrella: {
    size: 0.32,
    wide: 1,
    stands: false,
    depth: 2,
    spots: [
      [0.36, 0.7],
      [0.66, 0.66],
      [0.5, 0.3],
    ],
    draw: ({ c, t, lit }) => {
      c.rotate(Math.sin(t * 0.6) * 0.14);
      line(c, lit("#2a2422"), 0.03, 0, -0.45, 0, 0.42);
      line(c, lit("#2a2422"), 0.035, 0, 0.4, 0.01, 0.52, 0.1, 0.44);
      const reds = ["#4d7a4e", "#8aa862", "#3d6656", "#6d9a58"];
      reds.forEach((red, i) => {
        const x = -0.5 + i * 0.25;
        c.fillStyle = lit(red);
        c.beginPath();
        c.moveTo(0, -0.5);
        c.quadraticCurveTo(x * 1.5, -0.42, x, 0);
        c.quadraticCurveTo(x + 0.125, -0.08, x + 0.25, 0);
        c.quadraticCurveTo((x + 0.25) * 1.5, -0.42, 0, -0.5);
        c.fill();
      });
    },
  },
  piano: {
    size: 0.32,
    wide: 1.35,
    stands: true,
    depth: 2,
    spots: [
      [0.62, 0.92],
      [0.34, 0.92],
    ],
    draw: ({ c, lit }) => {
      const black = lit("#1b1a20");
      for (const x of [-0.5, 0.1, 0.52]) box(c, black, x, -0.4, 0.06, 0.4);
      c.fillStyle = lit("#34323c");
      c.beginPath();
      c.moveTo(-0.45, -0.58);
      c.quadraticCurveTo(-0.3, -1.05, 0.62, -0.98);
      c.lineTo(0.6, -0.58);
      c.fill();
      box(c, black, -0.66, -0.58, 1.3, 0.22);
      box(c, lit("#f6efe0"), -0.68, -0.52, 0.5, 0.08);
      for (let i = 0; i < 6; i++)
        box(c, black, -0.64 + i * 0.08, -0.52, 0.03, 0.045);
      line(c, lit("#c9a24c"), 0.02, 0.2, -0.58, 0.45, -0.95);
    },
  },
  chair: {
    size: 0.3,
    wide: 0.62,
    stands: true,
    depth: 2,
    spots: [
      [0.3, 0.92],
      [0.7, 0.93],
      [0.5, 0.9],
    ],
    draw: ({ c, lit }) => {
      const wood = lit("#d99a35");
      const shade = lit("#8c5a22");
      for (const x of [-0.16, 0.24]) line(c, shade, 0.05, x, -0.45, x, -0.06);
      for (const x of [-0.27, 0.13]) line(c, wood, 0.055, x, -0.45, x, 0);
      line(c, wood, 0.055, -0.26, -0.45, -0.28, -1);
      line(c, shade, 0.05, 0.12, -0.45, 0.14, -0.97);
      for (const y of [-0.93, -0.78, -0.63])
        line(c, wood, 0.05, -0.27, y, 0.13, y);
      poly(
        c,
        lit("#e8c878"),
        -0.3,
        -0.42,
        0.16,
        -0.42,
        0.29,
        -0.53,
        -0.16,
        -0.53,
      );
      poly(c, shade, -0.3, -0.42, 0.16, -0.42, 0.16, -0.37, -0.3, -0.37);
    },
  },
  lamp: {
    size: 0.38,
    wide: 0.5,
    stands: true,
    depth: 2,
    spots: [
      [0.22, 0.9],
      [0.78, 0.9],
      [0.5, 0.88],
    ],
    draw: ({ c, t, lit, dark }) => {
      const on = 0.5 + dark * 0.4 + Math.sin(t * 2.4) * 0.03;
      line(c, lit("#6d5030"), 0.045, 0, -0.03, 0, -0.62);
      oval(c, lit("#6d5030"), 0, -0.02, 0.17, 0.045);
      glow(c, "255,216,130", 0, -0.72, 1.15, on);
      poly(c, "#ffe7a6", -0.13, -1, 0.13, -1, 0.27, -0.6, -0.27, -0.6);
      poly(c, "#f0b95a", 0.05, -1, 0.13, -1, 0.27, -0.6, 0.1, -0.6);
    },
  },
  clock: {
    size: 0.26,
    wide: 1,
    stands: false,
    depth: 2,
    spots: [
      [0.76, 0.42],
      [0.26, 0.46],
      [0.52, 0.7],
    ],
    draw: ({ c, t, lit }) => {
      oval(c, lit("#3a2a22"), 0.02, 0.03, 0.5);
      oval(c, lit("#b98a3c"), 0, 0, 0.49);
      oval(c, lit("#f7efdc"), 0, 0, 0.41);
      const ink = lit("#1d1b20");
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        line(
          c,
          ink,
          i % 3 ? 0.018 : 0.035,
          x * 0.33,
          y * 0.33,
          x * 0.38,
          y * 0.38,
        );
      }
      // Quick for a clock, but this is the only time there is.
      const m = t * 0.35;
      line(c, ink, 0.035, 0, 0, Math.cos(m) * 0.31, Math.sin(m) * 0.31);
      line(c, ink, 0.05, 0, 0, Math.cos(m / 12) * 0.2, Math.sin(m / 12) * 0.2);
    },
  },
  book: {
    size: 0.17,
    wide: 1.9,
    stands: false,
    depth: 2,
    spots: [
      [0.4, 0.88],
      [0.7, 0.86],
      [0.24, 0.8],
    ],
    draw: ({ c, t, lit }) => {
      const page = (dir: number, fill: string) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(0, -0.24);
        c.quadraticCurveTo(dir * 0.4, -0.56, dir * 0.88, -0.32);
        c.lineTo(dir * 0.88, 0.34);
        c.quadraticCurveTo(dir * 0.4, 0.12, 0, 0.42);
        c.fill();
      };
      poly(
        c,
        lit("#8a2f34"),
        -0.95,
        -0.26,
        0.95,
        -0.26,
        0.95,
        0.46,
        -0.95,
        0.46,
      );
      page(-1, lit("#fffaeb"));
      page(1, lit("#e3dac5"));
      const turn = Math.cos((t * 0.5) % Math.PI);
      page(turn, lit("#f5eedb"));
      for (let i = 0; i < 4; i++) {
        const y = -0.2 + i * 0.12;
        line(
          c,
          lit("#77706a"),
          0.02,
          -0.75,
          y,
          -0.4,
          y - 0.12,
          -0.12,
          y + 0.04,
        );
      }
    },
  },
  cup: {
    size: 0.18,
    wide: 1.2,
    stands: true,
    depth: 2,
    spots: [
      [0.6, 0.94],
      [0.36, 0.95],
      [0.82, 0.92],
    ],
    draw: ({ c, t, lit }) => {
      oval(c, lit("#c9c4ba"), 0, -0.03, 0.56, 0.11);
      line(c, lit("#e4ecef"), 0.075, 0.34, -0.55, 0.66, -0.5, 0.28, -0.2);
      c.fillStyle = lit("#f4f7f5");
      c.beginPath();
      c.moveTo(-0.38, -0.66);
      c.quadraticCurveTo(-0.34, -0.06, 0, -0.06);
      c.quadraticCurveTo(0.34, -0.06, 0.38, -0.66);
      c.fill();
      c.fillStyle = lit("#9fb2bd");
      c.beginPath();
      c.moveTo(0.14, -0.66);
      c.quadraticCurveTo(0.2, -0.1, 0, -0.06);
      c.quadraticCurveTo(0.34, -0.06, 0.38, -0.66);
      c.fill();
      oval(c, lit("#2f62a0"), 0, -0.48, 0.36, 0.04);
      oval(c, lit("#e8ecea"), 0, -0.66, 0.38, 0.1);
      oval(c, lit("#6b3a20"), 0, -0.65, 0.31, 0.07);
      for (const k of [0, 1, 2]) {
        const w = Math.sin(t * 1.2 + k * 2) * 0.08;
        c.globalAlpha *= 0.5;
        line(
          c,
          lit("#ffffff"),
          0.05,
          ...[-0.16 + k * 0.16, -0.76, w - 0.2 + k * 0.16, -0.95],
          ...[-0.12 + k * 0.16 + w, -1.15],
        );
        c.globalAlpha /= 0.5;
      }
    },
  },
  apple: {
    size: 0.16,
    wide: 1,
    stands: true,
    depth: 2,
    spots: [
      [0.46, 0.94],
      [0.74, 0.95],
      [0.22, 0.94],
    ],
    draw: ({ c, lit }) => {
      oval(c, lit("#8f1f26"), 0.15, -0.4, 0.33, 0.4);
      oval(c, lit("#cf2f30"), -0.12, -0.4, 0.36, 0.41);
      oval(c, lit("#f2745a"), -0.22, -0.52, 0.13, 0.17, 0.4);
      line(c, lit("#4b3020"), 0.06, 0.02, -0.74, 0.02, -0.88, 0.1, -0.98);
      oval(c, lit("#5b9545"), 0.26, -0.9, 0.18, 0.07, -0.4);
    },
  },
  key: {
    size: 0.13,
    wide: 2.3,
    stands: false,
    depth: 2,
    spots: [
      [0.6, 0.84],
      [0.3, 0.6],
      [0.5, 0.42],
    ],
    draw: ({ c, t, lit }) => {
      c.rotate(-0.3 + Math.sin(t * 0.5) * 0.1);
      for (const [colour, d] of [
        [lit("#6f4e18"), 0.05],
        [lit("#e8b849"), 0],
      ] as const) {
        c.strokeStyle = colour;
        c.lineWidth = 0.17;
        c.beginPath();
        c.arc(-0.72 + d, d, 0.32, 0, Math.PI * 2);
        c.stroke();
        line(c, colour, 0.16, -0.38 + d, d, 1.05 + d, d);
        line(c, colour, 0.15, 0.98 + d, d, 0.98 + d, 0.36 + d);
        line(c, colour, 0.15, 0.66 + d, d, 0.66 + d, 0.28 + d);
      }
    },
  },
  eye: {
    size: 0.2,
    wide: 1.9,
    stands: false,
    depth: 2,
    spots: [
      [0.5, 0.3],
      [0.66, 0.44],
      [0.34, 0.42],
    ],
    draw: ({ c, t, lit }) => {
      const blink = Math.sin(t * 0.8) > 0.985 ? 0.12 : 1;
      c.fillStyle = lit("#f8f2e6");
      c.beginPath();
      c.moveTo(-0.92, 0);
      c.quadraticCurveTo(0, -0.95 * blink, 0.92, 0);
      c.quadraticCurveTo(0, 0.8 * blink, -0.92, 0);
      c.fill();
      c.save();
      c.clip();
      const x = Math.sin(t * 0.45) * 0.28;
      oval(c, lit("#1f5a72"), x, 0, 0.36);
      oval(c, lit("#4f9aa8"), x - 0.05, 0.05, 0.25);
      oval(c, "#101018", x, 0, 0.16);
      oval(c, "#ffffff", x - 0.12, -0.14, 0.06);
      c.restore();
      line(c, lit("#2a1a1c"), 0.08, -0.95, 0.02, 0, -0.98 * blink, 0.95, 0.02);
    },
  },
  hand: {
    size: 0.36,
    wide: 0.75,
    stands: true,
    depth: 2,
    spots: [
      [0.7, 1],
      [0.3, 1],
      [0.5, 1],
    ],
    draw: ({ c, t, lit }) => {
      const skin = lit("#d99b78");
      const shade = lit("#a7644f");
      const reach = Math.sin(t * 0.9) * 0.02;
      line(c, shade, 0.24, 0.03, 0.05, 0.03, -0.3);
      line(c, skin, 0.22, 0, 0.05, 0, -0.3);
      oval(c, shade, 0.03, -0.42, 0.22, 0.2);
      oval(c, skin, 0, -0.43, 0.21, 0.19);
      [
        [-0.15, -0.5, -0.25, -0.84],
        [-0.05, -0.54, -0.08, -0.97],
        [0.06, -0.54, 0.1, -0.94],
        [0.16, -0.48, 0.25, -0.78],
      ].forEach(([a, b, x, y], i) => {
        const w = reach * (i + 1);
        line(c, shade, 0.095, a + 0.02, b, x + 0.02 + w, y + 0.01);
        line(c, skin, 0.085, a, b, x + w, y);
      });
      line(c, skin, 0.1, 0.13, -0.32, 0.3, -0.36, 0.36, -0.54 + reach);
    },
  },
};
