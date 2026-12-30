import { getCountry } from '../data/nations';

/**
 * Extracts a valid ISO alpha-2 country code from `location.hash`.
 * Supports both `/?church=grace-nakuru#KE` and `/#KE?church=grace-nakuru`.
 */
export function parseCountryFromHash(hash: string): string | undefined {
  const code = hash.replace(/^#/, '').split('?')[0].trim().toUpperCase();
  return code && getCountry(code) ? code : undefined;
}

/**
 * Parses an optional `?church=<slug-or-name>` parameter for OpenChurch links
 * (`/?church=grace-nakuru#KE` or `/#KE?church=grace-nakuru`) and formats slugs
 * into a clean, human-readable church name.
 */
export function parseChurchGreeting(search: string, hash = ''): string | undefined {
  let raw = new URLSearchParams(search).get('church');
  if (!raw && hash.includes('?')) {
    raw = new URLSearchParams(hash.slice(hash.indexOf('?'))).get('church');
  }
  if (!raw) return undefined;

  // Strip control characters and collapse whitespace.
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned || !/[\p{L}\p{N}]/u.test(cleaned)) return undefined;

  const bounded = [...cleaned].slice(0, 60).join('');

  // Humanize lowercase URL slugs like "grace-nakuru" → "Grace Nakuru";
  // preserve explicit display names like "Grace Church Nakuru" or "St. Ansgar".
  const isSlug = !bounded.includes(' ') && /^[\p{Ll}\p{N}_-]+$/u.test(bounded);
  if (!isSlug) return bounded;

  return bounded
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => {
      const chars = [...word];
      return chars[0].toUpperCase() + chars.slice(1).join('');
    })
    .join(' ');
}
