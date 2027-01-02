import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import NationPanel from './components/NationPanel';
import NationSearch from './components/NationSearch';
import SacredHeartStage from './components/SacredHeartStage';
import { getCountry, getNationContent, guessCountry, hasOwnLanguage } from './data/nations';
import { parseChurchGreeting, parseCountryFromHash } from './lib/church';
import { useCounts } from './lib/counts';
import { getDailyNationInvitation, shortCountryName } from './lib/daily-nation';
import { EXCLUDED_PERSECUTION_RISK_COUNTRIES, getCountryLeadCount, LEADS_INDEX } from './lib/leads';
import { summarizeLearningProgress, useLearningJourney } from './lib/learning-journey';

// Lazy-load the 2D canvas globe and church directory so the prayer itself never waits.
const Globe = lazy(() => import('./components/Globe'));
const ChurchLeadsSection = lazy(() => import('./components/ChurchLeadsSection'));

const LARGE_TEXT_KEY = 'pn.large-text.v1';

const isChurchesHash = (hash: string) => /^#(?:free-websites|churches)(?:$|\?)/i.test(hash);
const fromHash = () => parseCountryFromHash(window.location.hash);

function readInitialLargeText(): boolean {
  try {
    return window.localStorage.getItem(LARGE_TEXT_KEY) === '1';
  } catch {
    return false;
  }
}

function pickSafeLeadCountry(candidates: Array<string | undefined>): string {
  for (const code of candidates) {
    if (!code) continue;
    const upper = code.toUpperCase();
    if (!EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(upper) && getCountryLeadCount(upper) > 0) {
      return upper;
    }
  }
  return 'DK';
}

export default function App() {
  const [selected, setSelected] = useState<string | undefined>(fromHash);
  const [openLearnOnSelect, setOpenLearnOnSelect] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [largeText, setLargeText] = useState<boolean>(readInitialLargeText);
  const [isChurchesOpen, setIsChurchesOpen] = useState<boolean>(() => isChurchesHash(window.location.hash));
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);

  const { counts, pray } = useCounts();
  const { store: learningStore } = useLearningJourney();
  const learningSummary = useMemo(() => summarizeLearningProgress(learningStore), [learningStore]);
  const home = useMemo(() => guessCountry(navigator.languages ?? [navigator.language]), []);
  const church = useMemo(() => parseChurchGreeting(window.location.search, window.location.hash), []);
  const content = selected ? getNationContent(selected) : undefined;
  const homeCountry = home ? getCountry(home) : undefined;

  const [churchesA2, setChurchesA2] = useState<string>(() => pickSafeLeadCountry([selected, home, 'DK']));

  const dailyInvite = useMemo(() => getDailyNationInvitation(new Date(), homeCountry?.a2), [homeCountry?.a2]);

  const select = useCallback((a2: string, keepLearnOpen = false) => {
    setMobileSearchOpen(false);
    setIsChurchesOpen(false);
    setIsPrivacyOpen(false);
    setOpenLearnOnSelect(keepLearnOpen);
    setSelected(a2);
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${a2}`);
  }, []);

  const clearSelection = useCallback(() => {
    setMobileSearchOpen(false);
    setIsChurchesOpen(false);
    setIsPrivacyOpen(false);
    setOpenLearnOnSelect(false);
    setSelected(undefined);
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  const openChurchesDrawer = useCallback(
    (preferredA2?: string) => {
      const target = pickSafeLeadCountry([preferredA2, selected, home, 'DK']);
      setChurchesA2(target);
      setIsPrivacyOpen(false);
      setIsChurchesOpen(true);
    },
    [selected, home],
  );

  useEffect(() => {
    const onHash = () => {
      if (isChurchesHash(window.location.hash)) {
        openChurchesDrawer();
        return;
      }
      setMobileSearchOpen(false);
      setIsChurchesOpen(false);
      setIsPrivacyOpen(false);
      setOpenLearnOnSelect(false);
      setSelected(fromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [openChurchesDrawer]);

  // Reset scroll depth cleanly whenever the chosen nation changes so switching countries never strands the viewport.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [selected]);

  useEffect(() => {
    document.documentElement.dataset.largeText = largeText ? 'true' : 'false';
    try {
      window.localStorage.setItem(LARGE_TEXT_KEY, largeText ? '1' : '0');
    } catch {
      // Ignore private-browsing storage restrictions.
    }
  }, [largeText]);

  useEffect(() => {
    const anyModal = isChurchesOpen || isPrivacyOpen;
    document.body.style.overflow = anyModal ? 'hidden' : '';
    if (!anyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsChurchesOpen(false);
        setIsPrivacyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isChurchesOpen, isPrivacyOpen]);

  useEffect(() => {
    document.title = content
      ? `Our Father · ${shortCountryName(content.country.name)} — Pater Noster`
      : 'Pater Noster — the Our Father for every nation';
  }, [content]);

  const nameOf = useCallback((a2: string) => shortCountryName(getCountry(a2)?.name ?? a2), []);
  const totalLeadsFormatted = LEADS_INDEX.total.toLocaleString('en-US');
  const churchesCountry = getCountry(churchesA2) ?? getCountry('DK')!;

  const homeSearchRef = useRef<HTMLDivElement>(null);
  const jumpToSearch = useCallback(() => {
    homeSearchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      const input = homeSearchRef.current?.querySelector('input');
      input?.focus({ preventScroll: true });
    }, 360);
  }, []);

  const quickStartA2 = homeCountry ? homeCountry.a2 : 'GB';
  const quickStartLabel = homeCountry ? `Start with ${shortCountryName(homeCountry.name)}` : 'Start in English';

  return (
    <div className="app">
      <header className="top">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setIsChurchesOpen(false);
            setIsPrivacyOpen(false);
            clearSelection();
          }}
        >
          <span className="brand__mark" aria-hidden="true" />
          <span>Pater Noster</span>
        </a>

        <div className="top__right">
          {counts.total > 0 && (
            <span className="top__stat" aria-label="Your prayers on this device">
              <strong>{counts.total}</strong> {counts.total === 1 ? 'prayer' : 'prayers'}
            </span>
          )}
          <button
            type="button"
            className="top__tool"
            aria-pressed={largeText}
            aria-label="Larger prayer text"
            onClick={() => setLargeText((v) => !v)}
          >
            A+
          </button>
          <button type="button" className="top__churches" onClick={() => openChurchesDrawer()}>
            For churches
          </button>
        </div>
      </header>

      {content ? (
        <main className="stage stage--chosen">
          <section className="world" aria-labelledby="title">
            <div className="world__intro">
              {church && <p className="world__church">Praying with {church}</p>}
              <h1 id="title" className="title">
                Pray the Our Father with the whole world
              </h1>
              <p className="lede">
                Turn the globe or search any nation to pray the Lord’s Prayer in its own language.
              </p>
            </div>

            <Suspense fallback={<div className="globe globe--loading" aria-hidden="true" />}>
              <Globe
                selected={selected}
                prayed={counts.byNation}
                isPrepared={hasOwnLanguage}
                nameOf={nameOf}
                onSelect={(a2) => select(a2, false)}
              />
            </Suspense>

            <ul className="legend" aria-label="Map key">
              <li>
                <span className="dot dot--ready" aria-hidden="true" /> Own language
              </li>
              <li>
                <span className="dot dot--soon" aria-hidden="true" /> English for now
              </li>
              <li>
                <span className="dot dot--prayed" aria-hidden="true" /> Prayed here
              </li>
            </ul>
          </section>

          <section className="side side--chosen" aria-label="Prayer">
            <div className="mobile-bar">
              <button type="button" className="mobile-bar__btn" onClick={clearSelection}>
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M9.75 3.5L5.25 8l4.5 4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                World globe
              </button>
              <button
                type="button"
                className="mobile-bar__btn"
                aria-expanded={mobileSearchOpen}
                onClick={() => setMobileSearchOpen((v) => !v)}
              >
                {mobileSearchOpen ? 'Close search' : 'Change nation'}
              </button>
            </div>

            {mobileSearchOpen && (
              <div className="mobile-search">
                <NationSearch
                  autoFocus
                  onSelect={(a2) => {
                    setMobileSearchOpen(false);
                    select(a2, false);
                  }}
                />
              </div>
            )}

            <div className="desktop-search">
              <NationSearch onSelect={(a2) => select(a2, false)} />
            </div>

            <NationPanel
              key={content.country.a2}
              content={content}
              prayedHere={counts.byNation[content.country.a2] ?? 0}
              homeCountryA2={home}
              initialLearnOpen={openLearnOnSelect}
              onSelectNation={select}
              onOpenChurches={openChurchesDrawer}
              onPray={() => {
                const next = pray(content.country.a2);
                return { total: next.total, here: next.byNation[content.country.a2] };
              }}
            />
          </section>
        </main>
      ) : (
        <main className="home-main">
          <SacredHeartStage
            selected={selected}
            churchGreeting={church}
            prayed={counts.byNation}
            isPrepared={hasOwnLanguage}
            nameOf={nameOf}
            onSelectNation={(a2) => select(a2, false)}
            quickStartLabel={quickStartLabel}
            quickStartA2={quickStartA2}
            onJumpToSearch={jumpToSearch}
          />

          <section ref={homeSearchRef} className="home-below" aria-label="Search nations and beginner guide">
            <div className="home-below__search">
              <NationSearch onSelect={(a2) => select(a2, false)} />
            </div>

            <article className="welcome">
              <figure className="welcome__media">
                <img
                  src={`${import.meta.env.BASE_URL}images/cloister-dawn.webp`}
                  alt="Morning light entering a quiet stone cloister courtyard"
                  width={960}
                  height={540}
                  loading="lazy"
                  decoding="async"
                />
              </figure>

              <div className="welcome__body">
                <h2 className="welcome__title">New to this prayer?</h2>
                <p>
                  The Our Father — also called the Lord’s Prayer — is the prayer Jesus taught his friends. Christians
                  in almost every country pray it, and it takes about half a minute.
                </p>

                <div className="welcome__actions">
                  {homeCountry && (
                    <button type="button" className="btn btn--primary" onClick={() => select(homeCountry.a2, false)}>
                      <span className="crest crest--sm crest--on-gold" aria-hidden="true">
                        {homeCountry.a2}
                      </span>
                      Start with {shortCountryName(homeCountry.name)}
                    </button>
                  )}
                  {(!homeCountry || getNationContent(homeCountry.a2)?.prayers[0].id !== 'en') && (
                    <button type="button" className="btn btn--quiet" onClick={() => select('GB', false)}>
                      Start in English
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="daily-invite"
                  onClick={() => select(dailyInvite.a2, false)}
                >
                  <span className="crest crest--sm" aria-hidden="true">
                    {dailyInvite.a2}
                  </span>
                  <span className="daily-invite__body">
                    <span className="daily-invite__kicker">Today’s world prayer</span>
                    <span className="daily-invite__name">
                      {dailyInvite.countryName} · {dailyInvite.endonym}
                    </span>
                  </span>
                  <span className="daily-invite__action">Open</span>
                </button>

                {learningSummary.startedLanguages > 0 && (
                  <p className="welcome__journey">
                    Learning started in <strong>{learningSummary.startedLanguages}</strong>{' '}
                    {learningSummary.startedLanguages === 1 ? 'language' : 'languages'} ({learningSummary.completedTasks}{' '}
                    {learningSummary.completedTasks === 1 ? 'step' : 'steps'} on this device).
                  </p>
                )}

                <div className="welcome__leads">
                  <button
                    type="button"
                    className="quiet-link quiet-link--gold"
                    onClick={() => openChurchesDrawer()}
                  >
                    Know a church without a website? Open its ready-made free website ({totalLeadsFormatted} verified
                    churches)
                  </button>
                </div>
              </div>
            </article>
          </section>
        </main>
      )}

      <footer className="foot">
        <p>Your prayer count stays on this device. No account, no tracking.</p>
        <div className="foot__links">
          <button type="button" className="quiet-link" onClick={() => setIsPrivacyOpen(true)}>
            Privacy &amp; sources
          </button>
          <span className="foot__sep" aria-hidden="true">
            ·
          </span>
          <button type="button" className="quiet-link" onClick={() => openChurchesDrawer()}>
            Free church websites ({totalLeadsFormatted})
          </button>
        </div>
      </footer>

      {isChurchesOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsChurchesOpen(false);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" aria-label="Free church websites directory">
            <div className="modal-sheet__bar">
              <span className="modal-sheet__kicker">OpenChurch Worldwide</span>
              <button
                type="button"
                className="modal-sheet__close"
                onClick={() => setIsChurchesOpen(false)}
                aria-label="Close church websites directory"
              >
                Close
              </button>
            </div>
            <Suspense
              fallback={
                <p className="leads__status" role="status">
                  Opening church directory…
                </p>
              }
            >
              <ChurchLeadsSection country={churchesCountry} onChangeCountry={setChurchesA2} />
            </Suspense>
          </div>
        </div>
      )}

      {isPrivacyOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPrivacyOpen(false);
          }}
        >
          <div className="modal-sheet modal-sheet--narrow" role="dialog" aria-modal="true" aria-label="Privacy and sources">
            <div className="modal-sheet__bar">
              <span className="modal-sheet__kicker">Privacy &amp; Sources</span>
              <button
                type="button"
                className="modal-sheet__close"
                onClick={() => setIsPrivacyOpen(false)}
                aria-label="Close privacy and sources"
              >
                Close
              </button>
            </div>
            <div className="privacy-card">
              <h2 id="privacy-title" className="leads__title">
                Quiet by design
              </h2>
              <ul className="privacy-card__list">
                <li>
                  <strong>No account or tracking:</strong> your prayer count, text size, and learning progress stay only
                  in your browser on this device. We use no adverts, analytics beacons, or tracking cookies.
                </li>
                <li>
                  <strong>Private voice check:</strong> sound stays off until you press Listen. When you check a spoken
                  or sung prayer in Learn, audio is matched once in memory and never stored. Your own voice recordings
                  stay privately on your device unless you choose to download them.
                </li>
                <li>
                  <strong>Published sources only:</strong> prayer texts come from published liturgical books and
                  Scripture translations — never invented or machine-translated — and state honestly when a
                  native-speaker check is still to come.
                </li>
                <li>
                  <strong>Safe church directory:</strong> public church listings exclude persecution-risk countries and
                  strip personal phone numbers.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
