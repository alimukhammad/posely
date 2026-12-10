import type { Pose } from '@posely/pose-engine';
import { load, save } from './storage';

/** Free tries each Pro pose gets before the paywall (decided 2026-12-10). */
export const TRIES_PER_POSE = 3;

/** Pose id → tries used. Kept on this device only, like every other setting. */
export type TryLog = Record<string, number>;

const KEY = 'proTries';

export function loadTries(): TryLog {
  const raw = load<unknown>(KEY, {});
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: TryLog = {};
  for (const [id, n] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[id] = Math.floor(n);
  }
  return out;
}

export function saveTries(log: TryLog): void {
  save(KEY, log);
}

/** Tries left for a pose: Infinity for Free poses or Pro users. */
export function triesLeft(pose: Pose, log: TryLog, isPro: boolean): number {
  if (pose.tier !== 'pro' || isPro) return Infinity;
  return Math.max(0, TRIES_PER_POSE - (log[pose.id] ?? 0));
}

export function canOpen(pose: Pose, log: TryLog, isPro: boolean): boolean {
  return triesLeft(pose, log, isPro) > 0;
}

/** Records one try when a Pro pose's camera session starts. Free poses and Pro users don't count. */
export function recordTry(pose: Pose, log: TryLog, isPro: boolean): TryLog {
  if (pose.tier !== 'pro' || isPro) return log;
  return { ...log, [pose.id]: Math.min(TRIES_PER_POSE, (log[pose.id] ?? 0) + 1) };
}
