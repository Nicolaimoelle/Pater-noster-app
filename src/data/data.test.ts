import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SEGMENTS } from './segments';
import { PRAYERS } from './prayers';
import { RECORDINGS_MANIFEST } from './recordings';
import { ELEVENLABS_UNSUPPORTED_IDS } from '../lib/recording-alignment';
import { COUNTRIES, NATION_LANGUAGES, flagEmoji, getNationContent, guessCountry } from './nations';

describe('prayer texts', () => {
  it('have unique ids', () => {
    const ids = PRAYERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PRAYERS.map((p) => [p.id, p] as const))('%s has every required line, and nothing extra', (_id, p) => {
    for (const s of SEGMENTS) {
      if (s.required) expect(p.lines[s.id]?.trim(), `${p.id}.${s.id}`).toBeTruthy();
    }
    const known = new Set(SEGMENTS.map((s) => s.id));
    for (const k of Object.keys(p.lines)) expect(known.has(k as never)).toBe(true);
  });

  it('are never marked reviewed without a person checking them', () => {
    // Change this list only when Nicolai or a trusted native speaker has checked a text.
    const reviewedByPerson: string[] = [];
    for (const p of PRAYERS) {
      expect(p.review === 'reviewed').toBe(reviewedByPerson.includes(p.id));
    }
  });

  it('recordings manifest only references known prayers, enforces kind="human"|"ai", and respects human review', () => {
    const knownIds = new Set(PRAYERS.map((p) => p.id));
    const reviewedRecordingsByPerson: string[] = [];
    for (const [id, entry] of Object.entries(RECORDINGS_MANIFEST)) {
      expect(knownIds.has(id), id).toBe(true);
      expect(entry.kind === 'human' || entry.kind === 'ai', id).toBe(true);
      if (entry.kind !== 'human') {
        expect(ELEVENLABS_UNSUPPORTED_IDS.has(id), id).toBe(false);
      }
      expect(entry.review === 'reviewed', id).toBe(reviewedRecordingsByPerson.includes(id));
    }
  });
});

describe('nations', () => {
  it('only point at prayer texts that exist', () => {
    const ids = new Set(PRAYERS.map((p) => p.id));
    for (const [a2, langs] of Object.entries(NATION_LANGUAGES)) {
      expect(langs.length, a2).toBeGreaterThan(0);
      for (const l of langs) expect(ids.has(l), `${a2} → ${l}`).toBe(true);
    }
  });

  it('only use real country codes', () => {
    const codes = new Set(COUNTRIES.map((c) => c.a2));
    for (const a2 of Object.keys(NATION_LANGUAGES)) expect(codes.has(a2), a2).toBe(true);
  });

  it('every country on the map can be opened', () => {
    const topo = JSON.parse(readFileSync('public/data/world-110m.json', 'utf8'));
    const mapCodes: string[] = topo.objects.countries.geometries.map((g: { properties: { a2?: string } }) => g.properties.a2).filter(Boolean);
    expect(mapCodes.length).toBeGreaterThan(170);
    for (const a2 of mapCodes) expect(getNationContent(a2), a2).toBeDefined();
  });

  it('falls back to English honestly', () => {
    const c = getNationContent('BT');
    expect(c?.usingFallback).toBe(true);
    expect(c?.prayers[0].id).toBe('en');
    expect(getNationContent('DK')?.usingFallback).toBe(false);
    expect(getNationContent('ET')?.usingFallback).toBe(false);
    expect(getNationContent('NP')?.usingFallback).toBe(false);
  });

  it('makes flags and guesses the home country', () => {
    expect(flagEmoji('DK')).toBe('🇩🇰');
    expect(guessCountry(['da-DK', 'en'])).toBe('DK');
    expect(guessCountry(['zh-Hant-TW'])).toBe('TW');
    expect(guessCountry(['en'])).toBeUndefined();
  });

  it('keeps public/data/our-father.json in sync with prayers and nation mappings', () => {
    const shared = JSON.parse(readFileSync('public/data/our-father.json', 'utf8'));
    expect(shared.prayers.map((p: { id: string }) => p.id)).toEqual(PRAYERS.map((p) => p.id));
    expect(shared.nations).toEqual(NATION_LANGUAGES);
  });
});

describe('autopilot wave 5 job pack', () => {
  it('targets only unlocked eligible pools and enforces NotebookLM, Studio WebP, and Suno safety gates', () => {
    const pack = JSON.parse(readFileSync('autopilot/paternoster-wave5-jobs.json', 'utf8'));
    const allowedPools = new Set([1, 2, 3, 5, 6, 10, 'suno', 'archive']);
    const lockedPools = new Set([4, 7, 9]);

    expect(pack.project).toBe('paternoster');
    expect(pack.target_inbox).toBe('/workspace/playbrand-autopilot/project-inboxes/paternoster/pending/');
    expect(Array.isArray(pack.jobs)).toBe(true);
    expect(pack.jobs.length).toBeGreaterThanOrEqual(5);

    const ids = new Set<string>();
    for (const job of pack.jobs) {
      expect(ids.has(job.id), job.id).toBe(false);
      ids.add(job.id);
      expect(allowedPools.has(job.pool), `${job.id} pool ${String(job.pool)}`).toBe(true);
      expect(lockedPools.has(job.pool), `${job.id} locked pool ${String(job.pool)}`).toBe(false);

      if (job.pool === 2) {
        expect(job.constraints?.reuse_existing_notebook).toBe(true);
        expect(job.constraints?.new_notebooks_allowed).toBe(0);
      }
      if (job.pool === 3) {
        expect(job.constraints?.max_bytes_per_webp).toBeLessThanOrEqual(71680);
        expect(job.constraints?.allow_embedded_text_or_watermarks).toBe(false);
      }
      if (job.pool === 'suno') {
        expect(job.approval_gated).toBe(true);
        expect(job.constraints?.default_muted).toBe(true);
      }
    }
  });
});
