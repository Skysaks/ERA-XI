/**
 * Read-aloud play. The device's own voices, offline: nothing is sent anywhere.
 * Each call replaces what was being said, so the voice never lags behind the game.
 */
const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
const LOCALE: Record<string, string> = { fr: "fr-FR", en: "en-GB", es: "es-ES" };

export const voiceAvailable = (): boolean => synth() !== null;

export function speak(text: string, lang: string): void {
  const s = synth();
  if (!s || !text) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = LOCALE[lang] ?? lang;
  const voices = s.getVoices().filter((v) => v.lang.slice(0, 2) === lang);
  const local = voices.find((v) => v.localService) ?? voices[0];
  if (local) u.voice = local;
  u.rate = 1.05;
  s.speak(u);
}

export const hush = (): void => synth()?.cancel();
