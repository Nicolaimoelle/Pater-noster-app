import { useEffect, useId, useMemo, useState } from 'react';
import { COUNTRIES, getCountry, type Country } from '../data/nations';
import { shortCountryName } from '../lib/daily-nation';
import {
  buildOpenChurchClaimUrl,
  buildOpenChurchReadyUrl,
  EXCLUDED_PERSECUTION_RISK_COUNTRIES,
  filterChurchTuples,
  getCountryLeadCount,
  hasTopLeadsShard,
  LEADS_INDEX,
  loadCountryLeadsFull,
  loadCountryLeadsPreview,
  type CompactChurchTuple,
} from '../lib/leads';

interface Props {
  country: Country;
  onChangeCountry?: (a2: string) => void;
}

const PAGE_SIZE = 20;

const SAFE_LEAD_COUNTRIES = COUNTRIES.filter(
  (c) =>
    !EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(c.a2) &&
    getCountryLeadCount(c.a2) > 0 &&
    shortCountryName(c.name).trim().length > 0,
).sort((a, b) => shortCountryName(a.name).localeCompare(shortCountryName(b.name), 'en'));

export default function ChurchLeadsSection({ country, onChangeCountry }: Props) {
  const [activeCode, setActiveCode] = useState(() => {
    const upper = country.a2.toUpperCase();
    return EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(upper) || getCountryLeadCount(upper) === 0 ? 'DK' : upper;
  });

  useEffect(() => {
    const upper = country.a2.toUpperCase();
    if (!EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(upper) && getCountryLeadCount(upper) > 0) {
      setActiveCode(upper);
    }
  }, [country.a2]);

  const activeCountry = getCountry(activeCode) ?? country;
  const displayCountryName = shortCountryName(activeCountry.name);
  const totalInCountry = getCountryLeadCount(activeCode);
  const usesTopPreview = hasTopLeadsShard(activeCode);
  const countrySelectId = useId();
  const searchInputId = useId();

  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [rows, setRows] = useState<CompactChurchTuple[]>([]);
  const [hasFullShard, setHasFullShard] = useState(!usesTopPreview);
  const [loading, setLoading] = useState(totalInCountry > 0);
  const [loadingFull, setLoadingFull] = useState(false);

  useEffect(() => {
    setQuery('');
    setLimit(PAGE_SIZE);
    setRows([]);
    const needsTop = hasTopLeadsShard(activeCode);
    setHasFullShard(!needsTop);

    if (totalInCountry === 0) {
      setLoading(false);
      setLoadingFull(false);
      return;
    }

    let alive = true;
    setLoading(true);
    setLoadingFull(false);

    loadCountryLeadsPreview(activeCode)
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

    return () => {
      alive = false;
    };
  }, [activeCode, totalInCountry]);

  const ensureFullShard = () => {
    if ((hasFullShard && rows.length > 0) || loadingFull || totalInCountry === 0) return;
    setLoadingFull(true);
    loadCountryLeadsFull(activeCode)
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

  const unlistedUrl = buildOpenChurchClaimUrl({ countryName: displayCountryName });
  const formattedTotal = totalInCountry.toLocaleString('en-US');
  const worldwideTotal = LEADS_INDEX.total.toLocaleString('en-US');
  const effectiveTotalMatches = !query.trim() && !hasFullShard ? totalInCountry : totalMatches;
  const canShowMore = matches.length < effectiveTotalMatches;

  return (
    <section id="free-websites" className="leads" aria-labelledby="free-websites-title">
      <header className="leads__head">
        <p className="leads__eyebrow">Free Church Websites · {worldwideTotal} Verified Worldwide</p>
        <h2 id="free-websites-title" className="leads__title">
          {totalInCountry > 0
            ? `${formattedTotal} ${totalInCountry === 1 ? 'church' : 'churches'} in ${displayCountryName} without a website`
            : `Free church websites in ${displayCountryName}`}
        </h2>
        <p className="leads__lede">
          Every congregation already has a fast pre-built smartphone website, an old-phone 2G edition, and a printable
          A4 gate poster ready to open — with 1-tap activation for Pastor Studio and the Social Media Engine, free
          forever.
        </p>
      </header>

      <div className="leads__controls">
        <div className="leads__field">
          <label className="leads__label" htmlFor={countrySelectId}>
            Country
          </label>
          <select
            id={countrySelectId}
            className="search__input leads__select"
            value={activeCode}
            onChange={(e) => {
              const next = e.target.value;
              setActiveCode(next);
              onChangeCountry?.(next);
            }}
          >
            {SAFE_LEAD_COUNTRIES.map((c) => (
              <option key={c.a2} value={c.a2}>
                {shortCountryName(c.name)} ({getCountryLeadCount(c.a2).toLocaleString('en-US')})
              </option>
            ))}
          </select>
        </div>

        {totalInCountry > 0 && (
          <div className="leads__field">
            <label className="leads__label" htmlFor={searchInputId}>
              Church or town
            </label>
            <input
              id={searchInputId}
              type="search"
              className="search__input"
              placeholder="Search church or town…"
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
        )}
      </div>

      {totalInCountry > 0 && (
        <>
          {loading && rows.length === 0 ? (
            <p className="leads__status" role="status">
              Loading churches in {displayCountryName}…
            </p>
          ) : matches.length > 0 ? (
            <>
              <p className="leads__count" aria-live="polite">
                {query.trim()
                  ? loadingFull
                    ? `Searching all ${formattedTotal} churches in ${displayCountryName}…`
                    : `${totalMatches.toLocaleString('en-US')} matching ${totalMatches === 1 ? 'church' : 'churches'}`
                  : `Showing ${matches.length.toLocaleString('en-US')} of ${formattedTotal} ready church websites`}
              </p>

              <ul className="leads__list">
                {matches.map((row, idx) => {
                  const name = row[0];
                  const town = row[1] ?? '';
                  const street = row[2] ?? '';
                  const locationLine = [town, street].filter(Boolean).join(' · ');
                  const readyUrl = buildOpenChurchReadyUrl({
                    a2: activeCode,
                    name,
                    town,
                    street,
                  });
                  return (
                    <li key={`${name}-${town}-${street}-${idx}`} className="leads__item">
                      <div className="leads__info">
                        <span className="leads__name">{name}</span>
                        {locationLine && <span className="leads__loc">{locationLine}</span>}
                      </div>
                      <a
                        className="leads__cta"
                        href={readyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ready website for ${name}${town ? ` in ${town}` : ''}`}
                      >
                        Open ready site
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
                  Show more churches
                </button>
              )}
            </>
          ) : (
            <p className="leads__status">
              {loadingFull
                ? `Searching all ${formattedTotal} churches in ${displayCountryName}…`
                : `No listed church matched “${query.trim()}” — create its free website directly below.`}
            </p>
          )}
        </>
      )}

      <div className="leads__footer">
        <a className="leads__unlisted" href={unlistedUrl} target="_blank" rel="noopener noreferrer">
          Church not listed? Create a free website in {displayCountryName}
        </a>
      </div>
    </section>
  );
}
