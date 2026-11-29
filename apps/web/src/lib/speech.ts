const supported = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Speak one cue, replacing anything still being said. Offline and on-device. */
export function speak(text: string, rate = 1.05): void {
  if (!supported()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  u.lang = 'en-US';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (supported()) window.speechSynthesis.cancel();
}

/** iOS Safari only allows speech after a user gesture: call from a click handler. */
export function primeSpeech(): void {
  if (!supported()) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
