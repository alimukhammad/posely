import { load, save } from './storage';

export const MIN_AGE = 13;
const RETRY_BLOCK_MS = 24 * 60 * 60 * 1000;

/** Age in whole years from birth year and month (1–12), as of `now`. */
export function ageFrom(year: number, month: number, now: Date): number {
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month) age -= 1;
  return age;
}

export type AgeGate = { ok: true } | { blockedUntil: number };

/** Only a 13+ boolean (or a retry block) is stored — never the birth date. */
export function readAgeGate(now = Date.now()): 'ok' | 'blocked' | 'unknown' {
  const g = load<AgeGate | null>('age', null);
  if (!g) return 'unknown';
  if ('ok' in g) return 'ok';
  return g.blockedUntil > now ? 'blocked' : 'unknown';
}

export function recordAge(year: number, month: number, now = new Date()): boolean {
  const ok = ageFrom(year, month, now) >= MIN_AGE;
  save('age', ok ? { ok: true } : { blockedUntil: now.getTime() + RETRY_BLOCK_MS });
  return ok;
}
