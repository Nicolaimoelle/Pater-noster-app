import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReviewStatus } from '../data/prayers';
import { getRecordingManifestEntry } from '../data/recordings';
import type { SegmentId } from '../data/segments';
import {
  findActiveLineIndex,
  type PrayerSegmentLine,
  type RecordedLineTiming,
  type RecordingKind,
  type RecordingMetadata,
} from './recording-alignment';
import type { UserVoiceRecording } from './user-recordings';

export type SpeechSource = 'user-recording' | 'recording' | 'browser';

export interface SpeakRequest {
  prayerId: string;
  lang: string;
  lines: readonly PrayerSegmentLine[];
  userRecording?: UserVoiceRecording | null;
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
 * Plays prayer lines aloud when the user presses Listen or Device voice.
 *
 * Priority order:
 * 1. User's own human voice saved locally in IndexedDB (`pn.human-audio.v1`).
 * 2. Bundled human or studio MP3 + timing JSON listed in `RECORDINGS_MANIFEST`
 *    (lazy-loaded on click: 0 bytes downloaded on page load, 0 network probes).
 * 3. Device's built-in Web Speech (`window.speechSynthesis`).
 */
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [source, setSource] = useState<SpeechSource | null>(null);
  const [recordingReview, setRecordingReview] = useState<ReviewStatus | null>(null);
  const [recordingKind, setRecordingKind] = useState<RecordingKind | null>(null);
  const [recordingSpeaker, setRecordingSpeaker] = useState<string | null>(null);
  const [recordingLicense, setRecordingLicense] = useState<string | null>(null);

  const run = useRef(0);
  const activeRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const updateActive = useCallback((next: number | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);

  const resetPlaybackMeta = useCallback(() => {
    setSource(null);
    setRecordingReview(null);
    setRecordingKind(null);
    setRecordingSpeaker(null);
    setRecordingLicense(null);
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
    if (objectUrlRef.current && typeof URL !== 'undefined') {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!supported) return () => cleanupAudio();
    const load = () => setVoices(window.speechSynthesis.getVoices());
    let idleId: number | null = null;
    let timerId: number | null = null;
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(load, { timeout: 1200 });
    } else {
      timerId = globalThis.setTimeout(load, 250) as unknown as number;
    }
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      if (idleId !== null && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      if (timerId !== null) globalThis.clearTimeout(timerId);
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
    resetPlaybackMeta();
  }, [supported, cleanupAudio, updateActive, resetPlaybackMeta]);

  const speakBrowser = useCallback(
    (texts: readonly string[], lang: string, id: number, onDone?: () => void) => {
      if (!supported) {
        updateActive(null);
        resetPlaybackMeta();
        return;
      }
      window.speechSynthesis.cancel();
      const voice = pickVoice(window.speechSynthesis.getVoices(), lang);
      setSource('browser');
      setRecordingReview(null);
      setRecordingKind(null);
      setRecordingSpeaker(null);
      setRecordingLicense(null);

      const say = (i: number) => {
        if (run.current !== id) return;
        if (i >= texts.length) {
          updateActive(null);
          resetPlaybackMeta();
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
          resetPlaybackMeta();
        };
        window.speechSynthesis.speak(u);
      };
      say(0);
    },
    [supported, updateActive, resetPlaybackMeta],
  );

  const playHtmlAudio = useCallback(
    (opts: {
      id: number;
      src: string;
      initialTimings: RecordedLineTiming[] | null;
      loadTimings?: Promise<RecordingMetadata>;
      segments: readonly SegmentId[];
      texts: readonly string[];
      lang: string;
      allowFallbackToBrowser: boolean;
      onDone?: () => void;
    }) => {
      const { id, src, segments, texts, lang, allowFallbackToBrowser, onDone } = opts;
      const audio = new Audio(src);
      audio.preload = 'auto';
      audioRef.current = audio;

      let alignedTimings: RecordedLineTiming[] | null = opts.initialTimings;
      let fellBack = false;

      const fallbackOrReset = () => {
        if (fellBack || run.current !== id) return;
        fellBack = true;
        cleanupAudio();
        const canFallbackToBrowser =
          allowFallbackToBrowser &&
          supported &&
          (window.speechSynthesis.getVoices().length === 0 ||
            Boolean(pickVoice(window.speechSynthesis.getVoices(), lang)));
        if (canFallbackToBrowser) {
          speakBrowser(texts, lang, id, onDone);
        } else {
          updateActive(null);
          resetPlaybackMeta();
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
        resetPlaybackMeta();
        onDone?.();
      });
      audio.addEventListener('error', fallbackOrReset);

      if (opts.loadTimings) {
        opts.loadTimings
          .then((meta) => {
            if (run.current !== id || audioRef.current !== audio) return;
            setRecordingReview(meta.review === 'reviewed' ? 'reviewed' : 'needs-review');
            setRecordingKind(meta.kind === 'human' ? 'human' : 'ai');
            if (meta.speaker) setRecordingSpeaker(meta.speaker);
            if (meta.license) setRecordingLicense(meta.license);
            alignedTimings = alignRecordedTimingsToSegments(segments, meta.lines);
            syncHighlight();
            startRaf();
          })
          .catch(fallbackOrReset);
      }

      try {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(fallbackOrReset);
        }
      } catch {
        fallbackOrReset();
      }
    },
    [supported, cleanupAudio, speakBrowser, updateActive, resetPlaybackMeta],
  );

  const speak = useCallback(
    (req: SpeakRequest, onDone?: () => void) => {
      if (req.lines.length === 0) return;

      cleanupAudio();
      if (supported) window.speechSynthesis.cancel();
      const id = ++run.current;

      const texts = req.lines.map((l) => l.text);
      const segments = req.lines.map((l) => l.segment);

      // 1. User's own locally recorded human voice (`pn.human-audio.v1`).
      if (req.userRecording && typeof Audio !== 'undefined' && typeof URL !== 'undefined') {
        const blobUrl = URL.createObjectURL(req.userRecording.blob);
        objectUrlRef.current = blobUrl;
        updateActive(0);
        setSource('user-recording');
        setRecordingReview('reviewed');
        setRecordingKind('human');
        setRecordingSpeaker(null);
        setRecordingLicense(null);
        playHtmlAudio({
          id,
          src: blobUrl,
          initialTimings: alignRecordedTimingsToSegments(segments, req.userRecording.lines),
          segments,
          texts,
          lang: req.lang,
          allowFallbackToBrowser: false,
          onDone,
        });
        return;
      }

      // 2. Bundled human or studio MP3 recording in `RECORDINGS_MANIFEST`.
      const manifestEntry = getRecordingManifestEntry(req.prayerId);
      if (manifestEntry && typeof Audio !== 'undefined') {
        updateActive(0);
        setSource('recording');
        setRecordingReview(manifestEntry.review);
        setRecordingKind(manifestEntry.kind === 'human' ? 'human' : 'ai');
        setRecordingSpeaker(manifestEntry.speaker ?? null);
        setRecordingLicense(manifestEntry.license ?? null);
        playHtmlAudio({
          id,
          src: `/audio/${encodeURIComponent(req.prayerId)}.mp3`,
          initialTimings: null,
          loadTimings: loadRecordingMetadata(req.prayerId),
          segments,
          texts,
          lang: req.lang,
          allowFallbackToBrowser: true,
          onDone,
        });
        return;
      }

      // 3. Honest fallback: browser Web Speech (`Device voice`).
      speakBrowser(texts, req.lang, id, onDone);
    },
    [supported, cleanupAudio, playHtmlAudio, speakBrowser, updateActive],
  );

  const hasVoice = useCallback((lang: string) => Boolean(pickVoice(voices, lang)), [voices]);

  return {
    supported,
    speak,
    stop,
    active,
    source,
    recordingReview,
    recordingKind,
    recordingSpeaker,
    recordingLicense,
    hasVoice,
    voicesLoaded: voices.length > 0,
  };
}

export type EchoSpeed = 0.75 | 1;

export interface SingleLineEchoRequest {
  prayerId: string;
  lang: string;
  lineIndex: number;
  text: string;
  allSegments: readonly SegmentId[];
  speed: EchoSpeed;
  userRecording?: UserVoiceRecording | null;
}

export function applyPitchPreservingRate(
  audio: HTMLAudioElement & { mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean },
  speed: EchoSpeed,
): void {
  audio.playbackRate = speed;
  audio.preservesPitch = true;
  if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = true;
  if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
}

/**
 * Plays a single prayer petition `[line.start .. line.end]` with `0.75× Slow`
 * or `1.0× Normal` pitch-preserved speed, pausing automatically at `line.end`
 * (or falling back to single-line Web Speech when no recording exists).
 */
export function useSingleLineEcho() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);

  const runRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioSrcKeyRef = useRef<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const disposeAudio = useCallback(() => {
    clearTimers();
    const audio = audioRef.current;
    if (audio) {
      audioRef.current = null;
      audioSrcKeyRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      try {
        audio.load();
      } catch {
        // Ignore stubbed Audio implementations.
      }
    }
    if (objectUrlRef.current && typeof URL !== 'undefined') {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, [clearTimers]);

  const stopEcho = useCallback(() => {
    runRef.current++;
    clearTimers();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (supported) {
      window.speechSynthesis.cancel();
    }
    setActiveLineIndex(null);
  }, [supported, clearTimers]);

  useEffect(() => {
    return () => {
      runRef.current++;
      if (supported) window.speechSynthesis.cancel();
      disposeAudio();
    };
  }, [supported, disposeAudio]);

  const speakSingleLineBrowser = useCallback(
    (req: SingleLineEchoRequest, id: number, onDone?: () => void) => {
      if (!supported) {
        setActiveLineIndex(null);
        return;
      }
      window.speechSynthesis.cancel();
      const voice = pickVoice(window.speechSynthesis.getVoices(), req.lang);
      const u = new SpeechSynthesisUtterance(req.text);
      u.lang = voice?.lang ?? req.lang;
      if (voice) u.voice = voice;
      u.rate = req.speed === 0.75 ? 0.62 : 0.84;
      u.onend = () => {
        if (runRef.current !== id) return;
        setActiveLineIndex(null);
        onDone?.();
      };
      u.onerror = () => {
        if (runRef.current !== id) return;
        setActiveLineIndex(null);
      };
      window.speechSynthesis.speak(u);
    },
    [supported],
  );

  const echoLine = useCallback(
    (req: SingleLineEchoRequest, onDone?: () => void) => {
      clearTimers();
      if (supported) window.speechSynthesis.cancel();
      const id = ++runRef.current;
      setActiveLineIndex(req.lineIndex);

      const playSegmentSlice = (src: string, srcKey: string, timing: RecordedLineTiming, allowFallback: boolean) => {
        if (runRef.current !== id) return;
        if (timing.end - timing.start < 0.04) {
          if (allowFallback) speakSingleLineBrowser(req, id, onDone);
          else setActiveLineIndex(null);
          return;
        }

        let audio = audioRef.current;
        if (!audio || audioSrcKeyRef.current !== srcKey) {
          disposeAudio();
          audio = new Audio(src);
          audio.preload = 'auto';
          audioRef.current = audio;
          audioSrcKeyRef.current = srcKey;
        } else {
          audio.pause();
        }

        const el = audio;
        let finished = false;

        const finishSlice = () => {
          if (finished || runRef.current !== id) return;
          finished = true;
          clearTimers();
          el.removeEventListener('timeupdate', checkStop);
          el.removeEventListener('ended', finishSlice);
          el.pause();
          setActiveLineIndex(null);
          onDone?.();
        };

        const fallback = () => {
          if (finished || runRef.current !== id) return;
          finished = true;
          clearTimers();
          el.removeEventListener('timeupdate', checkStop);
          el.removeEventListener('ended', finishSlice);
          if (allowFallback) {
            speakSingleLineBrowser(req, id, onDone);
          } else {
            setActiveLineIndex(null);
          }
        };

        const checkStop = () => {
          if (runRef.current !== id || finished) return;
          if (el.currentTime >= timing.end - 0.015) {
            finishSlice();
          }
        };

        const tick = () => {
          if (runRef.current !== id || finished) return;
          if (el.currentTime >= timing.end - 0.015 || el.ended) {
            finishSlice();
            return;
          }
          if (!el.paused) {
            rafRef.current = window.requestAnimationFrame(tick);
          }
        };

        const beginPlayback = () => {
          if (runRef.current !== id || finished) return;
          try {
            applyPitchPreservingRate(el, req.speed);
            el.currentTime = Math.max(0, timing.start);
          } catch {
            fallback();
            return;
          }

          el.addEventListener('timeupdate', checkStop);
          el.addEventListener('ended', finishSlice);

          const expectedMs = Math.ceil(((timing.end - timing.start) / req.speed) * 1000) + 280;
          timerRef.current = window.setTimeout(finishSlice, expectedMs);

          try {
            const p = el.play();
            if (p && typeof p.then === 'function') {
              p.then(() => {
                if (runRef.current !== id || finished) return;
                applyPitchPreservingRate(el, req.speed);
                rafRef.current = window.requestAnimationFrame(tick);
              }).catch(fallback);
            } else {
              rafRef.current = window.requestAnimationFrame(tick);
            }
          } catch {
            fallback();
          }
        };

        if (el.readyState >= 1) {
          beginPlayback();
        } else {
          const onLoaded = () => {
            el.removeEventListener('loadedmetadata', onLoaded);
            el.removeEventListener('error', onErr);
            beginPlayback();
          };
          const onErr = () => {
            el.removeEventListener('loadedmetadata', onLoaded);
            el.removeEventListener('error', onErr);
            fallback();
          };
          el.addEventListener('loadedmetadata', onLoaded);
          el.addEventListener('error', onErr);
          el.load();
        }
      };

      // 1. User's locally recorded human voice
      if (req.userRecording && typeof Audio !== 'undefined' && typeof URL !== 'undefined') {
        const aligned = alignRecordedTimingsToSegments(req.allSegments, req.userRecording.lines);
        const timing = aligned[req.lineIndex];
        if (timing) {
          const srcKey = `user:${req.prayerId}:${req.userRecording.createdAt}`;
          let blobUrl = objectUrlRef.current;
          if (!blobUrl || audioSrcKeyRef.current !== srcKey) {
            disposeAudio();
            blobUrl = URL.createObjectURL(req.userRecording.blob);
            objectUrlRef.current = blobUrl;
          }
          playSegmentSlice(blobUrl, srcKey, timing, false);
          return;
        }
      }

      // 2. Bundled human / studio recording in `RECORDINGS_MANIFEST`
      const manifestEntry = getRecordingManifestEntry(req.prayerId);
      if (manifestEntry && typeof Audio !== 'undefined') {
        loadRecordingMetadata(req.prayerId)
          .then((meta) => {
            if (runRef.current !== id) return;
            const aligned = alignRecordedTimingsToSegments(req.allSegments, meta.lines);
            const timing = aligned[req.lineIndex];
            if (!timing) {
              speakSingleLineBrowser(req, id, onDone);
              return;
            }
            playSegmentSlice(
              `/audio/${encodeURIComponent(req.prayerId)}.mp3`,
              `manifest:${req.prayerId}`,
              timing,
              true,
            );
          })
          .catch(() => {
            if (runRef.current === id) speakSingleLineBrowser(req, id, onDone);
          });
        return;
      }

      // 3. Fallback: single-line Web Speech
      speakSingleLineBrowser(req, id, onDone);
    },
    [supported, clearTimers, disposeAudio, speakSingleLineBrowser],
  );

  return {
    activeLineIndex,
    echoLine,
    stopEcho,
  };
}

