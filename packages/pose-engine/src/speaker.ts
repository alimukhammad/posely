export const VOICE_MIN_GAP_MS = 2500;
export const VOICE_REPEAT_GAP_MS = 6000;

/**
 * Decides when a cue may be spoken: at most one cue every 2.5 s, and never the
 * same cue twice within 6 s. Pure scheduling, no audio.
 */
export class CueSpeaker {
  private lastAt = Number.NEGATIVE_INFINITY;
  private lastText: string | null = null;

  constructor(
    private readonly minGapMs = VOICE_MIN_GAP_MS,
    private readonly repeatGapMs = VOICE_REPEAT_GAP_MS,
  ) {}

  /** Returns the text to speak now, or null. `priority` skips the 2.5 s gap (not the repeat rule). */
  next(text: string | null, tMs: number, priority = false): string | null {
    if (!text) return null;
    if (!priority && tMs - this.lastAt < this.minGapMs) return null;
    if (text === this.lastText && tMs - this.lastAt < this.repeatGapMs) return null;
    this.lastAt = tMs;
    this.lastText = text;
    return text;
  }

  reset(): void {
    this.lastAt = Number.NEGATIVE_INFINITY;
    this.lastText = null;
  }
}
