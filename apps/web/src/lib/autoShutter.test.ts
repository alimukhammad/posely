import { describe, expect, it } from 'vitest';
import { AUTO_SHOT, AutoShutter } from './autoShutter';
import { photoName } from './photo';

/** Feeds a score at 30 fps from `from` ms for `ms` milliseconds; returns every event. */
function run(s: AutoShutter, score: number | null, from: number, ms: number, present = true) {
  const out = [];
  for (let t = from; t < from + ms; t += 33) out.push({ t, ...s.update(score, present, t) });
  return out;
}
const fires = (evs: { fire: number | null; t: number }[]) => evs.filter((e) => e.fire !== null);

describe('AutoShutter (auto photo at 95+)', () => {
  it('takes two photos half a second apart after holding 95+ for one second', () => {
    const s = new AutoShutter();
    const evs = run(s, 97, 0, 2500);
    const shots = fires(evs);
    expect(shots.map((e) => e.fire)).toEqual([1, 2]);
    expect(shots[0]!.t).toBeGreaterThanOrEqual(AUTO_SHOT.holdMs);
    expect(shots[0]!.t).toBeLessThan(AUTO_SHOT.holdMs + 40);
    expect(shots[1]!.t - shots[0]!.t).toBeGreaterThanOrEqual(AUTO_SHOT.gapMs);
    expect(shots[1]!.t - shots[0]!.t).toBeLessThan(AUTO_SHOT.gapMs + 40);
    expect(evs.find((e) => e.fire === 2)!.finished).toBe(true);
  });

  it('reports hold progress from 0 up to 1 before the first photo', () => {
    const s = new AutoShutter();
    const evs = run(s, 96, 0, 1000);
    const prog = evs.map((e) => e.holdProgress).filter((p): p is number => p !== null);
    expect(prog[0]).toBe(0);
    expect(prog.at(-1)!).toBeGreaterThan(0.9);
    expect([...prog].sort((a, b) => a - b)).toEqual(prog);
  });

  it('never fires below 95, and a dip during the hold restarts the second', () => {
    const s = new AutoShutter();
    expect(fires(run(s, 94, 0, 5000))).toEqual([]);
    run(s, 98, 5000, 800);
    run(s, 90, 5800, 100); // dip
    const after = run(s, 98, 5900, 900);
    expect(fires(after)).toEqual([]); // only 900 ms since the dip
    expect(fires(run(s, 98, 6800, 200)).map((e) => e.fire)).toEqual([1]);
  });

  it('does not fire again while the pose is held, only after the score drops below 85', () => {
    const s = new AutoShutter();
    expect(fires(run(s, 99, 0, 2000))).toHaveLength(2);
    expect(fires(run(s, 99, 2000, 10_000))).toEqual([]); // still holding: no more photos
    run(s, 88, 12_000, 1000); // between 85 and 95: still not re-armed
    expect(fires(run(s, 99, 13_000, 2000))).toEqual([]);
    run(s, 70, 15_000, 200); // moved away
    expect(fires(run(s, 99, 15_200, 2000))).toHaveLength(2);
  });

  it('needs a person in view, and re-arms when they leave or the pose changes', () => {
    const s = new AutoShutter();
    expect(fires(run(s, 99, 0, 2000, false))).toEqual([]);
    run(s, 99, 2000, 2000);
    run(s, null, 4000, 100, false); // left the frame
    expect(fires(run(s, 99, 4100, 2000))).toHaveLength(2);
    s.reset();
    expect(fires(run(s, 99, 6100, 2000))).toHaveLength(2);
  });

  it('finishes the burst even if the score dips between the two photos', () => {
    const s = new AutoShutter();
    expect(fires(run(s, 99, 0, 1050)).map((e) => e.fire)).toEqual([1]);
    expect(s.busy).toBe(true);
    expect(fires(run(s, 60, 1050, 600)).map((e) => e.fire)).toEqual([2]);
    expect(s.busy).toBe(false);
  });
});

describe('photoName', () => {
  it('names photos by pose, local date and time, and shot number', () => {
    const d = new Date(2026, 11, 2, 16, 5, 9);
    expect(photoName('casual-hand-on-hip', d, 1)).toBe('posely-casual-hand-on-hip-20261202-160509-1.jpg');
    expect(photoName('../weird id!', d, 2)).toBe('posely-weirdid-20261202-160509-2.jpg');
    expect(photoName('', d, 1)).toBe('posely-pose-20261202-160509-1.jpg');
  });
});

describe('AutoShutter config', () => {
  it('can take a single photo per burst', () => {
    const s = new AutoShutter({ ...AUTO_SHOT, shots: 1 });
    const evs = run(s, 99, 0, 3000);
    expect(fires(evs).map((e) => e.fire)).toEqual([1]);
    expect(evs.find((e) => e.fire === 1)!.finished).toBe(true);
  });
});

describe('Save to Photos (share sheet on phones)', () => {
  const okNav = { canShare: () => true, share: async () => undefined };
  it('is offered only on touch devices whose share sheet accepts image files', async () => {
    const { canShareToPhotos } = await import('./photo');
    expect(canShareToPhotos(okNav, true)).toBe(true);
    expect(canShareToPhotos(okNav, false)).toBe(false); // computers keep automatic downloads
    expect(canShareToPhotos({ canShare: () => false, share: okNav.share }, true)).toBe(false);
    expect(canShareToPhotos({ share: okNav.share }, true)).toBe(false);
    expect(canShareToPhotos({ canShare: () => { throw new Error('x'); }, share: okNav.share }, true)).toBe(false);
    expect(canShareToPhotos(undefined, true)).toBe(false);
  });

  it('shares both photos, and tells a closed sheet apart from a failure', async () => {
    const { sharePhotos } = await import('./photo');
    const files = [new File(['a'], '1.jpg', { type: 'image/jpeg' }), new File(['b'], '2.jpg', { type: 'image/jpeg' })];
    let got: ShareData | undefined;
    expect(await sharePhotos(files, { share: async (d) => void (got = d) })).toBe('shared');
    expect(got?.files).toHaveLength(2);
    const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
    expect(await sharePhotos(files, { share: async () => Promise.reject(abort) })).toBe('cancelled');
    expect(await sharePhotos(files, { share: async () => Promise.reject(new Error('nope')) })).toBe('failed');
    expect(await sharePhotos(files, {})).toBe('failed');
  });
});
