import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPrayer } from '../data/prayers';
import { SEGMENTS } from '../data/segments';
import worker, { resetRateLimitForTests } from '../worker';
import { getSpeakingGuideLine } from './pronunciation';
import { evaluateRecitation } from './recitation-matcher';

function linesOf(prayerId: string) {
  const prayer = getPrayer(prayerId);
  return SEGMENTS.filter((s) => Boolean(prayer.lines[s.id])).map((s) => ({
    segment: s.id,
    text: prayer.lines[s.id]!,
    required: s.required,
  }));
}

describe('recitation-matcher', () => {
  it('verifies a full spoken or sung Ecclesiastical Latin Pater Noster with liturgical spelling & stretched sung vowels', () => {
    const lines = linesOf('la');
    const sungTranscript =
      'Paaater noster qui es in celis sanctificetur nomen tuum adveniat regnum tuum fiat voluntas tua sicut in celo et in terra panem nostrum cotidianum da nobis hodie et dimitte nobis debita nostra sicut et nos dimittimus debitoribus nostris et ne nos inducas in tentationem sed libera nos a malo aaameeen';

    const res = evaluateRecitation({
      lines,
      langId: 'la',
      transcript: sungTranscript,
    });

    expect(res.isComplete).toBe(true);
    expect(res.completenessPct).toBeGreaterThanOrEqual(95);
    expect(res.missingLineIds).toEqual([]);
    expect(res.spokenLineIds).toHaveLength(lines.length);
  });

  it('detects missing petitions without double-counting repeated words like "in heaven" onto unspoken lines', () => {
    const lines = linesOf('en');
    // Speak only the first 3 lines:
    const partial = 'Our Father who art in heaven, hallowed be thy name, thy kingdom come.';

    const res = evaluateRecitation({
      lines,
      langId: 'en',
      transcript: partial,
    });

    expect(res.isComplete).toBe(false);
    expect(res.spokenLineIds).toEqual(['address', 'name', 'kingdom']);
    expect(res.missingLineIds).toContain('will');
    expect(res.missingLineIds).toContain('bread');
    expect(res.missingLineIds).toContain('forgive');
    expect(res.completenessPct).toBeLessThan(50);
  });

  it('does not penalize omitting the optional liturgical doxology when all 9 required petitions are spoken', () => {
    const lines = linesOf('da'); // Danish includes optional `doxology`
    const withoutDoxology = lines
      .filter((l) => l.segment !== 'doxology')
      .map((l) => l.text)
      .join(' ');

    const res = evaluateRecitation({
      lines,
      langId: 'da',
      transcript: withoutDoxology,
    });

    expect(res.isComplete).toBe(true);
    expect(res.missingLineIds).toEqual([]);
    expect(res.completenessPct).toBeGreaterThanOrEqual(95);
  });

  it('matches non-Latin prayers from BOTH native script (Hanzi/Greek/Hebrew/Arabic) and phonetic Latin transcripts', () => {
    for (const id of ['zh-Hans', 'ja', 'el', 'he', 'ar', 'ko', 'th']) {
      const lines = linesOf(id);
      const nativeFull = lines.map((l) => l.text).join(' ');
      const nativeEval = evaluateRecitation({ lines, langId: id, transcript: nativeFull });
      expect(nativeEval.isComplete, `${id} native full transcript should complete`).toBe(true);
      expect(nativeEval.completenessPct).toBeGreaterThanOrEqual(95);

      const phoneticFull = lines.map((l) => getSpeakingGuideLine(l.text, id) ?? l.text).join(' ');
      const phoneticEval = evaluateRecitation({ lines, langId: id, transcript: phoneticFull });
      expect(phoneticEval.isComplete, `${id} phonetic speaking-guide transcript should complete`).toBe(true);
      expect(phoneticEval.completenessPct).toBeGreaterThanOrEqual(90);
    }
  });

  it('verifies full-prayer singing cadence when STT is unavailable for a rare language, while rejecting short clips', () => {
    const samoanLines = linesOf('sm');

    const fullSong = evaluateRecitation({
      lines: samoanLines,
      langId: 'sm',
      transcript: '',
      allowCadenceFallback: true,
      cadence: {
        durationSec: 34,
        voicedSec: 26,
        syllablePeaks: 135,
        phraseGroups: 9,
      },
    });
    expect(fullSong.mode).toBe('singing-cadence');
    expect(fullSong.isComplete).toBe(true);
    expect(fullSong.completenessPct).toBeGreaterThanOrEqual(75);

    const briefClip = evaluateRecitation({
      lines: samoanLines,
      langId: 'sm',
      transcript: '',
      allowCadenceFallback: true,
      cadence: {
        durationSec: 3,
        voicedSec: 1.8,
        syllablePeaks: 5,
        phraseGroups: 1,
      },
    });
    expect(briefClip.isComplete).toBe(false);
    expect(briefClip.completenessPct).toBe(0);
  });
});

describe('Worker POST /api/verify-recitation', () => {
  afterEach(() => {
    resetRateLimitForTests();
    vi.restoreAllMocks();
  });

  it('returns clean 503 client fallback when ELEVENLABS_API_KEY is unset in local dev', async () => {
    const form = new FormData();
    form.set('audio', new Blob(['fake-audio'], { type: 'audio/webm' }), 'recitation.webm');
    form.set('prayerId', 'la');

    const req = new Request('https://paternoster.example/api/verify-recitation', {
      method: 'POST',
      body: form,
    });
    const res = await worker.fetch(req, {});
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, fallback: 'client' });
  });

  it('calls ElevenLabs Scribe v3 and returns verified completeness without storing audio', async () => {
    const latinFull = linesOf('la')
      .map((l) => l.text)
      .join(' ');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          text: latinFull,
          language_code: 'lat',
          words: [
            { text: 'Pater', start: 0.1, end: 0.5, type: 'word' },
            { text: 'noster', start: 0.55, end: 1.1, type: 'word' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const form = new FormData();
    form.set('audio', new Blob([new Uint8Array(1024)], { type: 'audio/webm' }), 'recitation.webm');
    form.set('prayerId', 'la');

    const req = new Request('https://paternoster.example/api/verify-recitation', {
      method: 'POST',
      headers: { 'CF-Connecting-IP': '203.0.113.10' },
      body: form,
    });

    const res = await worker.fetch(req, { ELEVENLABS_API_KEY: 'test-key-not-real' });
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0];
    expect(calledUrl).toBe('https://api.elevenlabs.io/v1/speech-to-text');
    expect((calledInit?.headers as Record<string, string>)['xi-api-key']).toBe('test-key-not-real');
    const sentBody = calledInit?.body as FormData;
    expect(sentBody.get('model_id')).toBe('scribe_v3');

    const data = (await res.json()) as {
      ok: boolean;
      engine: string;
      completenessPct: number;
      isComplete: boolean;
    };
    expect(data.ok).toBe(true);
    expect(data.engine).toBe('elevenlabs-scribe-v3');
    expect(data.isComplete).toBe(true);
    expect(data.completenessPct).toBe(100);
  });

  it('rejects audio larger than 3 MB with HTTP 413 and rate-limits after 15 requests/minute/IP', async () => {
    const bigForm = new FormData();
    bigForm.set('audio', new Blob([new Uint8Array(3 * 1024 * 1024 + 10)], { type: 'audio/webm' }), 'big.webm');
    bigForm.set('prayerId', 'en');

    const bigRes = await worker.fetch(
      new Request('https://paternoster.example/api/verify-recitation', { method: 'POST', body: bigForm }),
      { ELEVENLABS_API_KEY: 'test-key-not-real' },
    );
    expect(bigRes.status).toBe(413);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ text: 'Amen.' }), { status: 200 }),
    );

    // 1 big request above already consumed 1 slot on 'local'; send 14 more on fresh IP '198.51.100.7' + 15th + 16th:
    for (let i = 1; i <= 15; i++) {
      const f = new FormData();
      f.set('audio', new Blob(['tiny'], { type: 'audio/webm' }), 'a.webm');
      f.set('prayerId', 'en');
      const r = await worker.fetch(
        new Request('https://paternoster.example/api/verify-recitation', {
          method: 'POST',
          headers: { 'CF-Connecting-IP': '198.51.100.7' },
          body: f,
        }),
        { ELEVENLABS_API_KEY: 'test-key-not-real' },
      );
      expect(r.status).toBe(200);
    }

    const sixteenthForm = new FormData();
    sixteenthForm.set('audio', new Blob(['tiny'], { type: 'audio/webm' }), 'a.webm');
    sixteenthForm.set('prayerId', 'en');
    const limited = await worker.fetch(
      new Request('https://paternoster.example/api/verify-recitation', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '198.51.100.7' },
        body: sixteenthForm,
      }),
      { ELEVENLABS_API_KEY: 'test-key-not-real' },
    );
    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ ok: false, fallback: 'client' });
  });
});
