import { describe, expect, it } from 'vitest';
import { ageFrom } from './age';

describe('ageFrom', () => {
  const now = new Date(2026, 10, 29); // 29 Nov 2026
  it('counts birthdays by month', () => {
    expect(ageFrom(2013, 11, now)).toBe(13);
    expect(ageFrom(2013, 12, now)).toBe(12);
    expect(ageFrom(2000, 1, now)).toBe(26);
  });
});
