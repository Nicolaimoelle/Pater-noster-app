import { useCallback, useEffect, useRef, useState } from 'react';

/** Pick the closest installed voice for a BCP 47 tag ("es-419" → any "es-*"). */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | undefined {
  const want = lang.toLowerCase();
  const base = want.split('-')[0];
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-');
  const pool = voices.filter((v) => norm(v) === want || norm(v).split('-')[0] === base);
  // Tagalog voices are often listed as "fil" or "tl".
  if (!pool.length && (base === 'fil' || base === 'tl')) {
    pool.push(...voices.filter((v) => /^(fil|tl)/.test(norm(v))));
  }
  return (
    pool.find((v) => norm(v) === want && !v.localService) ??
    pool.find((v) => norm(v) === want) ??
    pool.find((v) => !v.localService) ??
    pool[0]
  );
}

/**
 * Reads prayer lines aloud with the device's own voices, one line at a time,
 * so the current line can be highlighted. Nothing plays until `speak` is called.
 */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const run = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const stop = useCallback(() => {
    run.current++;
    if (supported) window.speechSynthesis.cancel();
    setActive(null);
  }, [supported]);

  const speak = useCallback(
    (lines: string[], lang: string, onDone?: () => void) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const id = ++run.current;
      const voice = pickVoice(window.speechSynthesis.getVoices(), lang);
      const say = (i: number) => {
        if (run.current !== id) return;
        if (i >= lines.length) {
          setActive(null);
          onDone?.();
          return;
        }
        setActive(i);
        const u = new SpeechSynthesisUtterance(lines[i]);
        u.lang = voice?.lang ?? lang;
        if (voice) u.voice = voice;
        u.rate = 0.82;
        u.onend = () => setTimeout(() => say(i + 1), 280);
        u.onerror = () => run.current === id && setActive(null);
        window.speechSynthesis.speak(u);
      };
      say(0);
    },
    [supported],
  );

  const hasVoice = useCallback((lang: string) => Boolean(pickVoice(voices, lang)), [voices]);

  return { supported, speak, stop, active, hasVoice, voicesLoaded: voices.length > 0 };
}
