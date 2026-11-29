import { dist, mid } from './geometry';
import { ghostToPoints, LANDMARK_COUNT } from './landmarks';
import type { Pt, ShotMode } from './types';

function midOf(p: readonly (Pt | null)[], a: number, b: number): Pt | null {
  const pa = p[a];
  const pb = p[b];
  return pa && pb ? mid(pa, pb) : null;
}

function torsoLength(p: readonly (Pt | null)[]): number | null {
  const s = midOf(p, 11, 12);
  const h = midOf(p, 23, 24);
  return s && h ? dist(s, h) : null;
}

function shoulderWidth(p: readonly (Pt | null)[]): number | null {
  const a = p[11];
  const b = p[12];
  return a && b ? dist(a, b) : null;
}

/**
 * Place the target skeleton over the user: anchor mid-hip (full body) or
 * mid-shoulder (half body, selfie), scale by torso length (shoulder width if
 * hips are not visible). No rotation, so leaning shows as a visible mismatch.
 * Returns pixel points in raw camera space, or null if it cannot be placed.
 */
export function alignGhost(
  ghost: Record<string, [number, number]>,
  user: readonly (Pt | null)[],
  mode: ShotMode,
): (Pt | null)[] | null {
  const g = ghostToPoints(ghost);

  let ga: Pt | null = null;
  let ua: Pt | null = null;
  if (mode === 'full') {
    ga = midOf(g, 23, 24);
    ua = midOf(user, 23, 24);
  }
  if (!ga || !ua) {
    ga = midOf(g, 11, 12);
    ua = midOf(user, 11, 12);
  }
  if (!ga || !ua) return null;

  let scale: number | null = null;
  const gt = torsoLength(g);
  const ut = torsoLength(user);
  if (mode !== 'selfie' && gt && ut) scale = ut / gt;
  if (scale === null) {
    const gs = shoulderWidth(g);
    const us = shoulderWidth(user);
    if (gs && us) scale = us / gs;
  }
  if (scale === null || !Number.isFinite(scale) || scale <= 0) return null;

  const out: (Pt | null)[] = new Array(LANDMARK_COUNT).fill(null);
  for (let i = 0; i < LANDMARK_COUNT; i++) {
    const p = g[i];
    if (p) out[i] = { x: ua.x + (p.x - ga.x) * scale, y: ua.y + (p.y - ga.y) * scale };
  }
  return out;
}

/** Mirror points horizontally for a mirrored (front camera) display. */
export function mirrorPoints(points: readonly (Pt | null)[], width: number): (Pt | null)[] {
  return points.map((p) => (p ? { x: width - p.x, y: p.y } : null));
}
