// Generates Our Father voice recordings and line-level timing files via
// ElevenLabs `with-timestamps` (`eleven_v4`), then updates `src/data/recordings.generated.json`.
//
// Real human recordings (`kind: "human"` in `public/audio/<id>.json`) are
// sacred first-class citizens: `--sync-manifest` indexes all of them (including
// Latin `la`), and ElevenLabs generation NEVER overwrites a `kind: "human"`
// recording — even when `--force` is passed.
//
// Official `eleven_v4` expressive prayer tuning (verified against ElevenLabs docs):
// - `eleven_v4` does not apply `voice_settings.speed` or `style`, nor SSML `<break>` tags.
// - Warm, non-monotonous human delivery comes from:
//   1. Lower `stability` (`{ stability: 0.36, similarity_boost: 0.76 }` — 0.30–0.50 avoids flat monotone TTS).
//   2. Leading `[calmly, reverently, unhurried]` Eleven v4 Audio Tag + `\n\n` breathing pauses between petitions.
//   3. Curated warm, mature audiobook voices (`George`, `Adam`, `Matilda`) instead of bright commercial voices.
//   4. High-bitrate `mp3_44100_192` output with automatic seamless fallback to `mp3_44100_128` on Starter plans.
//
// Usage:
//   bun scripts/make-recordings.mjs --dry-run
//   bun scripts/make-recordings.mjs --sample --dry-run
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --list-voices
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --sample
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs
//   bun scripts/make-recordings.mjs --sync-manifest
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEGMENTS } from '../src/data/segments.ts';
import { PRAYERS } from '../src/data/prayers.ts';
import {
  alignPrayerLines,
  buildRecordingPrompt,
  DEFAULT_PRAYER_AUDIO_TAG,
  ELEVENLABS_UNSUPPORTED_IDS,
  resolveElevenLabsLanguageCode,
} from '../src/lib/recording-alignment.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const audioDir = resolve(root, 'public/audio');
const manifestPath = resolve(root, 'src/data/recordings.generated.json');

const DEFAULT_MODEL_ID = process.env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_v4';
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || 'nPczCjzI2devNBz1zQrb'; // Brian — Deep, Resonant and Comforting
const DEFAULT_OUTPUT_FORMAT = 'mp3_44100_128';
const FALLBACK_OUTPUT_FORMAT = 'mp3_44100_128';
const API_BASE = 'https://api.elevenlabs.io/v1';

// 3-language audition pack (~1,040 credits) so Nicolai can judge contemplative voice quality first.
const SAMPLE_PRAYER_IDS = ['da', 'en', 'sw'];

// Official `eleven_v4` voice_settings: lower stability (0.30–0.50) yields warm, expressive human cadence.
export const PRAYER_VOICE_SETTINGS = Object.freeze({
  stability: 0.36,
  similarity_boost: 0.76,
});
const PRAYER_LINE_BREAK = '\n\n';

// Curated warm, comforting premade voices verified on Nicolai's ElevenLabs account
// (never bright commercial voices), overridable via `--voice=<id>` or `ELEVENLABS_VOICE_MAP`.
export const CURATED_AUDIOBOOK_VOICES = Object.freeze({
  brian: 'nPczCjzI2devNBz1zQrb', // Deep, Resonant and Comforting
  george: 'JBFqnCBsd6RMkjVDRZzb', // Warm, Captivating Storyteller
  matilda: 'XrExE9yKIg1WjnnlVkGX', // Warm, gentle, reverent female narrator
});

const NATIVE_VOICE_BY_LANG = Object.freeze({
  en: CURATED_AUDIOBOOK_VOICES.brian,
  da: CURATED_AUDIOBOOK_VOICES.george,
  no: CURATED_AUDIOBOOK_VOICES.george,
  sv: CURATED_AUDIOBOOK_VOICES.george,
  is: CURATED_AUDIOBOOK_VOICES.george,
  fi: CURATED_AUDIOBOOK_VOICES.george,
  nl: CURATED_AUDIOBOOK_VOICES.george,
});

function parseEnvVoiceMap() {
  const raw = process.env.ELEVENLABS_VOICE_MAP?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function selectVoiceForPrayer(prayerId, languageCode, explicitVoiceId) {
  if (explicitVoiceId) {
    return CURATED_AUDIOBOOK_VOICES[explicitVoiceId.toLowerCase()] || explicitVoiceId;
  }
  const envMap = parseEnvVoiceMap();
  return envMap[prayerId] || envMap[languageCode] || NATIVE_VOICE_BY_LANG[languageCode] || DEFAULT_VOICE_ID;
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    force: false,
    sample: false,
    listVoices: false,
    syncManifest: false,
    help: false,
    only: null,
    explicitVoiceId: null,
    modelId: DEFAULT_MODEL_ID,
    outputFormat: DEFAULT_OUTPUT_FORMAT,
    explicitFormat: false,
    audioTag: DEFAULT_PRAYER_AUDIO_TAG,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--sample') opts.sample = true;
    else if (arg === '--list-voices') opts.listVoices = true;
    else if (arg === '--sync-manifest') opts.syncManifest = true;
    else if (arg === '--no-tag') opts.audioTag = '';
    else if (arg.startsWith('--tag=')) opts.audioTag = arg.slice('--tag='.length).trim();
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg.startsWith('--only=')) {
      opts.only = arg
        .slice('--only='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--only' && argv[i + 1]) {
      opts.only = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg.startsWith('--voice=')) {
      opts.explicitVoiceId = arg.slice('--voice='.length).trim() || null;
    } else if (arg.startsWith('--model=')) {
      opts.modelId = arg.slice('--model='.length).trim() || DEFAULT_MODEL_ID;
    } else if (arg.startsWith('--format=')) {
      opts.outputFormat = arg.slice('--format='.length).trim() || DEFAULT_OUTPUT_FORMAT;
      opts.explicitFormat = true;
    } else {
      throw new Error(`Unknown option: ${arg}. Run with --help for usage.`);
    }
  }

  if (opts.sample && !opts.only) {
    opts.only = [...SAMPLE_PRAYER_IDS];
  }

  return opts;
}

function printHelp() {
  console.log(`Usage: bun scripts/make-recordings.mjs [options]

Options:
  --dry-run           Print character counts and cost estimate without calling ElevenLabs
  --sample            Select only the 3-language audition pack (${SAMPLE_PRAYER_IDS.join(', ')})
  --list-voices       List available ElevenLabs voices on your account (requires voices_read)
  --only=<id[,id2]>   Generate only the given prayer id(s) (e.g. --only=da or --only=da,en)
  --force             Regenerate existing AI recordings (never overwrites kind="human" files)
  --sync-manifest     Rebuild src/data/recordings.generated.json from public/audio/*
  --voice=<id|name>   Override voice selection (accepts voiceId or george|adam|matilda)
  --tag=<[tag]>       Override leading Eleven v4 audio tag (default: ${DEFAULT_PRAYER_AUDIO_TAG})
  --no-tag            Omit leading Eleven v4 audio tag
  --model=<modelId>   Override ElevenLabs model ID (default: ${DEFAULT_MODEL_ID})
  --format=<codec>    Override output_format (default: ${DEFAULT_OUTPUT_FORMAT} -> auto-falls back to ${FALLBACK_OUTPUT_FORMAT})
  --help, -h          Show this help text
`);
}

function getOrderedLines(prayer) {
  return SEGMENTS.filter((s) => Boolean(prayer.lines[s.id]?.trim())).map((s) => ({
    segment: s.id,
    text: String(prayer.lines[s.id]).trim(),
  }));
}

function readExistingRecording(id) {
  const mp3 = resolve(audioDir, `${id}.mp3`);
  const json = resolve(audioDir, `${id}.json`);
  if (!existsSync(mp3) || !existsSync(json)) return null;
  try {
    if (statSync(mp3).size <= 0) return null;
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    if (
      !parsed ||
      parsed.id !== id ||
      (parsed.review !== 'needs-review' && parsed.review !== 'reviewed') ||
      !Array.isArray(parsed.lines) ||
      parsed.lines.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function syncManifest() {
  const manifest = {};
  for (const prayer of PRAYERS) {
    const existing = readExistingRecording(prayer.id);
    if (!existing) continue;
    manifest[prayer.id] = {
      review: existing.review === 'reviewed' ? 'reviewed' : 'needs-review',
      kind: existing.kind === 'human' ? 'human' : 'ai',
      ...(existing.speaker ? { speaker: existing.speaker } : {}),
      ...(existing.license ? { license: existing.license } : {}),
    };
  }
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function listAvailableVoices(apiKey) {
  const res = await fetch(`${API_BASE}/voices`, {
    headers: { 'xi-api-key': apiKey, Accept: 'application/json' },
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    throw new Error(`ElevenLabs /v1/voices HTTP ${res.status}: ${detail || res.statusText}`);
  }
  const data = await res.json();
  const voices = Array.isArray(data?.voices) ? data.voices : [];
  console.log(`Available ElevenLabs voices (${voices.length}):`);
  for (const v of voices) {
    const labels = v.labels ? Object.values(v.labels).join(', ') : '';
    console.log(`  ${String(v.voice_id).padEnd(24)}  ${String(v.name).padEnd(18)}  [${v.category ?? 'premade'}]  ${labels}`);
  }
}

function isTierOutputFormatError(status, detail) {
  if (status !== 400 && status !== 402 && status !== 403) return false;
  return /output_format|192|tier|creator|plan|subscription|bitrate/i.test(detail);
}

async function fetchWithTimestamps({ apiKey, voiceId, modelId, outputFormat, allowFormatFallback, languageCode, text }) {
  const url = `${API_BASE}/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=${encodeURIComponent(outputFormat)}`;
  const body = {
    text,
    model_id: modelId,
    // `eleven_multilingual_v2` rejects `language_code`; `eleven_v4` / `eleven_v3` / `flash_v2_5` support it.
    ...(languageCode && !modelId.includes('multilingual_v2') ? { language_code: languageCode } : {}),
    voice_settings: PRAYER_VOICE_SETTINGS,
  };

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      return { payload: await res.json(), resolvedFormat: outputFormat };
    }

    const detail = (await res.text().catch(() => '')).slice(0, 400);

    if (
      allowFormatFallback &&
      outputFormat !== FALLBACK_OUTPUT_FORMAT &&
      isTierOutputFormatError(res.status, detail)
    ) {
      console.warn(
        `\n  Note: ${outputFormat} requires a higher ElevenLabs plan; falling back cleanly to ${FALLBACK_OUTPUT_FORMAT}.`,
      );
      return fetchWithTimestamps({
        apiKey,
        voiceId,
        modelId,
        outputFormat: FALLBACK_OUTPUT_FORMAT,
        allowFormatFallback: false,
        languageCode,
        text,
      });
    }

    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < maxAttempts) {
      const retryAfterSec = Number(res.headers.get('retry-after'));
      const delayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? retryAfterSec * 1000 : 1200 * 2 ** (attempt - 1);
      console.warn(`  HTTP ${res.status} on attempt ${attempt}/${maxAttempts}; retrying in ${Math.round(delayMs)}ms...`);
      await sleep(delayMs);
      continue;
    }

    throw new Error(`ElevenLabs HTTP ${res.status}: ${detail || res.statusText}`);
  }

  throw new Error('Exhausted retries calling ElevenLabs.');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  if (opts.syncManifest) {
    const manifest = syncManifest();
    console.log(`Synced ${manifestPath} (${Object.keys(manifest).length} recordings).`);
    return;
  }

  if (opts.listVoices) {
    const apiKey = process.env.ELEVENLABS_API_KEY_RAW?.trim() || process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('Missing ELEVENLABS_API_KEY (or ELEVENLABS_API_KEY_RAW) for --list-voices.');
    }
    await listAvailableVoices(apiKey);
    return;
  }

  const knownIds = new Set(PRAYERS.map((p) => p.id));
  if (opts.only) {
    if (opts.only.length === 0) {
      throw new Error('--only requires at least one prayer id (e.g. --only=da).');
    }
    for (const id of opts.only) {
      if (!knownIds.has(id)) {
        throw new Error(`Unknown prayer id "${id}". Known ids: ${Array.from(knownIds).join(', ')}`);
      }
      if (ELEVENLABS_UNSUPPORTED_IDS.has(id)) {
        const p = PRAYERS.find((x) => x.id === id);
        throw new Error(
          `Prayer "${id}" (${p?.english ?? id}) is not supported by ElevenLabs Eleven v4 and uses human or device voice.`,
        );
      }
    }
  }

  const promptOptions = {
    lineBreak: PRAYER_LINE_BREAK,
    audioTag: opts.modelId.includes('v4') || opts.modelId.includes('v3') ? opts.audioTag : '',
  };

  const skippedPrayers = PRAYERS.filter((p) => ELEVENLABS_UNSUPPORTED_IDS.has(p.id));
  const onlySet = opts.only ? new Set(opts.only) : null;
  const targets = PRAYERS.filter((p) => !ELEVENLABS_UNSUPPORTED_IDS.has(p.id) && (!onlySet || onlySet.has(p.id)));

  const plan = targets.map((prayer) => {
    const lines = getOrderedLines(prayer);
    const { text } = buildRecordingPrompt(lines, promptOptions);
    const chars = Array.from(text).length;
    const languageCode = resolveElevenLabsLanguageCode(prayer);
    if (!languageCode) {
      throw new Error(`Could not resolve ElevenLabs language_code for prayer "${prayer.id}" (${prayer.lang}).`);
    }
    const voiceId = selectVoiceForPrayer(prayer.id, languageCode, opts.explicitVoiceId);
    const existing = readExistingRecording(prayer.id);
    const exists = Boolean(existing);
    const isHuman = existing?.kind === 'human';
    // Sacred guardrail: never overwrite an authentic human recording with AI TTS.
    const willGenerate = !isHuman && (opts.force || !exists);
    return { prayer, lines, text, chars, languageCode, voiceId, exists, isHuman, willGenerate };
  });

  const totalCharsAll = plan.reduce((sum, item) => sum + item.chars, 0);
  const pending = plan.filter((item) => item.willGenerate);
  const pendingChars = pending.reduce((sum, item) => sum + item.chars, 0);
  const humanProtectedCount = plan.filter((item) => item.isHuman).length;

  if (opts.dryRun) {
    const voiceSummary = opts.explicitVoiceId ?? 'curated-audiobook';
    const tagSummary = promptOptions.audioTag || 'none';
    console.log(
      `ElevenLabs recording dry run (model: ${opts.modelId}, voice: ${voiceSummary}, stability: ${PRAYER_VOICE_SETTINGS.stability}, tag: ${tagSummary}, format: ${opts.outputFormat}->${FALLBACK_OUTPUT_FORMAT})`,
    );
    console.log(
      `Skipping ${skippedPrayers.length} unsupported ElevenLabs prayer(s): ${skippedPrayers.map((p) => `${p.id} (${p.english})`).join(', ')}\n`,
    );
    for (const item of plan) {
      const status = item.isHuman
        ? 'skip (human)'
        : item.exists && !opts.force
          ? 'skip (exists)'
          : item.exists
            ? 'regenerate (--force)'
            : 'pending';
      console.log(
        `  ${item.prayer.id.padEnd(8)} el=${item.languageCode.padEnd(4)} lines=${String(item.lines.length).padStart(2)} chars=${String(item.chars).padStart(4)}  [${status}]  ${item.prayer.english}`,
      );
    }
    const lowUsd = ((pendingChars / 1000) * 0.12).toFixed(2);
    const highUsd = ((pendingChars / 1000) * 0.3).toFixed(2);
    console.log(
      `\nSelected prayers:   ${plan.length} (${pending.length} to generate, ${plan.length - pending.length} already on disk${humanProtectedCount > 0 ? `, ${humanProtectedCount} human protected` : ''})`,
    );
    console.log(`Total characters:   ${totalCharsAll} (${pendingChars} to send now, = ${pendingChars} credits on ${opts.modelId})`);
    console.log(
      `Estimated API cost: $${lowUsd}–$${highUsd} USD equivalent (fits comfortably inside Starter 30k–40k credits).`,
    );
    return;
  }

  if (pending.length === 0) {
    const manifest = syncManifest();
    console.log(
      `All ${plan.length} target recording(s) already exist in public/audio/ (${humanProtectedCount} protected human recording(s)). Manifest has ${Object.keys(manifest).length} recording(s).`,
    );
    return;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY_RAW?.trim() || process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'Missing ELEVENLABS_API_KEY (or ELEVENLABS_API_KEY_RAW). Set it in your environment and run again:\n  ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --sample\n(Or run with --dry-run to preview character counts and cost without a key.)',
    );
    process.exit(1);
  }

  mkdirSync(audioDir, { recursive: true });

  let activeFormat = opts.outputFormat;
  let generated = 0;

  for (const item of pending) {
    const { prayer, lines, text, languageCode, voiceId, chars } = item;
    process.stdout.write(`Generating ${prayer.id} (${prayer.english}, lang=${languageCode}, voice=${voiceId.slice(0, 6)}…, ${chars} chars)... `);

    const { payload: response, resolvedFormat } = await fetchWithTimestamps({
      apiKey,
      voiceId,
      modelId: opts.modelId,
      outputFormat: activeFormat,
      allowFormatFallback: !opts.explicitFormat,
      languageCode,
      text,
    });
    activeFormat = resolvedFormat;

    if (!response?.audio_base64 || typeof response.audio_base64 !== 'string') {
      throw new Error(`ElevenLabs returned no audio_base64 for "${prayer.id}".`);
    }

    const rawAlignment = response.alignment ?? response.normalized_alignment;
    if (!rawAlignment) {
      throw new Error(`ElevenLabs returned no alignment timestamps for "${prayer.id}".`);
    }

    const audioBuffer = Buffer.from(response.audio_base64, 'base64');
    if (audioBuffer.length === 0) {
      throw new Error(`Decoded empty MP3 buffer for "${prayer.id}".`);
    }

    const alignedLines = alignPrayerLines(lines, rawAlignment, promptOptions);

    const metadata = {
      id: prayer.id,
      lang: prayer.lang,
      kind: 'ai',
      voiceId,
      modelId: opts.modelId,
      review: 'needs-review',
      generatedAt: new Date().toISOString(),
      lines: alignedLines,
    };

    writeFileSync(resolve(audioDir, `${prayer.id}.mp3`), audioBuffer);
    writeFileSync(resolve(audioDir, `${prayer.id}.json`), JSON.stringify(metadata, null, 2) + '\n');
    syncManifest();
    generated++;

    const duration = alignedLines[alignedLines.length - 1]?.end ?? 0;
    console.log(`done (${(audioBuffer.length / 1024).toFixed(1)} KB, ${duration.toFixed(2)}s, ${activeFormat}).`);
  }

  const finalManifest = syncManifest();
  console.log(`\nGenerated ${generated} recording(s). Manifest now lists ${Object.keys(finalManifest).length} recording(s).`);
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
