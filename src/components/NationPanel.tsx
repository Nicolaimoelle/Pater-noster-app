import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { SEGMENTS, type SegmentId } from '../data/segments';
import { getPrayer } from '../data/prayers';
import { hasRecording } from '../data/recordings';
import { flagEmoji, type NationContent } from '../data/nations';
import { ordinal } from '../lib/counts';
import { useSpeech } from '../lib/speech';

interface Props {
  content: NationContent;
  prayedHere: number;
  onPray: () => { total: number; here: number };
}

const ENGLISH = getPrayer('en');

export default function NationPanel({ content, prayedHere, onPray }: Props) {
  const { country, prayers, usingFallback } = content;
  const [langIdx, setLangIdx] = useState(0);
  const [showEnglish, setShowEnglish] = useState(false);
  const [open, setOpen] = useState<SegmentId | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  const [glow, setGlow] = useState(0);
  const speech = useSpeech();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const englishId = useId();

  const prayer = prayers[Math.min(langIdx, prayers.length - 1)];
  const isEnglish = prayer.id === 'en';
  const lines = useMemo(
    () => SEGMENTS.filter((s) => prayer.lines[s.id]).map((s) => ({ seg: s, text: prayer.lines[s.id] as string })),
    [prayer],
  );

  // New nation: reset to its first language and bring its name into view.
  useEffect(() => {
    setLangIdx(0);
    setOpen(null);
    setThanks(null);
    speech.stop();
    // On phones the panel sits below the globe: lift it just enough that the
    // nation's name and first lines show, while the globe stays mostly in view.
    const h = headingRef.current;
    const top = h?.getBoundingClientRect().top ?? 0;
    const reveal = Math.min(280, window.innerHeight * 0.4);
    if (top > window.innerHeight - reveal) {
      window.scrollBy({
        top: top - (window.innerHeight - reveal),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country.a2]);

  useEffect(() => speech.stop, [prayer.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const listening = speech.active !== null;
  const recorded = hasRecording(prayer.id);
  const hasBrowserVoice = speech.supported && (!speech.voicesLoaded || speech.hasVoice(prayer.lang));
  const canListen = recorded || hasBrowserVoice;

  const toggleListen = () => {
    if (listening) return speech.stop();
    setOpen(null);
    speech.speak({
      prayerId: prayer.id,
      lang: prayer.lang,
      lines: lines.map((l) => ({ segment: l.seg.id, text: l.text })),
    });
  };

  const amen = () => {
    speech.stop();
    const { total, here } = onPray();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setGlow((g) => (g >= 1_000_000 ? 1 : g + 1));
    }
    if ('vibrate' in navigator) navigator.vibrate?.(12);
    setThanks(
      here === 1
        ? `Amen. That was your ${ordinal(total)} Our Father — and your first for ${country.name}.`
        : `Amen. That was your ${ordinal(total)} Our Father, and your ${ordinal(here)} for ${country.name}.`,
    );
  };

  return (
    <article className="nation" aria-labelledby="nation-title">
      <header className="nation__head">
        <span className="nation__flag" aria-hidden="true">
          {flagEmoji(country.a2)}
        </span>
        <div>
          <h2 id="nation-title" ref={headingRef} className="nation__title" tabIndex={-1}>
            {country.name}
          </h2>
          <p className="nation__meta">
            {prayedHere > 0
              ? `You have prayed for ${country.name} ${prayedHere === 1 ? 'once' : `${prayedHere} times`}`
              : `The Our Father as ${country.name} prays it`}
          </p>
        </div>
      </header>

      {usingFallback && (
        <p className="nation__note">
          The Our Father in {country.name}’s own language is still being prepared. For now, you can pray it here in
          English.
        </p>
      )}

      {prayers.length > 1 && (
        <div className="langs" role="group" aria-label="Language">
          {prayers.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className="chip"
              aria-pressed={i === langIdx}
              onClick={() => setLangIdx(i)}
              lang={p.lang}
            >
              {p.endonym}
            </button>
          ))}
        </div>
      )}

      <p className="nation__tradition">{prayer.tradition}</p>

      <ol className="prayer" lang={prayer.lang} dir={prayer.dir}>
        {lines.map(({ seg, text }, i) => {
          const isOpen = open === seg.id;
          return (
            <li
              key={seg.id}
              className={[
                'prayer__item',
                speech.active === i ? 'is-speaking' : '',
                seg.required ? '' : 'is-optional',
              ].join(' ')}
            >
              <button
                type="button"
                className="prayer__line"
                aria-expanded={isOpen}
                aria-controls={`meaning-${seg.id}`}
                onClick={() => setOpen(isOpen ? null : seg.id)}
              >
                <span className="prayer__text">{text}</span>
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

      <p className="nation__hint">Tap any line to see what it means.</p>

      <div className="actions">
        <button
          type="button"
          className="btn btn--quiet"
          onClick={toggleListen}
          disabled={!canListen}
          aria-pressed={listening}
        >
          <span className="btn__icon" aria-hidden="true">
            {listening ? '■' : '▶'}
          </span>
          {listening ? 'Stop' : 'Listen'}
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
      {listening && speech.source === 'recording' && speech.recordingReview === 'needs-review' && (
        <p className="nation__hint">Voice recording awaits a native-speaker check.</p>
      )}
      {!canListen && (
        <p className="nation__hint">This device has no voice for {prayer.english} yet, so Listen is not available.</p>
      )}

      <p className="thanks" role="status" aria-live="polite">
        {thanks}
      </p>

      {!isEnglish && (
        <label className="switch" htmlFor={englishId}>
          <input
            id={englishId}
            type="checkbox"
            checked={showEnglish}
            onChange={(e) => setShowEnglish(e.target.checked)}
          />
          <span className="switch__track" aria-hidden="true" />
          Show English under each line
        </label>
      )}

      {prayer.review === 'needs-review' && (
        <p className="nation__fine">
          This is the text commonly prayed in churches that use {prayer.english}. A native speaker check is still to
          come — if your church prays it differently, we would love to know.
        </p>
      )}
    </article>
  );
}
