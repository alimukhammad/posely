import { load, save } from './storage';

export interface Settings {
  voice: boolean;
  voiceRate: number;
  mirror: boolean;
  showGhost: boolean;
}

export const DEFAULT_SETTINGS: Settings = { voice: true, voiceRate: 1.05, mirror: true, showGhost: true };

export function loadSettings(): Settings {
  return { ...DEFAULT_SETTINGS, ...load<Partial<Settings>>('settings', {}) };
}

export function saveSettings(s: Settings): void {
  save('settings', s);
}
