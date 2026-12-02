import { load, save } from './storage';

export interface Settings {
  voice: boolean;
  voiceRate: number;
  mirror: boolean;
  showGhost: boolean;
  /** Take 2 photos automatically when the score holds at 95+ for 1 second. */
  autoPhoto: boolean;
}

export const DEFAULT_SETTINGS: Settings = { voice: true, voiceRate: 1.05, mirror: true, showGhost: true, autoPhoto: true };

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...load<Partial<Settings>>('settings', {}) };
}

export function saveSettings(s: Settings): void {
  save('settings', s);
}
