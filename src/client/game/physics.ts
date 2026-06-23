export type Vector = {
  x: number;
  y: number;
};

export type Bounds = Vector & {
  width: number;
  height: number;
};

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

export const distance = (a: Vector, b: Vector) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
};

export const boxesOverlap = (a: Bounds, b: Bounds) =>
  Math.abs(a.x - b.x) * 2 < a.width + b.width &&
  Math.abs(a.y - b.y) * 2 < a.height + b.height;

export const angleTo = (from: Vector, to: Vector) =>
  Math.atan2(to.y - from.y, to.x - from.x);
