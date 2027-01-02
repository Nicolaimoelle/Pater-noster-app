import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SEGMENTS, type SegmentId } from '../data/segments';
import { getPrayer } from '../data/prayers';
import { getRecordingManifestEntry } from '../data/recordings';
import type { NationContent } from '../data/nations';
import { ordinal } from '../lib/counts';
import { shortCountryName } from '../lib/daily-nation';
import { getCountryLeadCount } from '../lib/leads';
import { completedTasksForPrayer, getPrayerProgress, useLearningJourney } from '../lib/learning-journey';
import { useSpeech } from '../lib/speech';
import {
  canRecordHumanVoice,
  deleteUserRecording,
  downloadUserRecordingFiles,
  extensionForMimeType,
  finalizeTapLineTimings,
  getUserRecording,
  pickSupportedRecordingMimeType,
  saveUserRecording,
  type UserVoiceRecording,
} from '../lib/user-recordings';

const LearnPrayerCoach = lazy(() => import('./LearnPrayerCoach'));

const NON_LATIN_RE = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u;

interface Props {
  content: NationContent;
  prayedHere: number;
  homeCountryA2?: string;
  initialLearnOpen?: boolean;
  onSelectNation?: (a2: string, keepLearnOpen?: boolean) => void;
  onOpenChurches?: (a2: string) => void;
  onPray: () => { total: number; here: number };
}

const ENGLISH = getPrayer('en');

const BIBLE_TRADITION_RE =
  /\b(bible|matthew\s*6|bibele|bibliya|bibiliya|alkitab|baibel|baịbụlụ|bíbélì|littafi|kitāb|kutsal\s+kitap|tusi\s+paia|vola\s+tabu|библи|кітап)\b/i;

export function isBibleTranslationTradition(tradition: string): boolean {
  return BIBLE_TRADITION_RE.test(tradition);
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export default function NationPanel({
  content,
  prayedHere,
  homeCountryA2,
  initialLearnOpen = false,
  onSelectNation,
  onOpenChurches,
  onPray,
}: Props) {
  const { country, prayers, usingFallback } = content;
  const displayCountry = shortCountryName(country.name);
  const [langIdx, setLangIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'pray' | 'learn'>(() => (initialLearnOpen ? 'learn' : 'pray'));
  const [showEnglish, setShowEnglish] = useState(false);
  const [showSpeakingGuide, setShowSpeakingGuide] = useState(false);
  const [guideResolver, setGuideResolver] = useState<((text: string, langId: string) => string | null) | null>(null);
  const [open, setOpen] = useState<SegmentId | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  const [glow, setGlow] = useState(0);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);

  // Local human voice recording state (`pn.human-audio.v1`).
  const [canRecord] = useState(canRecordHumanVoice);
  const [userRecording, setUserRecording] = useState<UserVoiceRecording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recLineIdx, setRecLineIdx] = useState(0);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recError, setRecError] = useState<string | null>(null);

  const speech = useSpeech();
  const { store: learningStore } = useLearningJourney();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const ambientRef = useRef<HTMLAudioElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const tapStartsRef = useRef<number[]>([0]);
  const recStartedAtRef = useRef<number>(0);
  const recTimerRef = useRef<number | null>(null);
  const discardOnStopRef = useRef(false);

  const prayer = prayers[Math.min(langIdx, prayers.length - 1)];
  const isEnglish = prayer.id === 'en';
  const hasSpeakingGuide = useMemo(
    () => Object.values(prayer.lines).some((line) => Boolean(line && NON_LATIN_RE.test(line))),
    [prayer],
  );
  const learningProgress = getPrayerProgress(learningStore, prayer.id);
  const learnedStepsCount = completedTasksForPrayer(learningProgress);
  const lines = useMemo(
    () => SEGMENTS.filter((s) => prayer.lines[s.id]).map((s) => ({ seg: s, text: prayer.lines[s.id] as string })),
    [prayer],
  );

  // Optional contemplative background stem (muted by default, 0 bytes until toggled, -22 dB under voice per WCAG 1.4.7).
  const stopAmbient = useCallback(() => {
    const amb = ambientRef.current;
    if (amb) {
      amb.pause();
      ambientRef.current = null;
    }
    setAmbientOn(false);
  }, []);

  const toggleAmbient = useCallback(() => {
    if (ambientOn) {
      stopAmbient();
      return;
    }
    try {
      const amb = new Audio(`${import.meta.env.BASE_URL}audio/ambient/dawn.mp3`);
      amb.loop = true;
      amb.volume = 0.08;
      ambientRef.current = amb;
      setAmbientOn(true);
      amb.play().catch(() => {
        ambientRef.current = null;
        setAmbientOn(false);
      });
    } catch {
      setAmbientOn(false);
    }
  }, [ambientOn, stopAmbient]);

  const teardownRecorder = useCallback((discard: boolean) => {
    if (recTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      discardOnStopRef.current = discard;
      try {
        recorder.stop();
      } catch {
        // Ignore already-stopped MediaRecorder instances.
      }
    }
    mediaRecorderRef.current = null;
    const stream = mediaStreamRef.current;
    if (stream) {
      mediaStreamRef.current = null;
      stream.getTracks().forEach((track) => track.stop());
    }
    if (discard) {
      chunksRef.current = [];
      setIsRecording(false);
      setRecLineIdx(0);
      setRecSeconds(0);
    }
  }, []);

  useEffect(() => {
    return () => {
      teardownRecorder(true);
      stopAmbient();
    };
  }, [teardownRecorder, stopAmbient]);

  // Load any saved human recording for the active prayer language.
  useEffect(() => {
    let cancelled = false;
    setRecError(null);
    getUserRecording(prayer.id).then((saved) => {
      if (!cancelled) {
        setUserRecording(saved);
        if (saved) setRecorderOpen(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [prayer.id]);

  // Reset per-country state cleanly.
  useEffect(() => {
    setLangIdx(0);
    setOpen(null);
    setThanks(null);
    setRecorderOpen(false);
    speech.stop();
    teardownRecorder(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country.a2]);

  useEffect(() => {
    speech.stop();
    teardownRecorder(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prayer.id]);

  useEffect(() => {
    if (!showSpeakingGuide || guideResolver) return;
    let cancelled = false;
    import('../lib/pronunciation').then((mod) => {
      if (!cancelled) setGuideResolver(() => mod.getSpeakingGuideLine);
    });
    return () => {
      cancelled = true;
    };
  }, [showSpeakingGuide, guideResolver]);

  const listening = speech.active !== null;
  const manifestEntry = getRecordingManifestEntry(prayer.id);
  const recorded = Boolean(manifestEntry);
  const hasRealAudio = Boolean(userRecording) || recorded;
  const hasBrowserVoice = speech.supported && (!speech.voicesLoaded || speech.hasVoice(prayer.lang));
  const canListen = hasRealAudio || hasBrowserVoice;

  // Lock-screen MediaSession metadata while prayer audio plays.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (!listening) {
      navigator.mediaSession.playbackState = 'none';
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Our Father (${prayer.endonym})`,
        artist: displayCountry,
        album: 'Pater Noster',
      });
      navigator.mediaSession.playbackState = 'playing';
      navigator.mediaSession.setActionHandler('pause', () => speech.stop());
      navigator.mediaSession.setActionHandler('stop', () => speech.stop());
    } catch {
      // Ignore partial MediaSession implementations.
    }
  }, [listening, prayer.endonym, displayCountry, speech]);

  const toggleListen = () => {
    if (listening) return speech.stop();
    if (isRecording) teardownRecorder(true);
    setOpen(null);
    speech.speak({
      prayerId: prayer.id,
      lang: prayer.lang,
      lines: lines.map((l) => ({ segment: l.seg.id, text: l.text })),
      userRecording,
    });
  };

  const startHumanRecording = async () => {
    if (!canRecord || isRecording) return;
    stopAmbient();
    speech.stop();
    setOpen(null);
    setThanks(null);
    setRecError(null);
    setRecorderOpen(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const { mimeType } = pickSupportedRecordingMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      tapStartsRef.current = [0];
      discardOnStopRef.current = false;

      const activePrayerId = prayer.id;
      const activePrayerLang = prayer.lang;
      const activeLines = lines.map((l) => ({ segment: l.seg.id, text: l.text }));

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const streamToStop = mediaStreamRef.current;
        if (streamToStop) {
          mediaStreamRef.current = null;
          streamToStop.getTracks().forEach((track) => track.stop());
        }
        if (recTimerRef.current !== null && typeof window !== 'undefined') {
          window.clearInterval(recTimerRef.current);
          recTimerRef.current = null;
        }

        const shouldDiscard = discardOnStopRef.current;
        const chunks = chunksRef.current;
        chunksRef.current = [];
        setIsRecording(false);
        setRecLineIdx(0);
        setRecSeconds(0);

        if (shouldDiscard || chunks.length === 0) return;

        const elapsedSec = Math.max(0.5, (performance.now() - recStartedAtRef.current) / 1000);
        const resolvedMime = recorder.mimeType || mimeType || chunks[0]?.type || 'audio/webm';
        const blob = new Blob(chunks, { type: resolvedMime });
        if (blob.size === 0) return;

        const computedTimings = finalizeTapLineTimings(activeLines, tapStartsRef.current, elapsedSec);
        const record: UserVoiceRecording = {
          prayerId: activePrayerId,
          lang: activePrayerLang,
          mimeType: resolvedMime,
          blob,
          durationSec: Math.round(elapsedSec * 10) / 10,
          createdAt: new Date().toISOString(),
          lines: computedTimings,
        };

        await saveUserRecording(record);
        setUserRecording(record);
      };

      recStartedAtRef.current = performance.now();
      setRecLineIdx(0);
      setRecSeconds(0);
      setIsRecording(true);
      recorder.start(250);

      recTimerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - recStartedAtRef.current) / 1000;
        setRecSeconds(elapsed);
      }, 250);
    } catch {
      teardownRecorder(true);
      setRecError(
        'Microphone access was not granted. Allow microphone access in your browser settings to record your voice.',
      );
    }
  };

  const advanceRecordingLine = (targetIdx?: number) => {
    if (!isRecording) return;
    const nextIdx = targetIdx !== undefined ? targetIdx : recLineIdx + 1;
    if (nextIdx <= recLineIdx || nextIdx >= lines.length) return;

    const nowSec = Math.max(0.05, (performance.now() - recStartedAtRef.current) / 1000);
    const taps = [...tapStartsRef.current];
    const prevTap = taps[taps.length - 1] ?? 0;
    const steps = nextIdx - (taps.length - 1);
    for (let step = 1; step <= steps; step++) {
      taps.push(prevTap + ((nowSec - prevTap) * step) / steps);
    }
    tapStartsRef.current = taps;
    setRecLineIdx(nextIdx);
  };

  const stopAndSaveRecording = () => {
    if (!isRecording) return;
    teardownRecorder(false);
  };

  const cancelHumanRecording = () => {
    if (!isRecording) return;
    teardownRecorder(true);
  };

  const removeSavedRecording = async () => {
    speech.stop();
    await deleteUserRecording(prayer.id);
    setUserRecording(null);
    setRecorderOpen(false);
  };

  const amen = () => {
    speech.stop();
    if (isRecording) teardownRecorder(true);
    const { total, here } = onPray();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setGlow((g) => (g >= 1_000_000 ? 1 : g + 1));
    }
    if ('vibrate' in navigator) navigator.vibrate?.(12);
    setThanks(
      here === 1
        ? `Amen. That was your ${ordinal(total)} Our Father — and your first with ${displayCountry}.`
        : `Amen. That was your ${ordinal(total)} Our Father, and your ${ordinal(here)} with ${displayCountry}.`,
    );
  };

  const leadCount = getCountryLeadCount(country.a2);
  const downloadExt = userRecording ? extensionForMimeType(userRecording.mimeType) : 'webm';
  const isHumanCongregation = manifestEntry?.kind === 'human' && !userRecording;
  const listenButtonLabel = listening
    ? 'Stop'
    : userRecording
      ? 'Listen (your voice)'
      : isHumanCongregation
        ? 'Listen (congregation)'
        : hasRealAudio
          ? 'Listen'
          : 'Device voice';
  const listenAriaLabel = listening
    ? 'Stop reading aloud'
    : hasRealAudio
      ? undefined
      : "Device voice — read aloud with your device's built-in voice";

  return (
    <article className="nation" aria-labelledby="nation-title">
      <header className="nation__head">
        <span className="crest" aria-hidden="true">
          {country.a2}
        </span>
        <div className="nation__head-main">
          <h2 id="nation-title" ref={headingRef} className="nation__title" tabIndex={-1}>
            {displayCountry}
          </h2>
          <p className="nation__meta">
            {prayedHere > 0
              ? `${prayer.endonym} · Prayed here ${prayedHere === 1 ? 'once' : `${prayedHere} times`}`
              : `${prayer.endonym} · ${prayer.tradition}`}
          </p>
        </div>
      </header>

      {usingFallback && (
        <p className="nation__note">
          The Our Father in {displayCountry}’s own language is still being prepared. For now, you can pray it here in
          English.
        </p>
      )}

      {prayers.length > 1 && (
        <div className="langs" role="group" aria-label="Language">
          {prayers.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className="chip chip--compact"
              aria-pressed={i === langIdx}
              onClick={() => setLangIdx(i)}
              lang={p.lang}
            >
              {p.endonym}
            </button>
          ))}
        </div>
      )}

      {/* Single-row toolbar right above Line 1: Mode on left, inline reading aids on right */}
      <div className="nation__toolbar">
        <div className="seg-control" role="group" aria-label="Prayer mode">
          <button
            type="button"
            className="seg-control__btn"
            aria-pressed={viewMode === 'pray'}
            onClick={() => setViewMode('pray')}
          >
            Pray
          </button>
          <button
            type="button"
            className="seg-control__btn"
            aria-pressed={viewMode === 'learn'}
            onClick={() => {
              stopAmbient();
              speech.stop();
              if (isRecording) teardownRecorder(true);
              setOpen(null);
              setViewMode('learn');
            }}
          >
            Learn
            {learnedStepsCount > 0 && (
              <span className="chip__pip" aria-label={`${learnedStepsCount} of 3 steps completed`}>
                {learnedStepsCount === 3 ? 'Done' : `${learnedStepsCount}/3`}
              </span>
            )}
          </button>
        </div>

        {viewMode === 'pray' && (!isEnglish || hasSpeakingGuide) && (
          <div className="reading-aids" role="group" aria-label="Reading aids">
            {!isEnglish && (
              <button
                type="button"
                className="aid-pill"
                aria-pressed={showEnglish}
                onClick={() => setShowEnglish((v) => !v)}
              >
                English
              </button>
            )}
            {hasSpeakingGuide && (
              <button
                type="button"
                className="aid-pill"
                aria-pressed={showSpeakingGuide}
                onClick={() => setShowSpeakingGuide((v) => !v)}
              >
                Guide
              </button>
            )}
          </div>
        )}
      </div>

      {viewMode === 'learn' ? (
        <Suspense
          fallback={
            <p className="nation__hint" role="status">
              Opening learning steps…
            </p>
          }
        >
          <LearnPrayerCoach
            prayer={prayer}
            countryA2={country.a2}
            countryName={displayCountry}
            homeCountryA2={homeCountryA2}
            userRecording={userRecording}
            onSelectNation={(a2) => onSelectNation?.(a2, true)}
            onPrayAmen={() => {
              amen();
              setViewMode('pray');
            }}
          />
        </Suspense>
      ) : (
        <>
          <ol className="prayer" lang={prayer.lang} dir={prayer.dir}>
            {lines.map(({ seg, text }, i) => {
              const isOpen = open === seg.id;
              const isHighlighted = speech.active === i || (isRecording && recLineIdx === i);
              const guideLine =
                showSpeakingGuide && hasSpeakingGuide && guideResolver ? guideResolver(text, prayer.id) : null;
              return (
                <li
                  key={seg.id}
                  className={[
                    'prayer__item',
                    isHighlighted ? 'is-speaking' : '',
                    seg.required ? '' : 'is-optional',
                  ].join(' ')}
                >
                  <button
                    type="button"
                    className="prayer__line"
                    aria-expanded={isOpen}
                    aria-controls={`meaning-${seg.id}`}
                    onClick={() => {
                      if (isRecording) {
                        advanceRecordingLine(i);
                      } else {
                        setOpen(isOpen ? null : seg.id);
                      }
                    }}
                  >
                    <span className="prayer__text">{text}</span>
                    {guideLine && (
                      <span className="coach__guide" lang="en" dir="ltr">
                        <span className="coach__guide-tag">Guide</span> {guideLine}
                      </span>
                    )}
                    {showEnglish && !isEnglish && ENGLISH.lines[seg.id] && (
                      <span className="prayer__en" lang="en" dir="ltr">
                        {ENGLISH.lines[seg.id]}
                      </span>
                    )}
                  </button>
                  <div id={`meaning-${seg.id}`} className="prayer__meaning" hidden={!isOpen} lang="en" dir="ltr">
                    {!seg.required && <strong>Said in many churches. </strong>}
                    {seg.meaning}
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="nation__hint">
            {isRecording
              ? 'Read the highlighted line quietly, then tap “Next line” (or tap the line itself) as you move on.'
              : 'Tap any line to read its plain meaning.'}
          </p>

          <div className="actions">
            <button
              type="button"
              className={hasRealAudio ? 'btn btn--quiet btn--listen' : 'btn btn--quiet'}
              onClick={toggleListen}
              disabled={!canListen || isRecording}
              aria-pressed={listening}
              aria-label={listenAriaLabel}
            >
              <svg className="btn__svg" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                {listening ? (
                  <rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" />
                ) : (
                  <path d="M4 2.5v11l9-5.5-9-5.5z" fill="currentColor" />
                )}
              </svg>
              {listenButtonLabel}
            </button>
            <button type="button" className="btn btn--primary" onClick={amen}>
              {glow > 0 && (
                <span
                  key={glow}
                  className="btn__ripple"
                  aria-hidden="true"
                  onAnimationEnd={() => setGlow((cur) => (cur === glow ? 0 : cur))}
                />
              )}
              Amen — I prayed it
            </button>
          </div>

          <p className="thanks" role="status" aria-live="polite">
            {thanks}
          </p>

          {listening && speech.source === 'browser' && (
            <p className="nation__hint">Using your device’s built-in voice.</p>
          )}
          {listening && speech.source === 'user-recording' && (
            <p className="nation__hint">Playing your human voice recording saved on this device.</p>
          )}
          {listening && speech.source === 'recording' && speech.recordingKind === 'human' && (
            <p className="nation__hint">
              Human congregation recording{speech.recordingSpeaker ? ` — ${speech.recordingSpeaker}` : ''}
              {speech.recordingLicense ? ` (${speech.recordingLicense})` : ''}.
            </p>
          )}
          {listening &&
            speech.source === 'recording' &&
            speech.recordingKind !== 'human' &&
            speech.recordingReview === 'needs-review' && (
              <p className="nation__hint">Voice recording awaits a native-speaker check.</p>
            )}
          {!canListen && !isRecording && (
            <p className="nation__hint">This device has no built-in voice for {prayer.english} yet.</p>
          )}

          {/* Quiet secondary sanctuary tools: soft contemplative stem + 1-line human voice contribution */}
          <div className="sanctuary-tools">
            <button
              type="button"
              className="quiet-link"
              aria-pressed={ambientOn}
              onClick={toggleAmbient}
            >
              {ambientOn ? 'Mute soft background music' : 'Soft background music'}
            </button>

            {canRecord && !recorderOpen && !isRecording && (
              <button type="button" className="quiet-link" onClick={() => setRecorderOpen(true)}>
                Record in your own voice
              </button>
            )}
          </div>

          {canRecord && (recorderOpen || isRecording || userRecording !== null) && (
            <section className="recorder" aria-label="Human voice recording">
              {isRecording ? (
                <div className="recorder__live">
                  <p className="recorder__status" role="status" aria-live="polite">
                    <span className="recorder__dot" aria-hidden="true" />
                    Recording {formatClock(recSeconds)} · Line {recLineIdx + 1} of {lines.length}
                  </p>
                  <div className="recorder__actions">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => advanceRecordingLine()}
                      disabled={recLineIdx >= lines.length - 1}
                    >
                      Next line
                    </button>
                    <button type="button" className="btn btn--primary btn--sm" onClick={stopAndSaveRecording}>
                      Stop &amp; Save
                    </button>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={cancelHumanRecording}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : userRecording ? (
                <div className="recorder__saved">
                  <p className="recorder__caption">
                    Your human voice is saved privately on this device ({Math.max(1, Math.round(userRecording.durationSec))}
                    s).
                  </p>
                  <div className="recorder__actions">
                    <button
                      type="button"
                      className="btn btn--quiet btn--sm"
                      onClick={() => downloadUserRecordingFiles(userRecording)}
                    >
                      Download (.{downloadExt} + timings)
                    </button>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={startHumanRecording}>
                      Record again
                    </button>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={removeSavedRecording}>
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="recorder__prompt">
                  <p className="recorder__caption">
                    Speak or sing this prayer in your own human voice — saved privately on this device, with an optional
                    download if you wish to share it.
                  </p>
                  <div className="recorder__actions">
                    <button type="button" className="btn btn--quiet btn--sm" onClick={startHumanRecording}>
                      <span className="recorder__mic" aria-hidden="true" />
                      Start recording
                    </button>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setRecorderOpen(false)}>
                      Close
                    </button>
                  </div>
                </div>
              )}
              {recError && (
                <p className="recorder__error" role="alert">
                  {recError}
                </p>
              )}
            </section>
          )}
        </>
      )}

      {prayer.review === 'needs-review' && (
        <p className="nation__fine">
          {isBibleTranslationTradition(prayer.tradition)
            ? `Prepared from a published ${prayer.english} Scripture translation (${prayer.tradition}). A native-speaker check is still to come.`
            : `Prepared from published ${prayer.english} church sources (${prayer.tradition}). A native-speaker check is still to come.`}
        </p>
      )}

      {leadCount > 0 && onOpenChurches && (
        <div className="nation__church-foot">
          <button type="button" className="quiet-link quiet-link--gold" onClick={() => onOpenChurches(country.a2)}>
            {leadCount.toLocaleString('en-US')} churches in {displayCountry} have no website · Gift or create one free
          </button>
        </div>
      )}
    </article>
  );
}
