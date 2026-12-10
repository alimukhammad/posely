import { toRad } from './geometry';
import type { Pt } from './types';

/**
 * Parameters for a 2D stick figure facing the camera (user's left = +x, y down).
 * Limb directions use the same convention as `limbDir`: 0° = straight down,
 * positive = toward the outside of the body, ±180° = straight up.
 */
export interface SkeletonParams {
  lean?: number;
  shoulderTilt?: number;
  hipTilt?: number;
  headTilt?: number;
  /** Nose offset from the ear midpoint, ×100 of ear distance (+ = toward user's left). */
  headTurn?: number;
  /** Nose drop below the ear line, ×100 of ear distance. */
  chinDrop?: number;
  leftUpperArm?: number;
  leftForearm?: number;
  rightUpperArm?: number;
  rightForearm?: number;
  leftThigh?: number;
  leftShin?: number;
  rightThigh?: number;
  rightShin?: number;
  /** Apparent upper-arm length (foreshortening when the elbow points at the camera), default 1. */
  leftUpperArmScale?: number;
  rightUpperArmScale?: number;
  /** Apparent thigh length (foreshortening when sitting), default 1. */
  leftThighScale?: number;
  rightThighScale?: number;
}

/** Body proportions in torso lengths (mid-shoulder to mid-hip = 1). */
export const PROPORTIONS = {
  shoulderWidth: 0.8,
  hipWidth: 0.5,
  upperArm: 0.6,
  forearm: 0.55,
  thigh: 0.9,
  shin: 0.85,
  headUp: 0.45,
  earDist: 0.28,
} as const;

const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });

function limb(side: 'left' | 'right', dirDeg: number, len: number): Pt {
  const r = toRad(dirDeg);
  const s = side === 'left' ? 1 : -1;
  return { x: s * Math.sin(r) * len, y: Math.cos(r) * len };
}

function across(tiltDeg: number, half: number): Pt {
  const r = toRad(tiltDeg);
  return { x: Math.cos(r) * half, y: Math.sin(r) * half };
}

/** Forward kinematics: returns the 17 body landmarks keyed by MediaPipe index. */
export function buildSkeleton(p: SkeletonParams = {}): Record<number, Pt> {
  const P = PROPORTIONS;
  const lean = toRad(p.lean ?? 0);
  const midHip: Pt = { x: 0, y: 0 };
  const midS: Pt = { x: Math.sin(lean), y: -Math.cos(lean) };

  const sh = across(p.shoulderTilt ?? 0, P.shoulderWidth / 2);
  const hp = across(p.hipTilt ?? 0, P.hipWidth / 2);
  const lS = add(midS, sh);
  const rS = add(midS, { x: -sh.x, y: -sh.y });
  const lH = add(midHip, hp);
  const rH = add(midHip, { x: -hp.x, y: -hp.y });

  const lE = add(lS, limb('left', p.leftUpperArm ?? 10, P.upperArm * (p.leftUpperArmScale ?? 1)));
  const lW = add(lE, limb('left', p.leftForearm ?? 5, P.forearm));
  const rE = add(rS, limb('right', p.rightUpperArm ?? 10, P.upperArm * (p.rightUpperArmScale ?? 1)));
  const rW = add(rE, limb('right', p.rightForearm ?? 5, P.forearm));

  const lK = add(lH, limb('left', p.leftThigh ?? 4, P.thigh * (p.leftThighScale ?? 1)));
  const lA = add(lK, limb('left', p.leftShin ?? 0, P.shin));
  const rK = add(rH, limb('right', p.rightThigh ?? 4, P.thigh * (p.rightThighScale ?? 1)));
  const rA = add(rK, limb('right', p.rightShin ?? 0, P.shin));

  const head = add(midS, { x: 0, y: -P.headUp });
  const ear = across(p.headTilt ?? 0, P.earDist / 2);
  const lEar = add(head, ear);
  const rEar = add(head, { x: -ear.x, y: -ear.y });
  const nose: Pt = {
    x: head.x + ((p.headTurn ?? 0) / 100) * P.earDist,
    y: head.y + ((p.chinDrop ?? 25) / 100) * P.earDist,
  };
  const lEye = add(nose, { x: 0.07, y: -0.07 });
  const rEye = add(nose, { x: -0.07, y: -0.07 });

  return {
    0: nose, 2: lEye, 5: rEye, 7: lEar, 8: rEar,
    11: lS, 12: rS, 13: lE, 14: rE, 15: lW, 16: rW,
    23: lH, 24: rH, 25: lK, 26: rK, 27: lA, 28: rA,
  };
}

/**
 * Normalize a set of points into a [margin, 1 − margin] box with one uniform
 * scale (x and y share units), centered. Returns a ghost record.
 */
export function normalizeGhost(
  pts: Record<number, Pt>,
  keep?: readonly number[],
  margin = 0.06,
): Record<string, [number, number]> {
  const ids = (keep ?? Object.keys(pts).map(Number)).filter((i) => pts[i]);
  const xs = ids.map((i) => (pts[i] as Pt).x);
  const ys = ids.map((i) => (pts[i] as Pt).y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const s = (1 - 2 * margin) / span;
  const ox = (1 - (maxX - minX) * s) / 2;
  const oy = (1 - (maxY - minY) * s) / 2;
  const out: Record<string, [number, number]> = {};
  for (const i of ids) {
    const p = pts[i] as Pt;
    out[String(i)] = [round4(ox + (p.x - minX) * s), round4(oy + (p.y - minY) * s)];
  }
  return out;
}

const round4 = (v: number): number => Math.round(v * 10000) / 10000;

/** Turn a ghost record into MediaPipe-style landmarks (all fully visible). */
export function ghostToLandmarks(
  ghost: Record<string, [number, number]>,
): { x: number; y: number; z: number; visibility: number }[] {
  const out = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  for (const [k, [x, y]] of Object.entries(ghost)) out[Number(k)] = { x, y, z: 0, visibility: 0.99 };
  return out;
}
