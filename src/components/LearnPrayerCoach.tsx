import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { flagEmoji } from '../data/nations';
import type { PrayerText } from '../data/prayers';
import { SEGMENTS, type SegmentId } from '../data/segments';
import {
  buildLearningPathways,
  buildMemoryVeilTokens,
  getPrayerProgress,
  nextTaskForPrayer,
  useLearningJourney,
  type LearningTaskId,
} from '../lib/learning-journey';
import { getSpeakingGuideLine, hasNonLatinScript } from '../lib/pronunciation';
import {
  evaluateRecitation,
  type LineMatchScore,
  type RecitationEvaluationResult,
  type SingingCadenceStats,
} from '../lib/recitation-matcher';
import { useSingleLineEcho, type EchoSpeed } from '../lib/speech';
import { pickSupportedRecordingMimeType, type UserVoiceRecording } from '../lib/user-recordings';

export interface LearnPrayerCoachProps {
  prayer: PrayerText;
  countryA2: string;
  countryName: string;
  homeCountryA2?: string;
  userRecording: UserVoiceRecording | null;
  onSelectNation: (a2: string) => void;
  onPrayAmen?: () => void;
}

interface VerificationDisplay extends RecitationEvaluationResult {
  engine: 'elevenlabs-scribe-v3' | 'device';
  transcript?: string;
}

interface MinimalSpeechRecognitionEvent {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface MinimalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: MinimalSpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionConstructor = new () => MinimalSpeechRecognition;

function getBrowserSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

const MAX_VERIFY_AUDIO_BYTES = 3 * 1024 * 1024;
const TASK_ORDER: readonly LearningTaskId[] = ['echo', 'recall', 'speak'];

export default function LearnPrayerCoach({
  prayer,
  countryA2,
  countryName,
  homeCountryA2,
  userRecording,
  onSelectNation,
  onPrayAmen,
}: LearnPrayerCoachProps) {
  const { store, completeEcho, completeRecall, saveRecitationResult } = useLearningJourney();
  const progress = getPrayerProgress(store, prayer.id);

  const [activeTask, setActiveTask] = useState<LearningTaskId>(() => {
    const next = nextTaskForPrayer(progress);
    return next === 'done' ? 'echo' : next;
  });

  // Task 1: Echo state
  const [echoSpeed, setEchoSpeed] = useState<EchoSpeed>(0.75);
  const hasGuide = useMemo(
    () => Object.values(prayer.lines).some((line) => Boolean(line && hasNonLatinScript(line))),
    [prayer],
  );
  const [showGuide, setShowGuide] = useState<boolean>(() => hasGuide);
  const [echoedSegments, setEchoedSegments] = useState<ReadonlySet<SegmentId>>(() => new Set());
  const singleEcho = useSingleLineEcho();

  // Task 2: Memory veil state
  const [revealedIds, setRevealedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [peekAll, setPeekAll] = useState(false);

  // Task 3: Speak or Sing verifier state
  const [isCapturing, setIsCapturing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [captureSec, setCaptureSec] = useState(0);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [liveHeardIds, setLiveHeardIds] = useState<ReadonlySet<SegmentId>>(() => new Set());
  const [verification, setVerification] = useState<VerificationDisplay | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const guideToggleId = useId();
  const speakGuideToggleId = useId();
  const tabBaseId = useId();

  const lines = useMemo(
    () =>
      SEGMENTS.filter((s) => Boolean(prayer.lines[s.id])).map((s) => ({
        seg: s,
        text: prayer.lines[s.id] as string,
        guide: getSpeakingGuideLine(prayer.lines[s.id] as string, prayer.id),
      })),
    [prayer],
  );

  const allSegmentIds = useMemo(() => lines.map((l) => l.seg.id), [lines]);

  // Refs for microphone, MediaRecorder, Web Audio cadence analyser, and live SpeechRecognition
  const isCapturingRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const chunkBytesRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);
  const liveTranscriptRef = useRef('');
  const startedAtMsRef = useRef(0);
  const cadenceRef = useRef<{
    voicedMs: number;
    syllablePeaks: number;
    phraseGroups: number;
    lastPeakMs: number;
    inVoicedPhrase: boolean;
    silenceSinceMs: number;
    prevRms: number;
  }>({
    voicedMs: 0,
    syllablePeaks: 0,
    phraseGroups: 0,
    lastPeakMs: 0,
    inVoicedPhrase: false,
    silenceSinceMs: 0,
    prevRms: 0,
  });

  const stopCaptureResources = useCallback(() => {
    isCapturingRef.current = false;
    if (meterTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      rec.onend = null;
      rec.onresult = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped SpeechRecognition instances.
      }
    }
    const ctx = audioCtxRef.current;
    if (ctx) {
      audioCtxRef.current = null;
      ctx.close().catch(() => {});
    }
    const stream = streamRef.current;
    if (stream) {
      streamRef.current = null;
      stream.getTracks().forEach((t) => t.stop());
    }
    setVoiceLevel(0);
  }, []);

  const cancelCapture = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        // Ignore already-stopped MediaRecorder.
      }
    }
    chunksRef.current = [];
    chunkBytesRef.current = 0;
    stopCaptureResources();
    setIsCapturing(false);
    setCaptureSec(0);
  }, [stopCaptureResources]);

  // Reset per-language transient state when switching prayers or nations
  useEffect(() => {
    singleEcho.stopEcho();
    cancelCapture();
    const prog = getPrayerProgress(store, prayer.id);
    const next = nextTaskForPrayer(prog);
    setActiveTask(next === 'done' ? 'echo' : next);
    setShowGuide(Object.values(prayer.lines).some((line) => Boolean(line && hasNonLatinScript(line))));
    setEchoedSegments(new Set());
    setRevealedIds(new Set());
    setPeekAll(false);
    setLiveHeardIds(new Set());
    setVerification(null);
    setMicError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayer.id]);

  useEffect(() => {
    return () => {
      singleEcho.stopEcho();
      cancelCapture();
    };
  }, [singleEcho, cancelCapture]);

  const markLineEchoed = useCallback(
    (segId: SegmentId) => {
      setEchoedSegments((prev) => {
        const next = new Set(prev);
        next.add(segId);
        if (next.size >= lines.length && !progress.echoed) {
          completeEcho(prayer.id);
        }
        return next;
      });
    },
    [lines.length, progress.echoed, completeEcho, prayer.id],
  );

  const handleEchoLineClick = (idx: number) => {
    const item = lines[idx];
    if (!item) return;
    if (singleEcho.activeLineIndex === idx) {
      singleEcho.stopEcho();
      return;
    }
    markLineEchoed(item.seg.id);
    singleEcho.echoLine({
      prayerId: prayer.id,
      lang: prayer.lang,
      lineIndex: idx,
      text: item.text,
      allSegments: allSegmentIds,
      speed: echoSpeed,
      userRecording,
    });
  };

  const toggleVeilWord = (tokenId: string) => {
    if (peekAll) setPeekAll(false);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tokenId)) next.delete(tokenId);
      else next.add(tokenId);
      return next;
    });
  };

  const veilLines = useMemo(
    () =>
      lines.map(({ seg, text, guide }) => ({
        seg,
        guide,
        tokens: buildMemoryVeilTokens(text, seg.id),
      })),
    [lines],
  );

  const startSpeakingOrSinging = async () => {
    if (isCapturing || isVerifying) return;
    singleEcho.stopEcho();
    setMicError(null);
    setVerification(null);
    setLiveHeardIds(new Set());
    liveTranscriptRef.current = '';

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('This browser does not support microphone capture yet.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const { mimeType } = pickSupportedRecordingMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      chunkBytesRef.current = 0;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0 && chunkBytesRef.current + ev.data.size <= MAX_VERIFY_AUDIO_BYTES) {
          chunksRef.current.push(ev.data);
          chunkBytesRef.current += ev.data.size;
        }
      };

      // Web Audio AnalyserNode for live voice-level feedback and singing cadence verification
      const nowMs = performance.now();
      startedAtMsRef.current = nowMs;
      cadenceRef.current = {
        voicedMs: 0,
        syllablePeaks: 0,
        phraseGroups: 0,
        lastPeakMs: 0,
        inVoicedPhrase: false,
        silenceSinceMs: nowMs,
        prevRms: 0,
      };

      let analyser: AnalyserNode | null = null;
      let pcmBuf: Float32Array<ArrayBuffer> | null = null;
      const AudioCtx =
        window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.65;
          src.connect(analyser);
          pcmBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
        } catch {
          // Continue recording even if Web Audio analyser cannot initialize.
        }
      }

      const SAMPLE_INTERVAL_MS = 45;
      meterTimerRef.current = window.setInterval(() => {
        const tMs = performance.now();
        setCaptureSec((tMs - startedAtMsRef.current) / 1000);

        if (!analyser || !pcmBuf) return;
        analyser.getFloatTimeDomainData(pcmBuf);
        let sumSq = 0;
        for (let i = 0; i < pcmBuf.length; i++) {
          sumSq += pcmBuf[i] * pcmBuf[i];
        }
        const rms = Math.sqrt(sumSq / pcmBuf.length);
        const level = Math.min(1, rms * 7.5);
        setVoiceLevel(level);

        const cad = cadenceRef.current;
        const VOICED_FLOOR = 0.016;
        if (rms >= VOICED_FLOOR) {
          cad.voicedMs += SAMPLE_INTERVAL_MS;
          if (!cad.inVoicedPhrase && (cad.phraseGroups === 0 || tMs - cad.silenceSinceMs >= 230)) {
            cad.phraseGroups++;
            cad.inVoicedPhrase = true;
          }
          if (rms > cad.prevRms * 1.12 && rms >= 0.024 && tMs - cad.lastPeakMs >= 115) {
            cad.syllablePeaks++;
            cad.lastPeakMs = tMs;
          }
        } else {
          if (cad.inVoicedPhrase) {
            cad.inVoicedPhrase = false;
            cad.silenceSinceMs = tMs;
          }
        }
        cad.prevRms = rms * 0.6 + cad.prevRms * 0.4;
      }, SAMPLE_INTERVAL_MS);

      // Parallel live on-device SpeechRecognition (lights up petitions live & provides offline fallback)
      const SpeechRec = getBrowserSpeechRecognition();
      if (SpeechRec) {
        try {
          const targetLines = lines.map((l) => ({
            segment: l.seg.id,
            text: l.text,
            required: l.seg.required,
          }));
          let committedText = '';
          const rec = new SpeechRec();
          rec.lang = prayer.lang;
          rec.continuous = true;
          rec.interimResults = true;

          rec.onresult = (ev) => {
            let interim = '';
            let finals = '';
            for (let i = 0; i < ev.results.length; i++) {
              const res = ev.results[i];
              const chunk = res?.[0]?.transcript ?? '';
              if (res.isFinal) finals += ' ' + chunk;
              else interim += ' ' + chunk;
            }
            const combined = `${committedText} ${finals} ${interim}`.replace(/\s+/g, ' ').trim();
            liveTranscriptRef.current = combined;
            if (combined) {
              const liveEval = evaluateRecitation({
                lines: targetLines,
                langId: prayer.id,
                transcript: combined,
              });
              setLiveHeardIds(new Set(liveEval.spokenLineIds));
            }
          };

          rec.onend = () => {
            if (isCapturingRef.current && recognitionRef.current === rec) {
              committedText = liveTranscriptRef.current;
              try {
                rec.start();
              } catch {
                // Ignore browser restart restrictions.
              }
            }
          };

          rec.onerror = () => {
            // Non-fatal: ElevenLabs Scribe v3 + Web Audio cadence will still verify on finish.
          };

          recognitionRef.current = rec;
          rec.start();
        } catch {
          // Non-fatal if SpeechRecognition refuses the language tag.
        }
      }

      isCapturingRef.current = true;
      setCaptureSec(0);
      setIsCapturing(true);
      recorder.start(250);
    } catch {
      cancelCapture();
      setMicError(
        'Microphone access was not granted. Allow microphone access in your browser settings to verify your spoken or sung prayer.',
      );
    }
  };

  const finishAndVerify = async () => {
    const recorder = recorderRef.current;
    if (!isCapturing || !recorder) return;

    const elapsedSec = Math.max(0.5, (performance.now() - startedAtMsRef.current) / 1000);
    const cadSnapshot: SingingCadenceStats = {
      durationSec: Math.round(elapsedSec * 100) / 100,
      voicedSec: Math.round((cadenceRef.current.voicedMs / 1000) * 100) / 100,
      syllablePeaks: cadenceRef.current.syllablePeaks,
      phraseGroups: Math.max(cadenceRef.current.voicedMs > 400 ? 1 : 0, cadenceRef.current.phraseGroups),
    };
    const capturedLiveTranscript = liveTranscriptRef.current;

    setIsCapturing(false);
    setIsVerifying(true);

    const blob = await new Promise<Blob>((resolve) => {
      const mime = recorder.mimeType || chunksRef.current[0]?.type || 'audio/webm';
      if (recorder.state === 'inactive') {
        const b = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        chunkBytesRef.current = 0;
        resolve(b);
        return;
      }
      recorder.onstop = () => {
        const resolvedMime = recorder.mimeType || chunksRef.current[0]?.type || mime;
        const b = new Blob(chunksRef.current, { type: resolvedMime });
        chunksRef.current = [];
        chunkBytesRef.current = 0;
        resolve(b);
      };
      try {
        recorder.stop();
      } catch {
        const b = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        chunkBytesRef.current = 0;
        resolve(b);
      }
    });

    recorderRef.current = null;
    stopCaptureResources();

    const targetLines = lines.map((l) => ({
      segment: l.seg.id,
      text: l.text,
      required: l.seg.required,
    }));

    const runDeviceFallback = (): VerificationDisplay => {
      const localEval = evaluateRecitation({
        lines: targetLines,
        langId: prayer.id,
        transcript: capturedLiveTranscript,
        cadence: cadSnapshot,
        allowCadenceFallback: true,
      });
      return {
        ...localEval,
        engine: 'device',
        transcript: capturedLiveTranscript || undefined,
      };
    };

    let finalDisplay: VerificationDisplay | null = null;

    if (blob.size > 0 && blob.size <= MAX_VERIFY_AUDIO_BYTES) {
      try {
        const form = new FormData();
        form.set('audio', blob, 'recitation.webm');
        form.set('prayerId', prayer.id);
        form.set('cadence', JSON.stringify(cadSnapshot));

        const res = await fetch('/api/verify-recitation', {
          method: 'POST',
          body: form,
        });

        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            engine?: string;
            transcript?: string;
            completenessPct?: number;
            lineScores?: LineMatchScore[];
            spokenLineIds?: SegmentId[];
            missingLineIds?: SegmentId[];
            isComplete?: boolean;
            mode?: 'transcript' | 'singing-cadence';
          };
          if (data && data.ok && Array.isArray(data.lineScores) && typeof data.completenessPct === 'number') {
            finalDisplay = {
              engine: 'elevenlabs-scribe-v3',
              transcript: data.transcript,
              completenessPct: data.completenessPct,
              lineScores: data.lineScores,
              spokenLineIds: data.spokenLineIds ?? data.lineScores.filter((s) => s.matched).map((s) => s.segment),
              missingLineIds:
                data.missingLineIds ?? data.lineScores.filter((s) => s.required && !s.matched).map((s) => s.segment),
              isComplete: Boolean(data.isComplete),
              mode: data.mode ?? 'transcript',
            };
          }
        }
      } catch {
        // Offline or dev server without Worker route -> seamlessly use on-device verification.
      }
    }

    if (!finalDisplay) {
      finalDisplay = runDeviceFallback();
    }

    saveRecitationResult(prayer.id, finalDisplay.completenessPct, finalDisplay.isComplete);
    setVerification(finalDisplay);
    setIsVerifying(false);
  };

  const pathways = useMemo(() => buildLearningPathways(store, homeCountryA2 ?? countryA2), [store, homeCountryA2, countryA2]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + dir + TASK_ORDER.length) % TASK_ORDER.length;
    const nextTask = TASK_ORDER[nextIdx];
    setActiveTask(nextTask);
    const el = document.getElementById(`${tabBaseId}-tab-${nextTask}`);
    el?.focus();
  };

  const scoreBySegment = useMemo(() => {
    if (!verification) return null;
    return new Map<SegmentId, LineMatchScore>(verification.lineScores.map((s) => [s.segment, s]));
  }, [verification]);

  return (
    <section className="coach" aria-label={`Learn and speak the Our Father in ${prayer.english}`}>
      <div className="coach__tabs" role="tablist" aria-label="Learning tasks">
        <button
          id={`${tabBaseId}-tab-echo`}
          type="button"
          role="tab"
          className="coach__tab"
          aria-selected={activeTask === 'echo'}
          aria-controls={`${tabBaseId}-panel-echo`}
          tabIndex={activeTask === 'echo' ? 0 : -1}
          onClick={() => {
            cancelCapture();
            setActiveTask('echo');
          }}
          onKeyDown={(e) => handleTabKeyDown(e, 0)}
        >
          <span className={progress.echoed ? 'coach__step is-done' : 'coach__step'} aria-hidden="true">
            {progress.echoed ? '✓' : '1'}
          </span>
          <span>Echo</span>
        </button>

        <button
          id={`${tabBaseId}-tab-recall`}
          type="button"
          role="tab"
          className="coach__tab"
          aria-selected={activeTask === 'recall'}
          aria-controls={`${tabBaseId}-panel-recall`}
          tabIndex={activeTask === 'recall' ? 0 : -1}
          onClick={() => {
            singleEcho.stopEcho();
            cancelCapture();
            setActiveTask('recall');
          }}
          onKeyDown={(e) => handleTabKeyDown(e, 1)}
        >
          <span className={progress.recalled ? 'coach__step is-done' : 'coach__step'} aria-hidden="true">
            {progress.recalled ? '✓' : '2'}
          </span>
          <span>Recall</span>
        </button>

        <button
          id={`${tabBaseId}-tab-speak`}
          type="button"
          role="tab"
          className="coach__tab"
          aria-selected={activeTask === 'speak'}
          aria-controls={`${tabBaseId}-panel-speak`}
          tabIndex={activeTask === 'speak' ? 0 : -1}
          onClick={() => {
            singleEcho.stopEcho();
            setActiveTask('speak');
          }}
          onKeyDown={(e) => handleTabKeyDown(e, 2)}
        >
          <span className={progress.spokenFull ? 'coach__step is-done' : 'coach__step'} aria-hidden="true">
            {progress.spokenFull ? '✓' : '3'}
          </span>
          <span>Speak or Sing</span>
        </button>
      </div>

      {/* ---------------- TASK 1: ECHO ---------------- */}
      {activeTask === 'echo' && (
        <div
          id={`${tabBaseId}-panel-echo`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-echo`}
          className="coach__panel"
        >
          <div className="coach__toolbar">
            <div className="coach__speeds" role="group" aria-label="Echo speed">
              <button
                type="button"
                className="chip"
                aria-pressed={echoSpeed === 0.75}
                onClick={() => setEchoSpeed(0.75)}
              >
                0.75× Slow
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={echoSpeed === 1}
                onClick={() => setEchoSpeed(1)}
              >
                1.0× Normal
              </button>
            </div>

            {hasGuide && (
              <label className="switch coach__switch" htmlFor={guideToggleId}>
                <input
                  id={guideToggleId}
                  type="checkbox"
                  checked={showGuide}
                  onChange={(e) => setShowGuide(e.target.checked)}
                />
                <span className="switch__track" aria-hidden="true" />
                Show speaking guide
              </label>
            )}
          </div>

          <p className="coach__intro">
            Tap any line to hear just that petition{echoSpeed === 0.75 ? ' slowly' : ''}, then repeat it aloud at your
            own pace.
          </p>

          <ol className="coach__lines" lang={prayer.lang} dir={prayer.dir}>
            {lines.map(({ seg, text, guide }, idx) => {
              const isPlaying = singleEcho.activeLineIndex === idx;
              const wasEchoed = echoedSegments.has(seg.id) || progress.echoed;
              return (
                <li
                  key={seg.id}
                  className={[
                    'coach__line-item',
                    isPlaying ? 'is-playing' : '',
                    wasEchoed ? 'is-echoed' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <button
                    type="button"
                    className="coach__echo-btn"
                    onClick={() => handleEchoLineClick(idx)}
                    aria-pressed={isPlaying}
                    aria-label={
                      isPlaying
                        ? `Stop line ${idx + 1}`
                        : `Play line ${idx + 1} at ${echoSpeed === 0.75 ? '0.75 times slow' : 'normal'} speed`
                    }
                  >
                    <span className="coach__play-glyph" aria-hidden="true">
                      {isPlaying ? '■' : wasEchoed ? '✓' : '▶'}
                    </span>
                    <span className="coach__line-body">
                      <span className="prayer__text">{text}</span>
                      {showGuide && guide && (
                        <span className="coach__guide" lang="en" dir="ltr">
                          <span className="coach__guide-tag">Speaking guide</span> {guide}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="coach__footer-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                singleEcho.stopEcho();
                completeEcho(prayer.id);
                setActiveTask('recall');
              }}
            >
              {progress.echoed ? 'Continue to Memory veil' : 'I echoed every line — next step'}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- TASK 2: RECALL (MEMORY VEIL) ---------------- */}
      {activeTask === 'recall' && (
        <div
          id={`${tabBaseId}-panel-recall`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-recall`}
          className="coach__panel"
        >
          <div className="coach__toolbar">
            <p className="coach__intro coach__intro--inline">
              Say each line quietly from memory. Tap any veiled word to peek.
            </p>
            <button
              type="button"
              className="btn btn--quiet btn--sm"
              onClick={() => {
                setPeekAll((prev) => !prev);
                setRevealedIds(new Set());
              }}
            >
              {peekAll ? 'Veil words again' : 'Peek all'}
            </button>
          </div>

          <ol className="coach__veil-list" lang={prayer.lang} dir={prayer.dir}>
            {veilLines.map(({ seg, tokens }) => (
              <li key={seg.id} className={seg.required ? 'coach__veil-line' : 'coach__veil-line is-optional'}>
                {tokens.map((tok) => {
                  if (!tok.isWord || !tok.veiledByDefault) {
                    return <span key={tok.id}>{tok.text}</span>;
                  }
                  const isRevealed = peekAll || revealedIds.has(tok.id);
                  return (
                    <button
                      key={tok.id}
                      type="button"
                      className={isRevealed ? 'veil-word is-revealed' : 'veil-word is-veiled'}
                      onClick={() => toggleVeilWord(tok.id)}
                      aria-pressed={isRevealed}
                      aria-label={isRevealed ? `${tok.text} — tap to veil again` : 'Veiled word — tap to peek'}
                    >
                      <span className="veil-word__text" aria-hidden={!isRevealed}>
                        {tok.text}
                      </span>
                    </button>
                  );
                })}
              </li>
            ))}
          </ol>

          <div className="coach__footer-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                completeRecall(prayer.id);
                setActiveTask('speak');
              }}
            >
              I recalled all lines
            </button>
          </div>
        </div>
      )}

      {/* ---------------- TASK 3: SPEAK OR SING ---------------- */}
      {activeTask === 'speak' && (
        <div
          id={`${tabBaseId}-panel-speak`}
          role="tabpanel"
          aria-labelledby={`${tabBaseId}-tab-speak`}
          className="coach__panel"
        >
          <div className="coach__toolbar">
            <p className="coach__intro coach__intro--inline">
              Speak or sing the whole prayer in {prayer.english} at your own unhurried pace.
            </p>
            {hasGuide && (
              <label className="switch coach__switch" htmlFor={speakGuideToggleId}>
                <input
                  id={speakGuideToggleId}
                  type="checkbox"
                  checked={showGuide}
                  onChange={(e) => setShowGuide(e.target.checked)}
                />
                <span className="switch__track" aria-hidden="true" />
                Show speaking guide
              </label>
            )}
          </div>

          <ol className="coach__check-list" lang={prayer.lang} dir={prayer.dir}>
            {lines.map(({ seg, text, guide }) => {
              const verifiedScore = scoreBySegment?.get(seg.id);
              const isMatched = verifiedScore ? verifiedScore.matched : liveHeardIds.has(seg.id);
              const isMissing = Boolean(verifiedScore && seg.required && !verifiedScore.matched);
              return (
                <li
                  key={seg.id}
                  className={[
                    'coach__check-item',
                    isMatched ? 'is-matched' : '',
                    isMissing ? 'is-missing' : '',
                    seg.required ? '' : 'is-optional',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span
                    className="coach__check-mark"
                    aria-label={isMatched ? 'Heard' : isMissing ? 'Not heard clearly' : 'Waiting'}
                  >
                    {isMatched ? '✓' : '·'}
                  </span>
                  <div className="coach__line-body">
                    <span className="prayer__text">{text}</span>
                    {showGuide && guide && (
                      <span className="coach__guide" lang="en" dir="ltr">
                        <span className="coach__guide-tag">Speaking guide</span> {guide}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {isCapturing ? (
            <div className="coach__live-box">
              <div className="coach__meter-row">
                <span className="recorder__dot" aria-hidden="true" />
                <span className="coach__timer" role="status" aria-live="off">
                  Listening {formatClock(captureSec)}
                </span>
                <div className="coach__meter" aria-hidden="true">
                  <div
                    className="coach__meter-fill"
                    style={{ transform: `scaleX(${Math.max(0.06, Math.min(1, voiceLevel))})` }}
                  />
                </div>
              </div>
              <div className="coach__footer-actions">
                <button type="button" className="btn btn--primary" onClick={finishAndVerify}>
                  Finish &amp; verify
                </button>
                <button type="button" className="btn btn--quiet" onClick={cancelCapture}>
                  Cancel
                </button>
              </div>
            </div>
          ) : isVerifying ? (
            <p className="coach__verifying" role="status" aria-live="polite">
              Verifying your prayer…
            </p>
          ) : (
            <div className="coach__footer-actions">
              <button type="button" className="btn btn--primary" onClick={startSpeakingOrSinging}>
                {verification ? 'Speak or sing again' : 'Start speaking or singing'}
              </button>
              {verification?.isComplete && onPrayAmen && (
                <button type="button" className="btn btn--quiet btn--listen" onClick={onPrayAmen}>
                  Amen — count this prayer
                </button>
              )}
            </div>
          )}

          <p className="coach__privacy">
            Audio is checked once in memory to verify your lines and is never stored on our server.
          </p>

          {micError && (
            <p className="recorder__error" role="alert">
              {micError}
            </p>
          )}

          {verification && !isCapturing && !isVerifying && (
            <div
              className={verification.isComplete ? 'coach__result is-complete' : 'coach__result'}
              role="status"
              aria-live="polite"
            >
              <div className="coach__result-head">
                <p className="coach__result-title">
                  Completeness: {verification.completenessPct}% ·{' '}
                  {verification.isComplete
                    ? verification.mode === 'singing-cadence'
                      ? 'Sung in full cadence'
                      : 'Spoken in full'
                    : `${verification.spokenLineIds.length} of ${lines.length} lines heard`}
                </p>
                <span className="coach__badge">
                  {verification.engine === 'elevenlabs-scribe-v3' ? 'Verified with Scribe v3' : 'Verified on device'}
                </span>
              </div>
              <p className="coach__result-note">
                {verification.isComplete
                  ? `Beautiful. Every required petition of the Our Father in ${prayer.english} was heard.`
                  : 'Prayer is never a test — revisit any unmarked line above with Slow echo, and pray again whenever you are ready.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ---------------- MULTI-LANGUAGE PATHWAYS ---------------- */}
      <footer className="pathways" aria-labelledby={`${tabBaseId}-pathways-title`}>
        <div className="pathways__head">
          <h3 id={`${tabBaseId}-pathways-title`} className="pathways__title">
            Learn in more languages
          </h3>
          <p className="pathways__sub">
            Gentle two-minute steps across the Church worldwide — pick up anywhere, with no streaks or pressure.
          </p>
        </div>

        <div className="pathways__groups">
          {pathways.map((pathway) => (
            <div key={pathway.id} className="pathway">
              <div className="pathway__meta">
                <h4 className="pathway__name">{pathway.title}</h4>
                <p className="pathway__desc">{pathway.subtitle}</p>
              </div>
              <div className="pathway__steps">
                {pathway.steps.map((step) => {
                  const isCurrent = step.countryA2 === countryA2 && step.prayerId === prayer.id;
                  return (
                    <button
                      key={`${pathway.id}-${step.countryA2}-${step.prayerId}`}
                      type="button"
                      className={[
                        'pathway__card',
                        isCurrent ? 'is-current' : '',
                        step.completedCount === 3 ? 'is-learned' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => onSelectNation(step.countryA2)}
                      aria-current={isCurrent ? 'true' : undefined}
                      aria-label={`${step.endonym} (${step.countryName}) — ${step.nextTaskLabel}`}
                    >
                      <span className="pathway__flag" aria-hidden="true">
                        {flagEmoji(step.countryA2)}
                      </span>
                      <span className="pathway__info">
                        <span className="pathway__endonym" lang={step.lang}>
                          {step.endonym}
                        </span>
                        <span className="pathway__next">
                          {isCurrent ? `${countryName} · Here now` : `${step.countryName} · ${step.nextTaskLabel}`}
                        </span>
                      </span>
                      <span className="pathway__pips" aria-hidden="true">
                        {[0, 1, 2].map((pip) => (
                          <span
                            key={pip}
                            className={pip < step.completedCount ? 'pathway__pip is-filled' : 'pathway__pip'}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </footer>
    </section>
  );
}
