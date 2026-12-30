import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildOpenChurchClaimUrl,
  compactChurchRow,
  EXCLUDED_PERSECUTION_RISK_COUNTRIES,
  filterChurchTuples,
  getCountryLeadCount,
  hasTopLeadsShard,
  LEADS_INDEX,
  pickDiverseTopChurches,
  type CompactChurchTuple,
} from './leads';

describe('LEADS_INDEX & privacy-safe edge shards', () => {
  it('indexes all 485,987 churches across 221 safe countries and excludes Tier-1 persecution-risk countries', () => {
    expect(LEADS_INDEX.total).toBe(485_987);
    const codes = Object.keys(LEADS_INDEX.countries);
    expect(codes.length).toBe(221);

    let sum = 0;
    for (const [code, count] of Object.entries(LEADS_INDEX.countries)) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(EXCLUDED_PERSECUTION_RISK_COUNTRIES.has(code)).toBe(false);
      expect(count).toBeGreaterThan(0);
      sum += count;
    }
    expect(sum).toBe(LEADS_INDEX.total);

    for (const restricted of EXCLUDED_PERSECUTION_RISK_COUNTRIES) {
      expect(getCountryLeadCount(restricted)).toBe(0);
      expect(existsSync(resolve(process.cwd(), `public/data/leads/${restricted}.json`))).toBe(false);
    }

    expect(getCountryLeadCount('DK')).toBeGreaterThan(1400);
    expect(hasTopLeadsShard('DK')).toBe(false);
    expect(hasTopLeadsShard('US')).toBe(true);
    expect(hasTopLeadsShard('BR')).toBe(true);
  });

  it('keeps generated country shards compact, under Cloudflare 25 MiB limit, and free of raw phone fields', () => {
    const dkPath = resolve(process.cwd(), 'public/data/leads/DK.json');
    const usTopPath = resolve(process.cwd(), 'public/data/leads/US-top.json');
    const usPath = resolve(process.cwd(), 'public/data/leads/US.json');

    if (existsSync(dkPath)) {
      const dkRaw = readFileSync(dkPath, 'utf8');
      expect(dkRaw).not.toContain('"phone"');
      expect(dkRaw).not.toContain('"social_url"');
      const dkRows = JSON.parse(dkRaw) as CompactChurchTuple[];
      expect(dkRows.length).toBe(getCountryLeadCount('DK'));
      for (const row of dkRows) {
        expect(Array.isArray(row)).toBe(true);
        expect(row.length).toBeGreaterThanOrEqual(1);
        expect(row.length).toBeLessThanOrEqual(3);
        expect(row[0].length).toBeGreaterThan(0);
        // Trailing empty strings must be stripped.
        expect(row[row.length - 1].length).toBeGreaterThan(0);
      }
    }

    if (existsSync(usTopPath)) {
      const topRows = JSON.parse(readFileSync(usTopPath, 'utf8')) as CompactChurchTuple[];
      expect(topRows).toHaveLength(80);
    }

    if (existsSync(usPath)) {
      expect(statSync(usPath).size).toBeLessThan(25 * 1024 * 1024);
    }
  });
});

describe('compactChurchRow & pickDiverseTopChurches', () => {
  it('strips phone numbers, socials, and empty trailing strings', () => {
    expect(
      compactChurchRow({
        name: "  St. Andrew's Church  ",
        town: 'Tangier',
        street: "Rue d'Angleterre",
      }),
    ).toEqual(["St. Andrew's Church", 'Tangier', "Rue d'Angleterre"]);

    expect(compactChurchRow({ name: 'Løjt Kirke', town: 'Aabenraa', street: '   ' })).toEqual([
      'Løjt Kirke',
      'Aabenraa',
    ]);
    expect(compactChurchRow({ name: 'Village Chapel', town: '', region: 'Jutland', street: '' })).toEqual([
      'Village Chapel',
      'Jutland',
    ]);
    expect(compactChurchRow({ name: 'Solo Chapel', town: '', street: '' })).toEqual(['Solo Chapel']);
    expect(compactChurchRow({ name: '   ', town: 'Aarhus' })).toBeNull();
  });

  it('samples diverse towns across a sorted country list', () => {
    const rows: CompactChurchTuple[] = Array.from({ length: 200 }, (_, i) => [
      `Church ${i}`,
      `Town ${String(i).padStart(3, '0')}`,
    ]);
    const picked = pickDiverseTopChurches(rows, 10);
    expect(picked).toHaveLength(10);
    expect(picked[0][1]).toBe('Town 000');
    expect(picked[9][1]).toBe('Town 180');
  });
});

describe('buildOpenChurchClaimUrl & filterChurchTuples', () => {
  it('builds exact 1-tap OpenChurch #claim-card and unlisted fallback URLs', () => {
    expect(
      buildOpenChurchClaimUrl({
        name: 'Sankt Ansgars Kirke',
        town: 'Aabenraa',
        street: 'Søndertorv 1',
        countryName: 'Denmark',
      }),
    ).toBe(
      'https://openchurch-africa.nicolaimoelgaard.workers.dev/new?name=Sankt%20Ansgars%20Kirke&city=Aabenraa&country=Denmark&area=S%C3%B8ndertorv%201#claim-card',
    );

    expect(buildOpenChurchClaimUrl({ countryName: 'Denmark' })).toBe(
      'https://openchurch-africa.nicolaimoelgaard.workers.dev/new?country=Denmark',
    );
  });

  it('filters churches diacritic-insensitively across name, town, and street with pagination limit', () => {
    const sample: CompactChurchTuple[] = [
      ['Sankt Ansgars Kirke', 'Aabenraa', 'Søndertorv 1'],
      ['Vor Frue Kirke', 'København', 'Nørregade 8'],
      ['Aarhus Domkirke', 'Aarhus', 'Store Torv'],
    ];

    expect(filterChurchTuples(sample, '', 2)).toEqual({
      matches: sample.slice(0, 2),
      totalMatches: 3,
    });

    // Diacritic-insensitive ("kobenhavn norregade" matches "København" + "Nørregade")
    const cph = filterChurchTuples(sample, 'kobenhavn norregade', 25);
    expect(cph.totalMatches).toBe(1);
    expect(cph.matches[0][0]).toBe('Vor Frue Kirke');

    const none = filterChurchTuples(sample, 'nonexistent parish', 25);
    expect(none.totalMatches).toBe(0);
    expect(none.matches).toEqual([]);
  });
});
