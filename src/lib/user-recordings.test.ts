import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { isBibleTranslationTradition } from '../components/NationPanel';
import { getPrayer } from '../data/prayers';
import { getRecordingManifestEntry, hasRecording, isHumanRecording, RECORDINGS_MANIFEST } from '../data/recordings';
import { SEGMENTS } from '../data/segments';
import type { PrayerSegmentLine, RecordingMetadata } from './recording-alignment';
import {
  buildUserRecordingMetadata,
  canRecordHumanVoice,
  clearMemoryUserRecordingsForTests,
  deleteUserRecording,
  extensionForMimeType,
  finalizeTapLineTimings,
  getUserRecording,
  HUMAN_AUDIO_DB_NAME,
  HUMAN_AUDIO_STORE_NAME,
  pickSupportedRecordingMimeType,
  saveUserRecording,
  type UserVoiceRecording,
} from './user-recordings';

describe('pickSupportedRecordingMimeType & extensionForMimeType', () => {
  it('selects webm opus on Chrome/Android, m4a on iOS Safari, and ogg on Firefox', () => {
    expect(pickSupportedRecordingMimeType((m) => m === 'audio/webm;codecs=opus')).toEqual({
      mimeType: 'audio/webm;codecs=opus',
      ext: 'webm',
    });
    expect(pickSupportedRecordingMimeType((m) => m === 'audio/mp4')).toEqual({
      mimeType: 'audio/mp4',
      ext: 'm4a',
    });
    expect(pickSupportedRecordingMimeType((m) => m === 'audio/ogg;codecs=opus')).toEqual({
      mimeType: 'audio/ogg;codecs=opus',
      ext: 'ogg',
    });
    expect(pickSupportedRecordingMimeType(() => false)).toEqual({
      mimeType: '',
      ext: 'webm',
    });

    expect(extensionForMimeType('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionForMimeType('audio/mp4')).toBe('m4a');
    expect(extensionForMimeType('audio/x-m4a')).toBe('m4a');
    expect(extensionForMimeType('audio/ogg')).toBe('ogg');
  });

  it('returns false for canRecordHumanVoice in non-browser node environment', () => {
    expect(canRecordHumanVoice()).toBe(false);
  });
});

describe('finalizeTapLineTimings', () => {
  const sampleLines: PrayerSegmentLine[] = [
    { segment: 'address', text: 'Our Father, who art in heaven,' },
    { segment: 'name', text: 'hallowed be thy name;' },
    { segment: 'kingdom', text: 'thy kingdom come;' },
    { segment: 'amen', text: 'Amen.' },
  ];

  it('preserves exact human tap-along timestamps across all lines', () => {
    const timings = finalizeTapLineTimings(sampleLines, [0, 2.4, 4.8, 7.1], 8.2);
    expect(timings).toEqual([
      { segment: 'address', start: 0, end: 2.4 },
      { segment: 'name', start: 2.4, end: 4.8 },
      { segment: 'kingdom', start: 4.8, end: 7.1 },
      { segment: 'amen', start: 7.1, end: 8.2 },
    ]);
  });

  it('distributes remaining untapped lines proportionally by character length', () => {
    // User tapped line 0 (0s) and line 1 (3.0s), then kept praying through line 2 & 3 without tapping.
    const timings = finalizeTapLineTimings(sampleLines, [0, 3.0], 10.0);
    expect(timings).toHaveLength(4);
    expect(timings[0]).toEqual({ segment: 'address', start: 0, end: 3.0 });
    expect(timings[1].start).toBe(3.0);
    expect(timings[2].start).toBeGreaterThan(timings[1].start);
    expect(timings[3].start).toBeGreaterThan(timings[2].start);
    expect(timings[3].end).toBe(10.0);
    // Longer lines ("hallowed be thy name;" = 21 chars) get more time than "Amen." (5 chars).
    const durName = timings[1].end - timings[1].start;
    const durAmen = timings[3].end - timings[3].start;
    expect(durName).toBeGreaterThan(durAmen * 2);
  });

  it('handles zero-tap recordings and clamps out-of-order tap jitters safely', () => {
    const zeroTap = finalizeTapLineTimings(sampleLines, [], 12.0);
    expect(zeroTap[0].start).toBe(0);
    expect(zeroTap[3].end).toBe(12.0);
    for (let i = 0; i < zeroTap.length; i++) {
      expect(zeroTap[i].end).toBeGreaterThan(zeroTap[i].start);
      if (i > 0) expect(zeroTap[i].start).toBe(zeroTap[i - 1].end);
    }

    const jittered = finalizeTapLineTimings(sampleLines, [0.5, 9.9, 2.0, 99.0], 5.0);
    expect(jittered[0].start).toBe(0);
    for (let i = 0; i < jittered.length; i++) {
      expect(jittered[i].end).toBeGreaterThan(jittered[i].start);
      expect(jittered[i].end).toBeLessThanOrEqual(5.0);
    }
  });
});

describe('saveUserRecording, getUserRecording, deleteUserRecording & IndexedDB flow', () => {
  beforeEach(() => {
    clearMemoryUserRecordingsForTests();
  });

  const makeSampleRecord = (prayerId = 'da'): UserVoiceRecording => ({
    prayerId,
    lang: 'da-DK',
    mimeType: 'audio/webm;codecs=opus',
    blob: new Blob(['human-audio-bytes'], { type: 'audio/webm;codecs=opus' }),
    durationSec: 21.4,
    createdAt: '2026-12-30T14:00:00.000Z',
    lines: [
      { segment: 'address', start: 0, end: 2.5 },
      { segment: 'amen', start: 2.5, end: 3.4 },
    ],
  });

  it('round-trips human voice recordings and builds human RecordingMetadata', async () => {
    const rec = makeSampleRecord('da');
    expect(await getUserRecording('da')).toBeNull();
    await saveUserRecording(rec);

    const loaded = await getUserRecording('da');
    expect(loaded?.prayerId).toBe('da');
    expect(loaded?.durationSec).toBe(21.4);
    expect(loaded?.blob.size).toBeGreaterThan(0);

    const meta = buildUserRecordingMetadata(rec);
    expect(meta).toMatchObject({
      id: 'da',
      lang: 'da-DK',
      kind: 'human',
      review: 'needs-review',
      lines: rec.lines,
    });

    await deleteUserRecording('da');
    expect(await getUserRecording('da')).toBeNull();
  });

  it('persists through an IDBFactory object store named pn.human-audio.v1', async () => {
    const backing = new Map<string, UserVoiceRecording>();
    let openedDbName = '';
    let createdStoreName = '';

    const mockIdb = {
      open(name: string) {
        openedDbName = name;
        const req: Record<string, unknown> = {};
        queueMicrotask(() => {
          const db = {
            objectStoreNames: { contains: () => createdStoreName === HUMAN_AUDIO_STORE_NAME },
            createObjectStore(storeName: string) {
              createdStoreName = storeName;
            },
            close() {},
            transaction(_store: string, _mode: string) {
              const tx: Record<string, unknown> = {};
              const store = {
                put(val: UserVoiceRecording) {
                  backing.set(val.prayerId, val);
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                },
                get(key: string) {
                  const getReq: Record<string, unknown> = { result: backing.get(key) };
                  queueMicrotask(() => {
                    (getReq.onsuccess as (() => void) | undefined)?.();
                    (tx.oncomplete as (() => void) | undefined)?.();
                  });
                  return getReq;
                },
                delete(key: string) {
                  backing.delete(key);
                  queueMicrotask(() => (tx.oncomplete as (() => void) | undefined)?.());
                },
              };
              tx.objectStore = () => store;
              return tx;
            },
          };
          req.result = db;
          (req.onupgradeneeded as (() => void) | undefined)?.();
          (req.onsuccess as (() => void) | undefined)?.();
        });
        return req;
      },
    } as unknown as IDBFactory;

    const rec = makeSampleRecord('sw');
    await saveUserRecording(rec, mockIdb);
    expect(openedDbName).toBe(HUMAN_AUDIO_DB_NAME);
    expect(createdStoreName).toBe(HUMAN_AUDIO_STORE_NAME);
    expect(backing.has('sw')).toBe(true);

    clearMemoryUserRecordingsForTests();
    const fetched = await getUserRecording('sw', mockIdb);
    expect(fetched?.prayerId).toBe('sw');

    await deleteUserRecording('sw', mockIdb);
    expect(backing.has('sw')).toBe(false);
  });
});

describe('bundled Wikimedia Commons human recordings & PN-01 provenance honesty', () => {
  it('bundles verified Public Domain human recordings for Latin (la) and German (de) with valid timings', () => {
    for (const id of ['la', 'de'] as const) {
      expect(hasRecording(id)).toBe(true);
      expect(isHumanRecording(id)).toBe(true);
      const entry = getRecordingManifestEntry(id);
      expect(entry?.kind).toBe('human');
      expect(entry?.license).toBe('Public domain');
      expect(RECORDINGS_MANIFEST[id]).toBeDefined();

      const mp3Path = resolve(process.cwd(), `public/audio/${id}.mp3`);
      const jsonPath = resolve(process.cwd(), `public/audio/${id}.json`);
      expect(existsSync(mp3Path)).toBe(true);
      expect(statSync(mp3Path).size).toBeGreaterThan(50_000);

      const meta = JSON.parse(readFileSync(jsonPath, 'utf8')) as RecordingMetadata;
      expect(meta.id).toBe(id);
      expect(meta.kind).toBe('human');
      expect(meta.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(meta.license).toBe('Public domain');

      const prayer = getPrayer(id);
      const expectedSegments = SEGMENTS.filter((s) => prayer.lines[s.id]).map((s) => s.id);
      expect(meta.lines.map((l) => l.segment)).toEqual(expectedSegments);
      for (let i = 0; i < meta.lines.length; i++) {
        expect(meta.lines[i].end).toBeGreaterThan(meta.lines[i].start);
        if (i > 0) expect(meta.lines[i].start).toBeGreaterThanOrEqual(meta.lines[i - 1].end);
      }
    }
  });

  it('distinguishes Bible Scripture translations from church liturgical wordings (PN-01 suggestion #3)', () => {
    expect(isBibleTranslationTradition(getPrayer('ru').tradition)).toBe(true);
    expect(isBibleTranslationTradition(getPrayer('ig').tradition)).toBe(true);
    expect(isBibleTranslationTradition(getPrayer('ne').tradition)).toBe(true);
    expect(isBibleTranslationTradition(getPrayer('ms').tradition)).toBe(true);

    expect(isBibleTranslationTradition(getPrayer('la').tradition)).toBe(false);
    expect(isBibleTranslationTradition(getPrayer('da').tradition)).toBe(false);
    expect(isBibleTranslationTradition(getPrayer('fr').tradition)).toBe(false);
    expect(isBibleTranslationTradition(getPrayer('am').tradition)).toBe(false);
  });
});
