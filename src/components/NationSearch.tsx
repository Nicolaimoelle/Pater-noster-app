import { useId, useMemo, useState } from 'react';
import { COUNTRIES, hasOwnLanguage } from '../data/nations';
import { shortCountryName } from '../lib/daily-nation';

interface Props {
  onSelect: (a2: string) => void;
  autoFocus?: boolean;
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Every nation, including the small ones the map is too coarse to show. */
export default function NationSearch({ onSelect, autoFocus = false }: Props) {
  const [q, setQ] = useState('');
  const id = useId();
  const results = useMemo(() => {
    const f = fold(q.trim());
    if (!f) return [];
    return COUNTRIES.filter((c) => fold(c.name).includes(f) || fold(shortCountryName(c.name)).includes(f))
      .sort((a, b) => Number(!fold(cName(a.name)).startsWith(f)) - Number(!fold(cName(b.name)).startsWith(f)))
      .slice(0, 6);
  }, [q]);

  return (
    <div className="search">
      <label className="search__label" htmlFor={id}>
        Find a nation
      </label>
      <input
        id={id}
        className="search__input"
        type="search"
        placeholder="Type a country, e.g. Kenya"
        autoComplete="off"
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            onSelect(results[0].a2);
            setQ('');
          }
        }}
        aria-describedby={`${id}-status`}
      />
      <p id={`${id}-status`} className="sr-only" aria-live="polite">
        {q.trim() ? `${results.length} ${results.length === 1 ? 'nation' : 'nations'} found` : ''}
      </p>
      {results.length > 0 && (
        <ul className="search__results">
          {results.map((c) => (
            <li key={c.a2}>
              <button
                type="button"
                className="search__result"
                onClick={() => {
                  onSelect(c.a2);
                  setQ('');
                }}
              >
                <span className="crest crest--sm" aria-hidden="true">
                  {c.a2}
                </span>
                <span className="search__name">{shortCountryName(c.name)}</span>
                {!hasOwnLanguage(c.a2) && <span className="search__tag">English for now</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim() && results.length === 0 && <p className="search__empty">No nation found with that name.</p>}
    </div>
  );
}

function cName(name: string): string {
  return shortCountryName(name);
}
