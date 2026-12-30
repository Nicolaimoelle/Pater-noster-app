import { describe, expect, it } from 'vitest';
import { getPrayer, PRAYERS } from '../data/prayers';
import { getSpeakingGuideLine, hasNonLatinScript } from './pronunciation';
import { applyPitchPreservingRate } from './speech';

describe('pronunciation speaking guides', () => {
  it('returns null for every Latin-script prayer line so authentic Latin texts are not duplicated', () => {
    const latinIds = ['en', 'la', 'da', 'de', 'fr', 'es-ES', 'es-419', 'sw', 'tl', 'vi', 'yo', 'is', 'mt', 'sm', 'to', 'fj'];
    for (const id of latinIds) {
      const prayer = getPrayer(id);
      for (const line of Object.values(prayer.lines)) {
        expect(getSpeakingGuideLine(line!, prayer.id)).toBeNull();
      }
    }
  });

  it('produces complete, 100% Latin-alphabet speaking guides across all 33 non-Latin prayer languages', () => {
    const nonLatinPrayers = PRAYERS.filter((p) =>
      Object.values(p.lines).some((line) => Boolean(line && hasNonLatinScript(line))),
    );
    expect(nonLatinPrayers.length).toBeGreaterThanOrEqual(33);

    for (const prayer of nonLatinPrayers) {
      for (const [seg, text] of Object.entries(prayer.lines)) {
        const guide = getSpeakingGuideLine(text!, prayer.id);
        expect(guide, `${prayer.id}.${seg} should return a speaking guide`).toBeTruthy();
        expect(
          hasNonLatinScript(guide!),
          `${prayer.id}.${seg} had unromanized characters in: ${guide}`,
        ).toBe(false);
      }
    }
  });

  it('accurately romanizes Gospel Greek rough breathings, Hebrew niqqud, and Korean Hangul liaison', () => {
    expect(getSpeakingGuideLine(getPrayer('el').lines.address!, 'el')).toBe('Pater hēmōn ho en tois ouranois;');
    expect(getSpeakingGuideLine(getPrayer('el').lines.deliver!, 'el')).toBe('alla rhysai hēmas apo tou ponērou.');

    expect(getSpeakingGuideLine(getPrayer('he').lines.address!, 'he')).toBe('Avinu shebashamayim,');
    expect(getSpeakingGuideLine(getPrayer('he').lines.name!, 'he')).toBe('Yitkadesh shimkha,');

    expect(getSpeakingGuideLine(getPrayer('ko').lines.address!, 'ko')).toBe('Haneure gyesin uri abeoji,');
    expect(getSpeakingGuideLine(getPrayer('ko').lines.amen!, 'ko')).toBe('Amen.');
  });

  it('provides curated vowelized phonetics, Pinyin, and Romaji for Arabic, Persian, Urdu, Chinese, Japanese, Thai, and Burmese', () => {
    expect(getSpeakingGuideLine(getPrayer('ar').lines.address!, 'ar')).toBe('Abānā lladhī fī s-samāwāt,');
    expect(getSpeakingGuideLine(getPrayer('fa').lines.address!, 'fa')).toBe('Ey Pedar-e mā ke dar āsemānī,');
    expect(getSpeakingGuideLine(getPrayer('ur').lines.amen!, 'ur')).toBe('Āmīn.');
    expect(getSpeakingGuideLine(getPrayer('zh-Hans').lines.address!, 'zh-Hans')).toBe('Wǒmen de Tiānfù,');
    expect(getSpeakingGuideLine(getPrayer('zh-Hant').lines.name!, 'zh-Hant')).toBe('yuàn Nǐ de míng shòu xiǎnyáng;');
    expect(getSpeakingGuideLine(getPrayer('ja').lines.address!, 'ja')).toBe(
      'Ten ni orareru watashitachi no Chichi yo,',
    );
    expect(getSpeakingGuideLine(getPrayer('th').lines.amen!, 'th')).toBe('Āmēn.');
    expect(getSpeakingGuideLine(getPrayer('my').lines.amen!, 'my')).toBe('Āmin.');
  });

  it('handles Cyrillic, Amharic fidel, Armenian, Georgian, and Indic abugidas deterministically', () => {
    expect(getSpeakingGuideLine(getPrayer('ru').lines.address!, 'ru')).toBe('Otche nash, sushchiy na nebesakh!');
    expect(getSpeakingGuideLine(getPrayer('sr').lines.address!, 'sr')).toBe('Oče naš, koji si na nebesima,');
    expect(getSpeakingGuideLine(getPrayer('am').lines.address!, 'am')).toBe('Abatachin hoy besemayat yemitinor');
    expect(getSpeakingGuideLine(getPrayer('hy').lines.address!, 'hy')).toBe('Hayr mer vor herkins es,');
    expect(getSpeakingGuideLine(getPrayer('ka').lines.address!, 'ka')).toBe('Mamao chveno, romeli khar tsata shina,');
    expect(getSpeakingGuideLine(getPrayer('hi').lines.amen!, 'hi')).toBe('Āmīn.');
    expect(getSpeakingGuideLine(getPrayer('pa').lines.amen!, 'pa')).toBe('Āmīn.');
    expect(getSpeakingGuideLine(getPrayer('ml').lines.amen!, 'ml')).toBe('Āmēn.');
    expect(getSpeakingGuideLine(getPrayer('si').lines.amen!, 'si')).toBe('Āmen.');
  });

  it('applies pitch-preserving slow playback rate (0.75x) cleanly to HTMLAudioElement', () => {
    const fakeAudio = {
      playbackRate: 1,
      preservesPitch: false,
      mozPreservesPitch: false,
      webkitPreservesPitch: false,
    } as unknown as HTMLAudioElement & { mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean };

    applyPitchPreservingRate(fakeAudio, 0.75);
    expect(fakeAudio.playbackRate).toBe(0.75);
    expect(fakeAudio.preservesPitch).toBe(true);
    expect(fakeAudio.mozPreservesPitch).toBe(true);
    expect(fakeAudio.webkitPreservesPitch).toBe(true);
  });
});
