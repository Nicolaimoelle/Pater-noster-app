import { describe, expect, it } from 'vitest';
import { getCountry } from '../data/nations';
import { getPrayer } from '../data/prayers';
import {
  buildLearningPathways,
  buildMemoryVeilTokens,
  EMPTY_LEARNING_STORE,
  getPrayerProgress,
  markEchoComplete,
  markRecallComplete,
  parseLearningStore,
  recordRecitationAttempt,
  summarizeLearningProgress,
} from './learning-journey';

describe('learning-journey progress store', () => {
  it('parses valid progress and survives corrupted storage safely', () => {
    expect(parseLearningStore(null)).toEqual({});
    expect(parseLearningStore('{broken')).toEqual({});
    expect(parseLearningStore('[]')).toEqual({});

    const parsed = parseLearningStore(
      JSON.stringify({
        da: { echoed: true, recalled: false, spokenFull: true, bestPct: 140 },
        '../bad': { echoed: true },
      }),
    );
    expect(parsed).toEqual({
      da: { echoed: true, recalled: false, spokenFull: true, bestPct: 100 },
    });
  });

  it('tracks the 3 small tasks per language and records bestPct monotonically', () => {
    const t0 = '2026-12-30T15:00:00.000Z';
    let store = markEchoComplete(EMPTY_LEARNING_STORE, 'el', t0);
    expect(getPrayerProgress(store, 'el')).toEqual({
      echoed: true,
      recalled: false,
      spokenFull: false,
      bestPct: 0,
    });

    store = markRecallComplete(store, 'el', t0);
    store = recordRecitationAttempt(store, 'el', 62, false, t0);
    expect(getPrayerProgress(store, 'el').spokenFull).toBe(false);
    expect(getPrayerProgress(store, 'el').bestPct).toBe(62);

    store = recordRecitationAttempt(store, 'el', 96, true, t0);
    expect(getPrayerProgress(store, 'el')).toEqual({
      echoed: true,
      recalled: true,
      spokenFull: true,
      bestPct: 96,
      completedAt: t0,
    });

    // Lower subsequent score never lowers bestPct or unsets spokenFull
    store = recordRecitationAttempt(store, 'el', 74, false, '2026-12-30T16:00:00.000Z');
    expect(getPrayerProgress(store, 'el').bestPct).toBe(96);
    expect(getPrayerProgress(store, 'el').spokenFull).toBe(true);
    expect(getPrayerProgress(store, 'el').completedAt).toBe(t0);

    expect(summarizeLearningProgress(store)).toEqual({
      startedLanguages: 1,
      completedTasks: 3,
      completedLanguages: 1,
    });
  });
});

describe('Memory Veil tokenizer', () => {
  it('veils every second content word while preserving punctuation and spaces', () => {
    const tokens = buildMemoryVeilTokens('Our Father, who art in heaven,', 'address');
    const rendered = tokens.map((t) => (t.veiledByDefault ? '_____' : t.text)).join('');
    expect(rendered).toBe('Our _____, who _____ in _____,');
  });

  it('veils single-word Amen lines and unspaced CJK / Thai lines without splitting combining marks', () => {
    const amenTokens = buildMemoryVeilTokens('Amen.', 'amen');
    expect(amenTokens.filter((t) => t.veiledByDefault)).toHaveLength(1);

    const zhTokens = buildMemoryVeilTokens('我们的天父，', 'zh');
    expect(zhTokens.some((t) => t.veiledByDefault)).toBe(true);
    expect(zhTokens.map((t) => t.text).join('')).toBe('我们的天父，');

    const thLine = getPrayer('th').lines.address!;
    const thTokens = buildMemoryVeilTokens(thLine, 'th');
    expect(thTokens.some((t) => t.veiledByDefault)).toBe(true);
    expect(thTokens.map((t) => t.text).join('')).toBe(thLine);
    // Ensure no token begins with a stray combining mark
    for (const tok of thTokens) {
      expect(/^\p{M}/u.test(tok.text)).toBe(false);
    }
  });
});

describe('Multi-language learning pathways', () => {
  it('builds Home & Neighbours, Sacred Roots, and World Church Voices with valid nations and progressive step labels', () => {
    let store = markEchoComplete(EMPTY_LEARNING_STORE, 'da');
    store = markEchoComplete(store, 'el');
    store = markRecallComplete(store, 'el');

    const pathways = buildLearningPathways(store, 'DK');
    expect(pathways.map((p) => p.id)).toEqual(['home-neighbours', 'sacred-roots', 'world-church']);

    const [home, roots, world] = pathways;
    expect(home.steps.map((s) => `${s.countryA2}:${s.prayerId}`)).toEqual(['DK:da', 'DE:de', 'SE:sv', 'GB:en']);
    expect(home.steps[0].nextTask).toBe('recall');
    expect(home.steps[0].nextTaskLabel).toBe('2. Memory veil');

    expect(roots.steps.map((s) => `${s.countryA2}:${s.prayerId}`)).toEqual(['GR:el', 'VA:la', 'IL:he']);
    expect(roots.steps[0].nextTask).toBe('speak');
    expect(roots.steps[0].nextTaskLabel).toBe('3. Speak or sing');

    expect(world.steps.map((s) => `${s.countryA2}:${s.prayerId}`)).toEqual([
      'KE:sw',
      'MX:es-419',
      'BR:pt',
      'PH:tl',
      'ET:am',
      'KR:ko',
    ]);

    for (const pathway of pathways) {
      for (const step of pathway.steps) {
        expect(getCountry(step.countryA2)).toBeDefined();
        expect(getPrayer(step.prayerId)).toBeDefined();
      }
    }
  });
});
