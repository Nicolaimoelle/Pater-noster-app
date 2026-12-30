import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReviewStatus } from '../data/prayers';
import { getRecordingManifestEntry } from '../data/recordings';
import type { SegmentId } from '../data/segments';
import {
  findActiveLineIndex,
  type PrayerSegmentLine,
  type RecordedLineTiming,
  type RecordingMetadata,
} from './recording-alignment';

export type SpeechSource = 'recording' | 'browser';

export interface SpeakRequest {
  prayerId: string;
  lang: string;
  lines: readonly PrayerSegmentLine[];
}

const metadataCache = new Map<string, Promise<RecordingMetadata>>();

function loadRecordingMetadata(prayerId: string): Promise<RecordingMetadata> {
  const cached = metadataCache.get(prayerId);
  if (cached) return cached;

  const req = fetch(`/audio/${encodeURIComponent(prayerId)}.json`).then(async (res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status} loading recording timings for ${prayerId}`);
    const data = (await res.json()) as RecordingMetadata;
    if (!data || !Array.isArray(data.lines) || data.lines.length === 0) {
      throw new Error(`Malformed recording timings for ${prayerId}`);
    }
    return data;
  });

  req.catch(() => {
    if (metadataCache.get(prayerId) === req) metadataCache.delete(prayerId);
  });
  metadataCache.set(prayerId, req);
  return req;
}

/**
 * Maps recorded segment timings onto the displayed lines in display order.
 * Falls back to positional matching if segments align 1-to-1.
 */
export function alignRecordedTimingsToSegments(
  segments: readonly SegmentId[],
  recorded: readonly RecordedLineTiming[],
): RecordedLineTiming[] {
  const bySegment = new Map<SegmentId, RecordedLineTiming>();
  for (const item of recorded) {
    bySegment.set(item.segment, item);
  }
  let prevEnd = 0;
  return segments.map((seg, idx) => {
    const match = bySegment.get(seg) ?? recorded[idx];
    if (!match) {
      return { segment: seg, start: prevEnd, end: prevEnd };
    }
    const start = Math.max(0, match.start);
    const end = Math.max(start, match.end);
    prevEnd = end;
    return { segment: seg, start, end };
  });
}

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
 * Plays prayer lines aloud when the user presses Listen.
 *
 * Prefers a prepared MP3 + character-aligned JSON timing file when listed in
 * `RECORDINGS_MANIFEST` (lazy-loaded on click: 0 bytes downloaded on page load,
 * 0 network probes for unrecorded languages), syncing the gold line highlight via
 * `requestAnimationFrame` + `timeupdate`. Falls back seamlessly to browser Web Speech.
 */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [source, setSource] = useState<SpeechSource | null>(null);
  const [recordingReview, setRecordingReview] = useState<ReviewStatus | null>(null);

  const run = useRef(0);
  const activeRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const updateActive = useCallback((next: number | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const cleanupAudio = useCallback(() => {
    if (rafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const audio = audioRef.current;
    if (audio) {
      audioRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      try {
        audio.load();
      } catch {
        // Ignore stubbed Audio implementations in non-browser environments.
      }
    }
  }, []);

  useEffect(() => {
    if (!supported) return () => cleanupAudio();
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load);
      window.speechSynthesis.cancel();
      cleanupAudio();
    };
  }, [supported, cleanupAudio]);

  const stop = useCallback(() => {
    run.current++;
    cleanupAudio();
    if (supported) window.speechSynthesis.cancel();
    updateActive(null);
    setSource(null);
    setRecordingReview(null);
  }, [supported, cleanupAudio, updateActive]);

  const speakBrowser = useCallback(
    (texts: readonly string[], lang: string, id: number, onDone?: () => void) => {
      if (!supported) {
        updateActive(null);
        setSource(null);
        setRecordingReview(null);
        return;
      }
      window.speechSynthesis.cancel();
      const voice = pickVoice(window.speechSynthesis.getVoices(), lang);
      setSource('browser');
      setRecordingReview(null);

      const say = (i: number) => {
        if (run.current !== id) return;
        if (i >= texts.length) {
          updateActive(null);
          setSource(null);
          setRecordingReview(null);
          onDone?.();
          return;
        }
        updateActive(i);
        const u = new SpeechSynthesisUtterance(texts[i]);
        u.lang = voice?.lang ?? lang;
        if (voice) u.voice = voice;
        u.rate = 0.82;
        u.onend = () => setTimeout(() => say(i + 1), 280);
        u.onerror = () => {
          if (run.current !== id) return;
          updateActive(null);
          setSource(null);
          setRecordingReview(null);
        };
        window.speechSynthesis.speak(u);
      };
      say(0);
    },
    [supported, updateActive],
  );

  const speak = useCallback(
    (req: SpeakRequest, onDone?: () => void) => {
      if (req.lines.length === 0) return;

      cleanupAudio();
      if (supported) window.speechSynthesis.cancel();
      const id = ++run.current;

      const texts = req.lines.map((l) => l.text);
      const segments = req.lines.map((l) => l.segment);
      const manifestEntry = getRecordingManifestEntry(req.prayerId);

      if (!manifestEntry || typeof Audio === 'undefined') {
        speakBrowser(texts, req.lang, id, onDone);
        return;
      }

      updateActive(0);
      setSource('recording');
      setRecordingReview(manifestEntry.review);

      const audio = new Audio(`/audio/${encodeURIComponent(req.prayerId)}.mp3`);
      audio.preload = 'auto';
      audioRef.current = audio;

      let alignedTimings: RecordedLineTiming[] | null = null;
      let fellBack = false;

      const fallbackOrReset = () => {
        if (fellBack || run.current !== id) return;
        fellBack = true;
        cleanupAudio();
        const canFallbackToBrowser =
          supported &&
          (window.speechSynthesis.getVoices().length === 0 ||
            Boolean(pickVoice(window.speechSynthesis.getVoices(), req.lang)));
        if (canFallbackToBrowser) {
          speakBrowser(texts, req.lang, id, onDone);
        } else {
          updateActive(null);
          setSource(null);
          setRecordingReview(null);
        }
      };

      const syncHighlight = () => {
        if (run.current !== id || audioRef.current !== audio || !alignedTimings) return;
        const next = findActiveLineIndex(alignedTimings, audio.currentTime);
        if (next !== null && next !== activeRef.current) {
          updateActive(next);
        }
      };

      const stopRaf = () => {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };

      const tick = () => {
        if (run.current !== id || audioRef.current !== audio) return;
        syncHighlight();
        if (!audio.paused && !audio.ended) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
        }
      };

      const startRaf = () => {
        stopRaf();
        if (run.current === id && audioRef.current === audio && !audio.paused && !audio.ended) {
          rafRef.current = window.requestAnimationFrame(tick);
        }
      };

      audio.addEventListener('timeupdate', syncHighlight);
      audio.addEventListener('play', startRaf);
      audio.addEventListener('playing', startRaf);
      audio.addEventListener('pause', stopRaf);
      audio.addEventListener('ended', () => {
        if (run.current !== id) return;
        cleanupAudio();
        updateActive(null);
        setSource(null);
        setRecordingReview(null);
        onDone?.();
      });
      audio.addEventListener('error', fallbackOrReset);

      // Start playback synchronously inside the user click gesture (required by iOS Safari)
      // while loading the ~600-byte timing JSON in parallel.
      loadRecordingMetadata(req.prayerId)
        .then((meta) => {
          if (run.current !== id || audioRef.current !== audio) return;
          setRecordingReview(meta.review === 'reviewed' ? 'reviewed' : 'needs-review');
          alignedTimings = alignRecordedTimingsToSegments(segments, meta.lines);
          syncHighlight();
          startRaf();
        })
        .catch(fallbackOrReset);

      try {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(fallbackOrReset);
        }
      } catch {
        fallbackOrReset();
      }
    },
    [supported, cleanupAudio, speakBrowser, updateActive],
  );

  const hasVoice = useCallback((lang: string) => Boolean(pickVoice(voices, lang)), [voices]);

  return {
    supported,
    speak,
    stop,
    active,
    source,
    recordingReview,
    hasVoice,
    voicesLoaded: voices.length > 0,
  };
}
