import { describe, expect, it } from 'vitest';
import { PRAYERS } from '../data/prayers';
import { SEGMENTS } from '../data/segments';
import {
  alignPrayerLines,
  buildRecordingPrompt,
  DEFAULT_PRAYER_AUDIO_TAG,
  ELEVENLABS_UNSUPPORTED_IDS,
  findActiveLineIndex,
  resolveElevenLabsLanguageCode,
  type CharacterAlignment,
  type PrayerSegmentLine,
} from './recording-alignment';
import { alignRecordedTimingsToSegments } from './speech';

function mockCharAlignment(text: string, charDur = 0.08, pauseOnNewline = 0.35): CharacterAlignment {
  const chars = Array.from(text);
  const starts: number[] = [];
  const ends: number[] = [];
  let t = 0.12; // Realistic leading breath before first phoneme
  for (const ch of chars) {
    const dur = ch === '\n' ? pauseOnNewline : ch === ' ' ? 0.04 : charDur;
    starts.push(Number(t.toFixed(4)));
    t += dur;
    ends.push(Number(t.toFixed(4)));
  }
  return {
    characters: chars,
    character_start_times_seconds: starts,
    character_end_times_seconds: ends,
  };
}

describe('buildRecordingPrompt', () => {
  it('joins lines with single newlines and computes Unicode code-point spans', () => {
    const lines: PrayerSegmentLine[] = [
      { segment: 'address', text: '  Our Father,  ' },
      { segment: 'name', text: 'hallowed be thy name;' },
      { segment: 'amen', text: 'Amen.' },
    ];
    const { text, spans } = buildRecordingPrompt(lines);
    expect(text).toBe('Our Father,\nhallowed be thy name;\nAmen.');
    const cps = Array.from(text);
    for (const sp of spans) {
      expect(cps.slice(sp.codePointStart, sp.codePointEnd).join('')).toBe(sp.text);
    }
  });

  it('rejects empty line lists or blank segments', () => {
    expect(() => buildRecordingPrompt([])).toThrow(/zero prayer lines/);
    expect(() => buildRecordingPrompt([{ segment: 'amen', text: '   ' }])).toThrow(/empty text/);
  });
});

describe('alignPrayerLines', () => {
  it('computes accurate monotonic timings per prayer line and excludes inter-line newline pauses', () => {
    const danish = PRAYERS.find((p) => p.id === 'da')!;
    const lines: PrayerSegmentLine[] = SEGMENTS.filter((s) => danish.lines[s.id]).map((s) => ({
      segment: s.id,
      text: danish.lines[s.id]!,
    }));
    const { text } = buildRecordingPrompt(lines);
    const alignment = mockCharAlignment(text, 0.05, 0.4);

    const timings = alignPrayerLines(lines, alignment);
    expect(timings).toHaveLength(lines.length);
    expect(timings.map((t) => t.segment)).toEqual(lines.map((l) => l.segment));

    for (let i = 0; i < timings.length; i++) {
      expect(timings[i].start).toBeGreaterThanOrEqual(0);
      expect(timings[i].end).toBeGreaterThan(timings[i].start);
      if (i > 0) {
        // The 0.4s newline pause sits cleanly between line[i-1].end and line[i].start.
        expect(timings[i].start - timings[i - 1].end).toBeCloseTo(0.4, 2);
      }
    }
  });

  it('survives Arabic diacritic stripping and curly apostrophe normalization within newline-delimited lines', () => {
    const lines: PrayerSegmentLine[] = [
      { segment: 'address', text: 'أبانا الذي في السماوات،' },
      { segment: 'name', text: 'ليتقدّس اسمك،' },
      { segment: 'bread', text: 'Donne-nous aujourd’hui' },
      { segment: 'amen', text: 'آمين.' },
    ];
    // Simulate ElevenLabs stripping Arabic shadda (\u0651) and normalizing ’ -> '
    const normalizedByApi = [
      'أبانا الذي في السماوات،',
      'ليتقدس اسمك،',
      "Donne-nous aujourd'hui",
      'آمين.',
    ].join('\n');

    const timings = alignPrayerLines(lines, mockCharAlignment(normalizedByApi, 0.06, 0.3));
    expect(timings).toHaveLength(4);
    expect(timings[0].segment).toBe('address');
    expect(timings[1].start).toBeGreaterThan(timings[0].end);
    expect(timings[2].start).toBeGreaterThan(timings[1].end);
    expect(timings[3].start).toBeGreaterThan(timings[2].end);
  });

  it('aligns via normalized character cursor even if newlines are replaced with spaces', () => {
    const lines: PrayerSegmentLine[] = [
      { segment: 'address', text: '天におられるわたしたちの父よ、' },
      { segment: 'name', text: 'み名が聖とされますように。' },
      { segment: 'amen', text: 'アーメン。' },
    ];
    const spaceJoined = lines.map((l) => l.text).join(' ');
    const timings = alignPrayerLines(lines, mockCharAlignment(spaceJoined, 0.1, 0.1));

    expect(timings).toHaveLength(3);
    expect(timings[0].start).toBeCloseTo(0.12, 2);
    expect(timings[1].start).toBeGreaterThan(timings[0].end);
    expect(timings[2].start).toBeGreaterThan(timings[1].end);
  });

  it('handles multi-character grapheme tokens and clamps slight timestamp overlaps', () => {
    const lines: PrayerSegmentLine[] = [
      { segment: 'address', text: 'Hi' },
      { segment: 'amen', text: 'Amen' },
    ];
    const alignment: CharacterAlignment = {
      characters: ['Hi', '\n', 'Am', 'en'],
      character_start_times_seconds: [0.1, 0.3, 0.45, 0.44], // slight jitter on 'en'
      character_end_times_seconds: [0.3, 0.46, 0.6, 0.85],
    };
    const timings = alignPrayerLines(lines, alignment);
    expect(timings).toEqual([
      { segment: 'address', start: 0.1, end: 0.3 },
      { segment: 'amen', start: 0.45, end: 0.85 },
    ]);
  });

  it('rejects malformed alignment payloads clearly', () => {
    const lines: PrayerSegmentLine[] = [{ segment: 'amen', text: 'Amen.' }];
    expect(() =>
      alignPrayerLines(lines, {
        characters: [],
        character_start_times_seconds: [],
        character_end_times_seconds: [],
      }),
    ).toThrow(/empty characters/);

    expect(() =>
      alignPrayerLines(lines, {
        characters: ['A'],
        character_start_times_seconds: [0, 0.1],
        character_end_times_seconds: [0.1],
      }),
    ).toThrow(/length mismatch/);

    expect(() =>
      alignPrayerLines(lines, {
        characters: ['A'],
        character_start_times_seconds: [Number.NaN],
        character_end_times_seconds: [0.1],
      }),
    ).toThrow(/non-finite/);
  });
});

describe('findActiveLineIndex & alignRecordedTimingsToSegments', () => {
  const sample = [
    { segment: 'address' as const, start: 0.15, end: 2.1 },
    { segment: 'name' as const, start: 2.45, end: 4.0 },
    { segment: 'amen' as const, start: 4.3, end: 5.1 },
  ];

  it('tracks active line smoothly across leading breaths, inter-line pauses, and trailing tail', () => {
    expect(findActiveLineIndex([], 1)).toBeNull();
    expect(findActiveLineIndex(sample, -0.1)).toBeNull();
    expect(findActiveLineIndex(sample, Number.NaN)).toBeNull();

    // Leading breath before 0.15s highlights line 0 immediately
    expect(findActiveLineIndex(sample, 0)).toBe(0);
    expect(findActiveLineIndex(sample, 0.15)).toBe(0);
    // Breath gap between 2.1s and 2.45s keeps line 0 steady (no flicker)
    expect(findActiveLineIndex(sample, 2.3)).toBe(0);
    // Switches cleanly at 2.45s
    expect(findActiveLineIndex(sample, 2.45)).toBe(1);
    expect(findActiveLineIndex(sample, 4.29)).toBe(1);
    expect(findActiveLineIndex(sample, 4.3)).toBe(2);
    expect(findActiveLineIndex(sample, 5.5)).toBe(2);
  });

  it('maps recorded timings by segment id', () => {
    const mapped = alignRecordedTimingsToSegments(['address', 'amen'], sample);
    expect(mapped).toEqual([
      { segment: 'address', start: 0.15, end: 2.1 },
      { segment: 'amen', start: 4.3, end: 5.1 },
    ]);
  });
});

describe('resolveElevenLabsLanguageCode', () => {
  const OFFICIAL_ELEVEN_V4_CODES = new Set([
    'en', 'da', 'es', 'fr', 'de', 'it', 'pt', 'nl', 'sv', 'no', 'fi', 'pl',
    'cs', 'hu', 'hr', 'ro', 'el', 'ru', 'uk', 'ar', 'sw', 'fil', 'id', 'vi',
    'zh', 'ko', 'ja', 'bn', 'ha', 'hi', 'lg', 'mg', 'ml', 'my', 'rw', 'ta',
    'te', 'th', 'ur', 'yo', 'zu', 'bg', 'sr', 'sk', 'sl', 'lt', 'lv', 'et',
    'af', 'tn', 'tr', 'hy', 'ka', 'fa', 'he', 'mr', 'gu', 'kn', 'pa', 'mk',
    'is', 'mt', 'be', 'si', 'mn', 'kk', 'am', 'ne', 'ms',
  ]);

  it('excludes unsupported Eleven v4 languages and maps tricky ISO codes (Filipino -> fil, Norwegian -> no, Chinese -> zh)', () => {
    for (const unsupported of ['la', 'ht', 'ig', 'tpi', 'xh', 'st', 'rn', 'sq', 'sm', 'to', 'fj']) {
      expect(resolveElevenLabsLanguageCode({ id: unsupported, lang: unsupported })).toBeNull();
    }
    expect(resolveElevenLabsLanguageCode({ id: 'tl', lang: 'fil-PH' })).toBe('fil');
    expect(resolveElevenLabsLanguageCode({ id: 'nb', lang: 'nb-NO' })).toBe('no');
    expect(resolveElevenLabsLanguageCode({ id: 'zh-Hans', lang: 'zh-CN' })).toBe('zh');
    expect(resolveElevenLabsLanguageCode({ id: 'zh-Hant', lang: 'zh-TW' })).toBe('zh');
    expect(resolveElevenLabsLanguageCode({ id: 'es-419', lang: 'es-419' })).toBe('es');
  });

  it('resolves every supported prayer in PRAYERS to a verified Eleven v4 language code', () => {
    expect(PRAYERS.length).toBe(82);
    for (const prayer of PRAYERS) {
      const code = resolveElevenLabsLanguageCode(prayer);
      if (ELEVENLABS_UNSUPPORTED_IDS.has(prayer.id)) {
        expect(code, prayer.id).toBeNull();
      } else {
        expect(code, prayer.id).toBeTruthy();
        expect(OFFICIAL_ELEVEN_V4_CODES.has(code!), `${prayer.id} -> ${code}`).toBe(true);
      }
    }
  });
});

describe('scripts/make-recordings.mjs CLI & Eleven v4 contemplative prayer tuning', () => {
  it('aligns leading Eleven v4 [softly, reverently] audio tags whether included or stripped by alignment', () => {
    const lines: PrayerSegmentLine[] = [
      { segment: 'address', text: 'Our Father, who art in heaven,' },
      { segment: 'name', text: 'hallowed be thy name;' },
      { segment: 'amen', text: 'Amen.' },
    ];
    const opts = { lineBreak: '\n\n', audioTag: DEFAULT_PRAYER_AUDIO_TAG };
    const { text, spans } = buildRecordingPrompt(lines, opts);
    expect(text).toBe('[softly, reverently]\n\nOur Father, who art in heaven,\n\nhallowed be thy name;\n\nAmen.');
    const cps = Array.from(text);
    for (const sp of spans) {
      expect(cps.slice(sp.codePointStart, sp.codePointEnd).join('')).toBe(sp.text);
    }

    // Mode A (live Eleven v4 `alignment`): literal `[softly, reverently]\n\n` prefix included across leading breath.
    const withTag = mockCharAlignment(text, 0.05, 0.35);
    const timingsFromTagged = alignPrayerLines(lines, withTag, opts);
    expect(timingsFromTagged).toHaveLength(3);
    expect(timingsFromTagged[0].start).toBeGreaterThan(0.5); // starts on 'O' of "Our Father", after silent tag breath
    expect(timingsFromTagged[1].start - timingsFromTagged[0].end).toBeCloseTo(0.7, 2);

    // Mode B (`normalized_alignment` where bracketed tag was stripped before line 1).
    const strippedText = lines.map((l) => l.text).join('\n\n');
    const timingsFromStripped = alignPrayerLines(lines, mockCharAlignment(strippedText, 0.05, 0.35), opts);
    expect(timingsFromStripped).toHaveLength(3);
    expect(timingsFromStripped[0].start).toBeCloseTo(0.12, 2);
    expect(timingsFromStripped[1].start - timingsFromStripped[0].end).toBeCloseTo(0.7, 2);
  });

  it('runs --dry-run without an API key, reports Eleven v4 stability 0.36 + [softly, reverently] tag, and protects kind="human" recordings even with --force', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync('bun', ['scripts/make-recordings.mjs', '--dry-run', '--force'], {
      encoding: 'utf8',
      env: { ...process.env, ELEVENLABS_API_KEY_RAW: '', ELEVENLABS_API_KEY: '' },
    });
    expect(out).toContain('model: eleven_v4');
    expect(out).toContain('stability: 0.36, tag: [softly, reverently]');
    expect(out).toContain(
      'Skipping 11 unsupported ElevenLabs prayer(s): la (Latin), ht (Haitian Creole), ig (Igbo), tpi (Tok Pisin), xh (Xhosa), st (Sesotho), rn (Kirundi), sq (Albanian), sm (Samoan), to (Tongan), fj (Fijian)',
    );
    expect(out).toContain('[skip (human)]  German');
    expect(out).toContain('Selected prayers:   71 (70 to generate,');
    expect(out).toContain('1 human protected)');
    expect(out).toContain('Total characters:   25498 (25095 to send now');
  });

  it('supports --sample (da, en, sw audition pack) and --only=<id> in --dry-run, and rejects unsupported languages (la, st)', async () => {
    const { execFileSync } = await import('node:child_process');
    const sampleOut = execFileSync('bun', ['scripts/make-recordings.mjs', '--sample', '--dry-run', '--force'], {
      encoding: 'utf8',
      env: { ...process.env, ELEVENLABS_API_KEY_RAW: '', ELEVENLABS_API_KEY: '' },
    });
    expect(sampleOut).toContain('Selected prayers:   3');
    expect(sampleOut).toContain('Total characters:   1036');

    const daOut = execFileSync('bun', ['scripts/make-recordings.mjs', '--only=da', '--dry-run', '--force'], {
      encoding: 'utf8',
      env: { ...process.env, ELEVENLABS_API_KEY_RAW: '', ELEVENLABS_API_KEY: '' },
    });
    expect(daOut).toContain('Selected prayers:   1');
    expect(daOut).toContain('Total characters:   356');

    expect(() =>
      execFileSync('bun', ['scripts/make-recordings.mjs', '--only=la', '--dry-run'], {
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    ).toThrow(/Latin/);

    expect(() =>
      execFileSync('bun', ['scripts/make-recordings.mjs', '--only=st', '--dry-run'], {
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    ).toThrow(/Sesotho/);
  });
});
