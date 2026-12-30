import { describe, expect, it } from 'vitest';
import { parseChurchGreeting, parseCountryFromHash } from './church';
import { addPrayer, EMPTY, ordinal, parseCounts } from './counts';
import { pickVoice } from './speech';

describe('counts', () => {
  it('adds prayers per nation and in total', () => {
    const a = addPrayer(addPrayer(EMPTY, 'DK'), 'DK');
    const b = addPrayer(a, 'KE');
    expect(b).toEqual({ total: 3, byNation: { DK: 2, KE: 1 } });
    expect(EMPTY).toEqual({ total: 0, byNation: {} });
  });

  it('survives broken or tampered storage', () => {
    expect(parseCounts(null)).toEqual(EMPTY);
    expect(parseCounts('not json')).toEqual(EMPTY);
    expect(parseCounts('{"total":-5,"byNation":{"DK":2,"bad":9,"KE":-1}}')).toEqual({ total: 2, byNation: { DK: 2 } });
    expect(parseCounts('{"total":10,"byNation":{"DK":2}}')).toEqual({ total: 10, byNation: { DK: 2 } });
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th',
    ]);
  });
});

describe('pickVoice', () => {
  const v = (lang: string, localService = true) => ({ lang, localService, name: lang }) as SpeechSynthesisVoice;

  it('prefers an exact match, then the same language', () => {
    expect(pickVoice([v('es-MX'), v('es-ES')], 'es-ES')?.lang).toBe('es-ES');
    expect(pickVoice([v('es-MX')], 'es-419')?.lang).toBe('es-MX');
    expect(pickVoice([v('en-US')], 'da-DK')).toBeUndefined();
  });

  it('finds Filipino voices listed as tl', () => {
    expect(pickVoice([v('tl-PH')], 'fil-PH')?.lang).toBe('tl-PH');
  });
});

describe('OpenChurch link parsing', () => {
  it('extracts country codes from plain hashes and hash+query links', () => {
    expect(parseCountryFromHash('#KE')).toBe('KE');
    expect(parseCountryFromHash('#ke')).toBe('KE');
    expect(parseCountryFromHash('#KE?church=grace-nakuru')).toBe('KE');
    expect(parseCountryFromHash('#ZZ')).toBeUndefined();
    expect(parseCountryFromHash('')).toBeUndefined();
  });

  it('formats church slugs and preserves explicit church display names safely', () => {
    expect(parseChurchGreeting('?church=grace-nakuru', '#KE')).toBe('Grace Nakuru');
    expect(parseChurchGreeting('', '#KE?church=st_marys_nairobi')).toBe('St Marys Nairobi');
    expect(parseChurchGreeting('?church=Grace+Church+Nakuru', '#KE')).toBe('Grace Church Nakuru');
    expect(parseChurchGreeting('?church=---', '#KE')).toBeUndefined();
    expect(parseChurchGreeting('', '#KE')).toBeUndefined();
  });
});
