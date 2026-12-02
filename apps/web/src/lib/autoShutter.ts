/**
 * Auto photo: when the score stays at or above 95 for one second, take two
 * photos half a second apart. It does not fire again until the score drops
 * below 85 (the person has moved on) or the pose changes, so holding still
 * never produces an endless stream of photos.
 */
export interface AutoShotConfig {
  /** Score that counts as "essentially perfect". */
  threshold: number;
  /** How long the score must stay there before the first photo. */
  holdMs: number;
  /** Time between photos in the burst. */
  gapMs: number;
  /** Photos per burst. */
  shots: number;
  /** The shutter re-arms only after the score drops below this. */
  rearmBelow: number;
}

export const AUTO_SHOT: Readonly<AutoShotConfig> = { threshold: 95, holdMs: 1000, gapMs: 500, shots: 2, rearmBelow: 85 };

export interface ShutterEvent {
  /** 0–1 while the pose is being held before the first photo; null otherwise. */
  holdProgress: number | null;
  /** 1 or 2 when a photo should be taken on this frame. */
  fire: number | null;
  /** True on the frame the last photo of the burst is taken. */
  finished: boolean;
}

type Phase =
  | { kind: 'armed' }
  | { kind: 'holding'; since: number }
  | { kind: 'shooting'; taken: number; next: number }
  | { kind: 'done' };

export class AutoShutter {
  private phase: Phase = { kind: 'armed' };

  constructor(private readonly cfg: Readonly<AutoShotConfig> = AUTO_SHOT) {}

  reset(): void {
    this.phase = { kind: 'armed' };
  }

  get busy(): boolean {
    return this.phase.kind === 'shooting';
  }

  update(score: number | null, present: boolean, now: number): ShutterEvent {
    const c = this.cfg;
    const high = present && score !== null && score >= c.threshold;
    const p = this.phase;
    const none: ShutterEvent = { holdProgress: null, fire: null, finished: false };

    switch (p.kind) {
      case 'armed':
        if (!high) return none;
        this.phase = { kind: 'holding', since: now };
        return { ...none, holdProgress: 0 };
      case 'holding': {
        if (!high) {
          this.phase = { kind: 'armed' };
          return none;
        }
        const held = now - p.since;
        if (held < c.holdMs) return { ...none, holdProgress: held / c.holdMs };
        this.phase = c.shots > 1 ? { kind: 'shooting', taken: 1, next: now + c.gapMs } : { kind: 'done' };
        return { holdProgress: null, fire: 1, finished: c.shots === 1 };
      }
      case 'shooting': {
        // The burst finishes even if the score dips: the second photo is a backup for a blink.
        if (now < p.next) return none;
        const taken = p.taken + 1;
        const finished = taken >= c.shots;
        this.phase = finished ? { kind: 'done' } : { kind: 'shooting', taken, next: now + c.gapMs };
        return { holdProgress: null, fire: taken, finished };
      }
      case 'done':
        if (!present || score === null || score < c.rearmBelow) this.phase = { kind: 'armed' };
        return none;
    }
  }
}
