import { mix, type V3 } from "@/lib/fledge/math";

/**
 * Where we are looking from: always straight at the middle of whatever there is
 * to see, from as far off as in the film. What changes is where in the window
 * that is, and how big.
 */
export interface Camera {
  /** How many pixels there are to a step, on the plane the pictures are on. */
  unit: number;
  /** Where in the window the middle of that plane is. */
  x: number;
  y: number;
}

export const FAR = 3.4;
export const EYE: V3 = [0, 0, FAR];

export const between = (a: Camera, b: Camera, t: number): Camera => ({
  unit: mix(a.unit, b.unit, t),
  x: mix(a.x, b.x, t),
  y: mix(a.y, b.y, t),
});

/** A point in the window, as a point on that plane. */
export const onPlane = (
  { unit, x, y }: Camera,
  across: number,
  down: number,
): [number, number] => [(across - x) / unit, (y - down) / unit];

/** The same, the way the engine wants to be told. */
export const lens = ({ unit, x, y }: Camera, wide: number, tall: number) => ({
  eye: EYE,
  ahead: [0, 0, -1] as V3,
  fov: 2 * Math.atan(tall / 2 / unit / FAR),
  shift: [1 - x / (wide / 2), y / (tall / 2) - 1] as [number, number],
});
