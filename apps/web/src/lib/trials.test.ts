import type { Pose } from '@posely/pose-engine';
import { POSES } from '@posely/poses';
import { beforeEach, describe, expect, it } from 'vitest';
import { canOpen, loadTries, saveTries, TRIES_PER_POSE, triesLeft, recordTry, type TryLog } from './trials';

const pro = POSES.find((p) => p.tier === 'pro') as Pose;
const pro2 = POSES.find((p) => p.tier === 'pro' && p.id !== pro.id) as Pose;
const free = POSES.find((p) => p.tier === 'free') as Pose;

describe('Pro pose tries', () => {
  it('gives each Pro pose 3 tries, then blocks it', () => {
    let log: TryLog = {};
    expect(TRIES_PER_POSE).toBe(3);
    for (let i = 3; i > 0; i--) {
      expect(triesLeft(pro, log, false)).toBe(i);
      expect(canOpen(pro, log, false)).toBe(true);
      log = recordTry(pro, log, false);
    }
    expect(triesLeft(pro, log, false)).toBe(0);
    expect(canOpen(pro, log, false)).toBe(false);
  });

  it('counts each pose separately', () => {
    let log: TryLog = {};
    for (let i = 0; i < 3; i++) log = recordTry(pro, log, false);
    expect(canOpen(pro, log, false)).toBe(false);
    expect(triesLeft(pro2, log, false)).toBe(3);
  });

  it('never limits Free poses or Pro users', () => {
    let log: TryLog = {};
    for (let i = 0; i < 5; i++) log = recordTry(free, log, false);
    expect(log).toEqual({});
    expect(triesLeft(free, log, false)).toBe(Infinity);
    const used = { [pro.id]: 3 };
    expect(canOpen(pro, used, true)).toBe(true);
    expect(recordTry(pro, used, true)).toBe(used);
  });

  it('does not go past the limit', () => {
    expect(recordTry(pro, { [pro.id]: 3 }, false)[pro.id]).toBe(3);
  });
});

describe('try storage', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, String(v)),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
      key: (i: number) => [...m.keys()][i] ?? null,
      get length() {
        return m.size;
      },
    } as Storage;
  });

  it('round-trips and ignores bad data', () => {
    saveTries({ a: 2 });
    expect(loadTries()).toEqual({ a: 2 });
    localStorage.setItem('posely.proTries', JSON.stringify({ a: 'x', b: -1, c: 1.7 }));
    expect(loadTries()).toEqual({ c: 1 });
    localStorage.setItem('posely.proTries', '[1,2]');
    expect(loadTries()).toEqual({});
  });
});
