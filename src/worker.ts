import { PRAYERS, type PrayerText } from './data/prayers';
import { SEGMENT_IDS, SEGMENTS, type SegmentId } from './data/segments';
import {
  evaluateRecitation,
  type RecitationTargetLine,
  type ScribeWordTimestamp,
  type SingingCadenceStats,
} from './lib/recitation-matcher';

export interface AssetFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS?: AssetFetcher;
  ELEVENLABS_API_KEY?: string;
  ELEVENLABS_API_KEY_RAW?: string;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // 3 MB
const MAX_CONTENT_LENGTH_BYTES = Math.floor(3.5 * 1024 * 1024);
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const RATE_LIMIT_MAX_BUCKETS = 2048;

const PRAYER_BY_ID = new Map<string, PrayerText>(PRAYERS.map((p) => [p.id, p]));
const VALID_SEGMENTS = new Set<string>(SEGMENT_IDS);

// Privacy-preserving in-isolate rate limiter: stores only hashed client keys and timestamps.
const rateBuckets = new Map<string, number[]>();

export function resetRateLimitForTests(): void {
  rateBuckets.clear();
}

function hashClientKey(ip: string): string {
  // FNV-1a 32-bit hash so raw IP addresses are not retained in isolate memory.
  let h = 0x811c9dc5;
  for (let i = 0; i < ip.length; i++) {
    h ^= ip.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function checkRateLimit(ip: string, nowMs: number): boolean {
  const key = hashClientKey(ip);
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;

  if (rateBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [k, ts] of rateBuckets) {
      if (ts.length === 0 || ts[ts.length - 1] <= cutoff) {
        rateBuckets.delete(k);
      }
    }
  }

  const prev = rateBuckets.get(key) ?? [];
  const recent = prev.filter((t) => t > cutoff);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(nowMs);
  rateBuckets.set(key, recent);
  return true;
}

function jsonResponse(body: Record<string, unknown>, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function audioFileNameForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) return 'recitation.m4a';
  if (lower.includes('ogg')) return 'recitation.ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'recitation.mp3';
  if (lower.includes('wav')) return 'recitation.wav';
  return 'recitation.webm';
}

function parseTargetLines(form: FormData): { langId: string; lines: RecitationTargetLine[] } | null {
  const prayerIdField = form.get('prayerId');
  if (typeof prayerIdField === 'string' && prayerIdField.trim()) {
    const prayer = PRAYER_BY_ID.get(prayerIdField.trim());
    if (prayer) {
      const lines: RecitationTargetLine[] = SEGMENTS.filter((s) => Boolean(prayer.lines[s.id])).map((s) => ({
        segment: s.id,
        text: prayer.lines[s.id] as string,
        required: s.required,
      }));
      return { langId: prayer.id, lines };
    }
  }

  const linesField = form.get('lines');
  const langField = form.get('lang');
  if (typeof linesField !== 'string' || !linesField.trim()) return null;

  try {
    const parsed = JSON.parse(linesField) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 15) return null;
    const lines: RecitationTargetLine[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') return null;
      const rec = item as { segment?: unknown; text?: unknown; required?: unknown };
      if (typeof rec.segment !== 'string' || !VALID_SEGMENTS.has(rec.segment)) return null;
      if (typeof rec.text !== 'string' || !rec.text.trim() || rec.text.length > 600) return null;
      lines.push({
        segment: rec.segment as SegmentId,
        text: rec.text.trim(),
        required: typeof rec.required === 'boolean' ? rec.required : undefined,
      });
    }
    const langId = typeof langField === 'string' && langField.trim() ? langField.trim().slice(0, 24) : 'en';
    return { langId, lines };
  } catch {
    return null;
  }
}

function parseOptionalCadence(form: FormData): SingingCadenceStats | undefined {
  const raw = form.get('cadence');
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const obj = JSON.parse(raw) as Partial<SingingCadenceStats>;
    const durationSec = Number(obj.durationSec);
    const voicedSec = Number(obj.voicedSec);
    const syllablePeaks = Number(obj.syllablePeaks);
    const phraseGroups = Number(obj.phraseGroups);
    if (
      !Number.isFinite(durationSec) ||
      !Number.isFinite(voicedSec) ||
      !Number.isFinite(syllablePeaks) ||
      !Number.isFinite(phraseGroups)
    ) {
      return undefined;
    }
    return {
      durationSec: Math.max(0, Math.min(600, durationSec)),
      voicedSec: Math.max(0, Math.min(600, voicedSec)),
      syllablePeaks: Math.max(0, Math.min(2000, Math.round(syllablePeaks))),
      phraseGroups: Math.max(0, Math.min(200, Math.round(phraseGroups))),
    };
  } catch {
    return undefined;
  }
}

interface ElevenLabsScribeResponse {
  text?: string;
  language_code?: string;
  words?: ScribeWordTimestamp[];
}

async function handleVerifyRecitation(request: Request, env: WorkerEnv): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  }

  const apiKey = (env.ELEVENLABS_API_KEY ?? env.ELEVENLABS_API_KEY_RAW ?? '').trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, fallback: 'client' }, 503);
  }

  const clientIp = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (!checkRateLimit(clientIp, Date.now())) {
    return jsonResponse(
      {
        ok: false,
        fallback: 'client',
        error: 'Too many verification checks this minute. Falling back to device check.',
      },
      429,
      { 'Retry-After': '60' },
    );
  }

  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return jsonResponse({ ok: false, error: 'Expected multipart/form-data.' }, 400);
  }

  const contentLength = Number(request.headers.get('Content-Length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_CONTENT_LENGTH_BYTES) {
    return jsonResponse({ ok: false, error: 'Audio exceeds 3 MB limit.' }, 413);
  }

  let form: FormData | null;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid multipart form payload.' }, 400);
  }

  const audioField = form.get('audio');
  if (!(audioField instanceof Blob) || audioField.size === 0) {
    form = null;
    return jsonResponse({ ok: false, error: 'Missing audio recording.' }, 400);
  }
  if (audioField.size > MAX_AUDIO_BYTES) {
    form = null;
    return jsonResponse({ ok: false, error: 'Audio exceeds 3 MB limit.' }, 413);
  }

  const target = parseTargetLines(form);
  if (!target) {
    form = null;
    return jsonResponse({ ok: false, error: 'Missing valid prayerId or prayer lines.' }, 400);
  }

  const cadence = parseOptionalCadence(form);
  const languageHint = form.get('languageCode');

  // Forward audio in-memory directly to ElevenLabs Scribe v3; never persist or log audio.
  let upstreamForm: FormData | null = new FormData();
  upstreamForm.set('model_id', 'scribe_v3');
  upstreamForm.set('tag_audio_events', 'false');
  upstreamForm.set('timestamps_granularity', 'word');
  if (typeof languageHint === 'string' && /^[a-z]{2,3}$/.test(languageHint.trim())) {
    upstreamForm.set('language_code', languageHint.trim());
  }
  upstreamForm.set('file', audioField, audioFileNameForMime(audioField.type));

  // Release incoming form reference immediately so audio bytes are discarded once sent.
  form = null;

  let scribePayload: ElevenLabsScribeResponse;
  try {
    const upstreamRes = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(25_000),
    });
    upstreamForm = null;

    if (!upstreamRes.ok) {
      console.error(
        JSON.stringify({
          event: 'scribe_upstream_error',
          status: upstreamRes.status,
        }),
      );
      return jsonResponse({ ok: false, fallback: 'client' }, 502);
    }

    scribePayload = (await upstreamRes.json()) as ElevenLabsScribeResponse;
  } catch (err) {
    upstreamForm = null;
    console.error(
      JSON.stringify({
        event: 'scribe_request_failed',
        reason: err instanceof Error ? err.name : 'unknown',
      }),
    );
    return jsonResponse({ ok: false, fallback: 'client' }, 502);
  }

  const transcript = typeof scribePayload.text === 'string' ? scribePayload.text.trim() : '';
  const words = Array.isArray(scribePayload.words) ? scribePayload.words : undefined;

  const evaluation = evaluateRecitation({
    lines: target.lines,
    langId: target.langId,
    transcript,
    words,
    cadence,
    allowCadenceFallback: Boolean(cadence),
  });

  return jsonResponse({
    ok: true,
    engine: 'elevenlabs-scribe-v3',
    transcript,
    completenessPct: evaluation.completenessPct,
    lineScores: evaluation.lineScores,
    spokenLineIds: evaluation.spokenLineIds,
    missingLineIds: evaluation.missingLineIds,
    isComplete: evaluation.isComplete,
    mode: evaluation.mode,
  });
}

export default {
  async fetch(request: Request, env: WorkerEnv, _ctx?: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/favicon.ico' && (request.method === 'GET' || request.method === 'HEAD')) {
      if (env.ASSETS) {
        const iconUrl = new URL('/icon.svg', url.origin);
        return env.ASSETS.fetch(new Request(iconUrl.toString(), { method: request.method, headers: request.headers }));
      }
      return new Response(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#e5b84b"/></svg>',
        { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } },
      );
    }

    if (url.pathname === '/api/verify-recitation') {
      return handleVerifyRecitation(request, env);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Not found.' }, 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
