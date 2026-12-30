import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import NationPanel from './components/NationPanel';
import NationSearch from './components/NationSearch';
import { flagEmoji, getCountry, getNationContent, guessCountry, hasOwnLanguage } from './data/nations';
import { parseChurchGreeting, parseCountryFromHash } from './lib/church';
import { useCounts } from './lib/counts';
import { summarizeLearningProgress, useLearningJourney } from './lib/learning-journey';

// The globe loads after the first paint so the prayer is never waiting on the map.
const Globe = lazy(() => import('./components/Globe'));

const fromHash = () => parseCountryFromHash(window.location.hash);

export default function App() {
  const [selected, setSelected] = useState<string | undefined>(fromHash);
  const [userPicked, setUserPicked] = useState(false);
  const [openLearnOnSelect, setOpenLearnOnSelect] = useState(false);
  const { counts, pray } = useCounts();
  const { store: learningStore } = useLearningJourney();
  const learningSummary = useMemo(() => summarizeLearningProgress(learningStore), [learningStore]);
  const home = useMemo(() => guessCountry(navigator.languages ?? [navigator.language]), []);
  const church = useMemo(() => parseChurchGreeting(window.location.search, window.location.hash), []);
  const content = selected ? getNationContent(selected) : undefined;
  const nationsPrayed = Object.keys(counts.byNation).length;

  const select = useCallback((a2: string, keepLearnOpen = false) => {
    setUserPicked(true);
    setOpenLearnOnSelect(keepLearnOpen);
    setSelected(a2);
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${a2}`);
  }, []);

  useEffect(() => {
    const onHash = () => {
      setUserPicked(true);
      setOpenLearnOnSelect(false);
      setSelected(fromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = content ? `Our Father · ${content.country.name} — Pater Noster` : 'Pater Noster — the Our Father for every nation';
  }, [content]);

  const nameOf = useCallback((a2: string) => getCountry(a2)?.name ?? a2, []);
  const homeCountry = home ? getCountry(home) : undefined;

  return (
    <div className="app">
      <header className="top">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setOpenLearnOnSelect(false);
            setSelected(undefined);
            history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
          }}
        >
          <span className="brand__mark" aria-hidden="true" />
          Pater Noster
        </a>
        <p className="top__stats" aria-label="Your prayers on this device">
          <span>
            <strong>{counts.total}</strong> {counts.total === 1 ? 'prayer' : 'prayers'}
          </span>
          <span>
            <strong>{nationsPrayed}</strong> {nationsPrayed === 1 ? 'nation' : 'nations'}
          </span>
          {learningSummary.startedLanguages > 0 && (
            <span>
              <strong>{learningSummary.completedTasks}</strong>{' '}
              {learningSummary.completedTasks === 1 ? 'step' : 'steps'} learned
            </span>
          )}
        </p>
      </header>

      <main className="stage">
        <section className="world" aria-labelledby="title">
          <div className="world__intro">
            {church && <p className="world__church">Praying with {church}</p>}
            <h1 id="title" className="title">
              Pray the Our Father with the whole world
            </h1>
            <p className="lede">Turn the globe and tap a nation to pray it the way that country prays — in its own language.</p>
          </div>

          <Suspense fallback={<div className="globe globe--loading" aria-hidden="true" />}>
            <Globe selected={selected} prayed={counts.byNation} isPrepared={hasOwnLanguage} nameOf={nameOf} onSelect={(a2) => select(a2, false)} />
          </Suspense>

          <ul className="legend" aria-label="Map key">
            <li>
              <span className="dot dot--ready" aria-hidden="true" /> In its own language
            </li>
            <li>
              <span className="dot dot--soon" aria-hidden="true" /> English for now
            </li>
            <li>
              <span className="dot dot--prayed" aria-hidden="true" /> You prayed here
            </li>
          </ul>
        </section>

        <section className={content ? "side side--chosen" : "side"} aria-label="Prayer">
          <NationSearch onSelect={(a2) => select(a2, false)} />
          {content ? (
            <NationPanel
              key={content.country.a2}
              content={content}
              prayedHere={counts.byNation[content.country.a2] ?? 0}
              revealOnMount={userPicked}
              homeCountryA2={home}
              initialLearnOpen={openLearnOnSelect}
              onSelectNation={select}
              onPray={() => {
                const next = pray(content.country.a2);
                return { total: next.total, here: next.byNation[content.country.a2] };
              }}
            />
          ) : (
            <article className="welcome">
              <h2 className="welcome__title">New to this prayer?</h2>
              <p>
                The Our Father — also called the Lord’s Prayer — is the prayer Jesus taught his friends. Christians in
                almost every country pray it. It takes about half a minute.
              </p>
              <p>Pick any nation on the globe, or start with your own:</p>
              <div className="welcome__actions">
                {homeCountry && (
                  <button type="button" className="btn btn--primary" onClick={() => select(homeCountry.a2, false)}>
                    <span aria-hidden="true">{flagEmoji(homeCountry.a2)}</span> Start with {homeCountry.name}
                  </button>
                )}
                {(!homeCountry || getNationContent(homeCountry.a2)?.prayers[0].id !== 'en') && (
                  <button type="button" className="btn btn--quiet" onClick={() => select('GB', false)}>
                    Start in English
                  </button>
                )}
              </div>
              {learningSummary.startedLanguages > 0 && (
                <p className="welcome__journey">
                  Learning journey started in <strong>{learningSummary.startedLanguages}</strong>{' '}
                  {learningSummary.startedLanguages === 1 ? 'language' : 'languages'} ({learningSummary.completedTasks}{' '}
                  {learningSummary.completedTasks === 1 ? 'step' : 'steps'} completed on this device).
                </p>
              )}
            </article>
          )}
        </section>
      </main>

      <footer className="foot">
        <p>Your prayer count stays on this device. No account, no tracking.</p>
      </footer>
    </div>
  );
}
