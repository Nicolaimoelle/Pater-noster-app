import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Country } from '../data/nations';
import {
  buildOpenChurchClaimUrl,
  EXCLUDED_PERSECUTION_RISK_COUNTRIES,
  filterChurchTuples,
  getCountryLeadCount,
  hasTopLeadsShard,
  loadCountryLeadsFull,
  loadCountryLeadsPreview,
  type CompactChurchTuple,
} from '../lib/leads';

interface Props {
  country: Country;
}

const PAGE_SIZE = 25;

export default function ChurchLeadsSection({ country }: Props) {
  const code = country.a2.toUpperCase();
  const totalInCountry = getCountryLeadCount(code);
  const usesTopPreview = hasTopLeadsShard(code);
  const searchInputId = useId();
  const sectionRef = useRef<HTMLElement>(null);

  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [rows, setRows] = useState<CompactChurchTuple[]>([]);
  const [hasFullShard, setHasFullShard] = useState(!usesTopPreview);
  const [loading, setLoading] = useState(totalInCountry > 0);
  const [loadingFull, setLoadingFull] = useState(false);

  // Zero bytes of country lead shards fetched on initial above-the-fold page boot:
  // load the country preview shard as soon as the card approaches the viewport (or on search focus).
  useEffect(() => {
    setQuery('');
    setLimit(PAGE_SIZE);
    setRows([]);
    const needsTop = hasTopLeadsShard(code);
    setHasFullShard(!needsTop);

    if (totalInCountry === 0) {
      setLoading(false);
      setLoadingFull(false);
      return;
    }

    let alive = true;
    let started = false;
    setLoading(true);
    setLoadingFull(false);

    const startLoad = () => {
      if (started || !alive) return;
      started = true;
      loadCountryLeadsPreview(code)
        .then((loaded) => {
          if (!alive) return;
          setRows(loaded);
          if (!needsTop) setHasFullShard(true);
          setLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setLoading(false);
        });
    };

    const el = sectionRef.current;
    let io: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            io?.disconnect();
            startLoad();
          }
        },
        { rootMargin: '240px' },
      );
      io.observe(el);
    } else {
      startLoad();
    }

    return () => {
      alive = false;
      io?.disconnect();
    };
  }, [code, totalInCountry]);

  // Load or upgrade to the full `<A2>.json` shard the moment the visitor focuses/types in search
  // or requests more than the 80-church `*-top.json` preview.
  const ensureFullShard = () => {
    if ((hasFullShard && rows.length > 0) || loadingFull || totalInCountry === 0) return;
    setLoadingFull(true);
    loadCountryLeadsFull(code)
      .then((full) => {
        setRows(full);
        setHasFullShard(true);
        setLoading(false);
        setLoadingFull(false);
      })
      .catch(() => {
        setLoading(false);
        setLoadingFull(false);
      });
  };

  const { matches, totalMatches } = useMemo(
    () => filterChurchTuples(rows, query, limit),
    [rows, query, limit],
  );

  if (EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(code)) {
    return null;
  }

  const unlistedUrl = buildOpenChurchClaimUrl({ countryName: country.name });
  const formattedTotal = totalInCountry.toLocaleString('en-US');
  const effectiveTotalMatches = !query.trim() && !hasFullShard ? totalInCountry : totalMatches;
  const canShowMore = matches.length < effectiveTotalMatches;

  return (
    <section ref={sectionRef} id="free-websites" className="leads" aria-labelledby="free-websites-title">
      <header className="leads__head">
        <p className="leads__eyebrow">Free Church Websites</p>
        <h3 id="free-websites-title" className="leads__title">
          {totalInCountry > 0
            ? `${formattedTotal} ${totalInCountry === 1 ? 'church' : 'churches'} in ${country.name} without a website`
            : `Free church websites in ${country.name}`}
        </h3>
        <p className="leads__lede">
          Serve at a church in {country.name}, or know the pastor? Create its complete free website &amp; Pastor App in
          one tap.
        </p>
      </header>

      {totalInCountry > 0 && (
        <>
          <div className="leads__search">
            <label className="leads__label" htmlFor={searchInputId}>
              Find a church in {country.name}
            </label>
            <input
              id={searchInputId}
              type="search"
              className="search__input"
              placeholder={`Search church name or town in ${country.name}…`}
              value={query}
              onFocus={ensureFullShard}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE_SIZE);
                if (!hasFullShard) ensureFullShard();
              }}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {loading && rows.length === 0 ? (
            <p className="leads__status" role="status">
              Loading churches in {country.name}…
            </p>
          ) : matches.length > 0 ? (
            <>
              <p className="leads__count" aria-live="polite">
                {query.trim()
                  ? loadingFull
                    ? `Searching all ${formattedTotal} churches in ${country.name}…`
                    : `${totalMatches.toLocaleString('en-US')} matching ${totalMatches === 1 ? 'church' : 'churches'}`
                  : `Showing ${matches.length.toLocaleString('en-US')} of ${formattedTotal} churches`}
              </p>

              <ul className="leads__list">
                {matches.map((row, idx) => {
                  const name = row[0];
                  const town = row[1] ?? '';
                  const street = row[2] ?? '';
                  const locationLine = [town, street].filter(Boolean).join(' · ');
                  const claimUrl = buildOpenChurchClaimUrl({
                    name,
                    town,
                    street,
                    countryName: country.name,
                  });
                  return (
                    <li key={`${name}-${town}-${street}-${idx}`} className="leads__item">
                      <div className="leads__info">
                        <span className="leads__name">{name}</span>
                        {locationLine && <span className="leads__loc">{locationLine}</span>}
                      </div>
                      <a
                        className="leads__cta"
                        href={claimUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Get free website for ${name}${town ? ` in ${town}` : ''}`}
                      >
                        Get free website <span aria-hidden="true">→</span>
                      </a>
                    </li>
                  );
                })}
              </ul>

              {canShowMore && (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm leads__more"
                  onClick={() => {
                    const nextLimit = limit + PAGE_SIZE;
                    setLimit(nextLimit);
                    if (!hasFullShard && nextLimit > rows.length) {
                      ensureFullShard();
                    }
                  }}
                >
                  Show more churches in {country.name}
                </button>
              )}
            </>
          ) : (
            <p className="leads__status">
              {loadingFull
                ? `Searching all ${formattedTotal} churches in ${country.name}…`
                : `No listed church matched “${query.trim()}” — you can still create its free website below.`}
            </p>
          )}
        </>
      )}

      <div className="leads__footer">
        <a className="leads__unlisted" href={unlistedUrl} target="_blank" rel="noopener noreferrer">
          Church not listed? Create a free website in {country.name} <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
