import rawLeadsIndex from '../../public/data/leads/index.json';

export type CompactChurchTuple =
  | readonly [name: string]
  | readonly [name: string, town: string]
  | readonly [name: string, town: string, street: string];

export interface LeadsIndex {
  total: number;
  topThreshold: number;
  countries: Readonly<Record<string, number>>;
}

export const EXCLUDED_PERSECUTION_RISK_COUNTRIES: ReadonlySet<string> = new Set([
  'KP',
  'SO',
  'YE',
  'LY',
  'ER',
  'AF',
  'IR',
  'SA',
  'MV',
  'MR',
  'TM',
]);

export const OPENCHURCH_BASE_URL = 'https://openchurch-africa.nicolaimoelgaard.workers.dev';
export const OPENCHURCH_NEW_URL = `${OPENCHURCH_BASE_URL}/new`;

function slugifyLeadName(name: string, town = ''): string {
  const raw = `${name} ${town}`
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return raw || 'church-fellowship';
}

/**
 * Builds the instant pre-built ready website URL (`/ready/:a2/:slug`) on OpenChurch Worldwide
 * so every one of the 441,658 churches already has a live website up and running before claiming.
 */
export function buildOpenChurchReadyUrl(params: {
  a2: string;
  name: string;
  town?: string;
  street?: string;
}): string {
  const code = params.a2.trim().toUpperCase();
  const name = params.name.trim();
  const town = params.town?.trim() ?? '';
  const street = params.street?.trim() ?? '';
  const slug = slugifyLeadName(name, town);
  const sp = new URLSearchParams();
  if (name) sp.set('n', name);
  if (town) sp.set('c', town);
  if (street) sp.set('a', street);
  const qs = sp.toString();
  return `${OPENCHURCH_BASE_URL}/ready/${encodeURIComponent(code)}/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`;
}

export const LEADS_INDEX: LeadsIndex = rawLeadsIndex as LeadsIndex;

export function getCountryLeadCount(a2: string): number {
  const code = a2.trim().toUpperCase();
  if (EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(code)) return 0;
  return LEADS_INDEX.countries[code] ?? 0;
}

export function hasTopLeadsShard(a2: string): boolean {
  return getCountryLeadCount(a2) > (LEADS_INDEX.topThreshold || 5000);
}

/**
 * Strips phone numbers, social URLs, coordinates, and empty trailing strings
 * to produce a compact privacy-safe `[name, town, street]` tuple.
 */
export function compactChurchRow(raw: {
  name?: unknown;
  town?: unknown;
  region?: unknown;
  street?: unknown;
}): CompactChurchTuple | null {
  const name = String(raw?.name ?? '').trim();
  if (!name) return null;
  const town = String(raw?.town || raw?.region || '').trim();
  const street = String(raw?.street ?? '').trim();
  if (street) return [name, town, street];
  if (town) return [name, town];
  return [name];
}

export function pickDiverseTopChurches(sortedRows: readonly CompactChurchTuple[], count = 80): CompactChurchTuple[] {
  if (sortedRows.length <= count) return [...sortedRows];
  const withTown = sortedRows.filter((r) => Boolean(r[1]));
  const pool = withTown.length >= count ? withTown : sortedRows;
  const picked: CompactChurchTuple[] = [];
  const usedIdx = new Set<number>();
  for (let i = 0; i < count; i++) {
    const idx = Math.min(pool.length - 1, Math.floor((i * pool.length) / count));
    if (!usedIdx.has(idx)) {
      usedIdx.add(idx);
      picked.push(pool[idx]);
    }
  }
  return picked;
}

/**
 * Builds the 1-tap OpenChurch self-serve free website builder URL for a listed
 * church (`#claim-card`) or an unlisted church in that nation.
 */
export function buildOpenChurchClaimUrl(params: {
  name?: string;
  town?: string;
  street?: string;
  countryName: string;
}): string {
  const name = params.name?.trim() ?? '';
  const town = params.town?.trim() ?? '';
  const street = params.street?.trim() ?? '';
  const countryName = params.countryName.trim();

  if (!name) {
    return `${OPENCHURCH_NEW_URL}?country=${encodeURIComponent(countryName)}`;
  }

  return `${OPENCHURCH_NEW_URL}?name=${encodeURIComponent(name)}&city=${encodeURIComponent(town)}&country=${encodeURIComponent(countryName)}&area=${encodeURIComponent(street)}`;
}

function foldSearchText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd');
}

/**
 * Filters compact `[name, town, street]` church tuples across name, town, and
 * street with diacritic-insensitive multi-word matching, returning at most
 * `limit` rows for a tiny 60fps DOM plus `totalMatches`.
 */
export function filterChurchTuples(
  rows: readonly CompactChurchTuple[],
  query: string,
  limit = 25,
): { matches: CompactChurchTuple[]; totalMatches: number } {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      matches: rows.slice(0, Math.max(0, limit)),
      totalMatches: rows.length,
    };
  }

  const tokens = foldSearchText(trimmed).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return {
      matches: rows.slice(0, Math.max(0, limit)),
      totalMatches: rows.length,
    };
  }

  const matched: CompactChurchTuple[] = [];
  let totalMatches = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const haystack = foldSearchText(`${row[0]} ${row[1] ?? ''} ${row[2] ?? ''}`);
    let ok = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!haystack.includes(tokens[t])) {
        ok = false;
        break;
      }
    }
    if (ok) {
      totalMatches++;
      if (matched.length < limit) {
        matched.push(row);
      }
    }
  }

  return { matches: matched, totalMatches };
}

const previewCache = new Map<string, Promise<CompactChurchTuple[]>>();
const fullCache = new Map<string, Promise<CompactChurchTuple[]>>();

function fetchTupleArray(path: string, cache: Map<string, Promise<CompactChurchTuple[]>>, key: string) {
  const hit = cache.get(key);
  if (hit) return hit;

  const req = fetch(path).then(async (res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status} loading church directory shard ${path}`);
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) throw new Error(`Malformed church directory shard ${path}`);
    return data as CompactChurchTuple[];
  });

  req.catch(() => {
    if (cache.get(key) === req) cache.delete(key);
  });
  cache.set(key, req);
  return req;
}

const LEADS_CACHE_VER = `v=${LEADS_INDEX.total}`;

export function loadCountryLeadsPreview(a2: string): Promise<CompactChurchTuple[]> {
  const code = a2.trim().toUpperCase();
  if (getCountryLeadCount(code) === 0) return Promise.resolve([]);
  // If the full shard is already cached in memory, return it immediately.
  const cachedFull = fullCache.get(code);
  if (cachedFull) return cachedFull;
  if (hasTopLeadsShard(code)) {
    return fetchTupleArray(`${import.meta.env.BASE_URL}data/leads/${code}-top.json?${LEADS_CACHE_VER}`, previewCache, code);
  }
  return loadCountryLeadsFull(code);
}

export function loadCountryLeadsFull(a2: string): Promise<CompactChurchTuple[]> {
  const code = a2.trim().toUpperCase();
  if (getCountryLeadCount(code) === 0) return Promise.resolve([]);
  return fetchTupleArray(`${import.meta.env.BASE_URL}data/leads/${code}.json?${LEADS_CACHE_VER}`, fullCache, code);
}
