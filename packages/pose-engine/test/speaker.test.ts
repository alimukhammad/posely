import { describe, expect, it } from 'vitest';
import { CueSpeaker } from '../src';

describe('CueSpeaker', () => {
  it('speaks at most every 2.5 s and never repeats a cue within 6 s', () => {
    const s = new CueSpeaker();
    expect(s.next(null, 0)).toBeNull();
    expect(s.next('A', 0)).toBe('A');
    expect(s.next('B', 1000)).toBeNull();
    expect(s.next('B', 2600)).toBe('B');
    expect(s.next('B', 5200)).toBeNull();
    expect(s.next('B', 8700)).toBe('B');
    expect(s.next('Hold it', 9000, true)).toBe('Hold it');
    expect(s.next('Hold it', 9500, true)).toBeNull();
    s.reset();
    expect(s.next('A', 0)).toBe('A');
  });
});
