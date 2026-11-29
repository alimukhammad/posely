import type { Pt } from './types';

const RAD = 180 / Math.PI;

export const toDeg = (rad: number): number => rad * RAD;
export const toRad = (deg: number): number => deg / RAD;

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function mid(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Interior angle at b (between b→a and b→c), 0–180°. */
export function angleAt(a: Pt, b: Pt, c: Pt): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return 0;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n));
  return toDeg(Math.acos(cos));
}

/**
 * Signed limb direction in degrees, measured from straight down (0°).
 * Positive rotates toward the outside of the body on that side, so 90° is
 * straight out sideways, 180°/−180° straight up and −90° across the body.
 * Assumes raw (unmirrored) camera coordinates where the user's left is +x.
 */
export function limbDir(from: Pt, to: Pt, side: 'left' | 'right'): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const out = side === 'left' ? dx : -dx;
  return toDeg(Math.atan2(out, dy));
}

/** Tilt of the line between a user-left point and a user-right point; positive = left side lower. */
export function tilt(left: Pt, right: Pt): number {
  return toDeg(Math.atan2(left.y - right.y, Math.abs(left.x - right.x)));
}

/** Wrap a degree difference into (−180, 180]. */
export function wrapDeg(d: number): number {
  let r = ((d + 180) % 360 + 360) % 360 - 180;
  if (r === -180) r = 180;
  return r;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
