// Generates Our Father voice recordings and line-level timing files via
// ElevenLabs `with-timestamps`, then updates `src/data/recordings.generated.json`.
//
// Usage:
//   bun scripts/make-recordings.mjs --dry-run
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --only=da
//   ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs --only=da --force
//   bun scripts/make-recordings.mjs --sync-manifest
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEGMENTS } from '../src/data/segments.ts';
import { PRAYERS } from '../src/data/prayers.ts';
import {
  alignPrayerLines,
  buildRecordingPrompt,
  ELEVENLABS_UNSUPPORTED_IDS,
  resolveElevenLabsLanguageCode,
} from '../src/lib/recording-alignment.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const audioDir = resolve(root, 'public/audio');
const manifestPath = resolve(root, 'src/data/recordings.generated.json');

// Verified against ElevenLabs docs (Dec 2026):
// - Endpoint: POST https://api.elevenlabs.io/v1/text-to-speech/:voice_id/with-timestamps
// - Model: `eleven_v4` (90+ languages with native accent handling across all 68 supported prayers)
// - Default voice: `JBFqnCBsd6RMkjVDRZzb` (George — warm, calm premade voice)
const DEFAULT_MODEL_ID = process.env.ELEVENLABS_MODEL_ID?.trim() || 'eleven_v4';
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID?.trim() || 'JBFqnCBsd6RMkjVDRZzb';
const DEFAULT_OUTPUT_FORMAT = 'mp3_44100_128';
const API_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    force: false,
    syncManifest: false,
    help: false,
    only: null,
    voiceId: DEFAULT_VOICE_ID,
    modelId: DEFAULT_MODEL_ID,
    outputFormat: DEFAULT_OUTPUT_FORMAT,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--sync-manifest') opts.syncManifest = true;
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
      opts.voiceId = arg.slice('--voice='.length).trim() || DEFAULT_VOICE_ID;
    } else if (arg.startsWith('--model=')) {
      opts.modelId = arg.slice('--model='.length).trim() || DEFAULT_MODEL_ID;
    } else if (arg.startsWith('--format=')) {
      opts.outputFormat = arg.slice('--format='.length).trim() || DEFAULT_OUTPUT_FORMAT;
    } else {
      throw new Error(`Unknown option: ${arg}. Run with --help for usage.`);
    }
  }

  return opts;
}

function printHelp() {
  console.log(`Usage: bun scripts/make-recordings.mjs [options]

Options:
  --dry-run           Print character counts and cost estimate without calling ElevenLabs
  --only=<id[,id2]>   Generate only the given prayer id(s) (e.g. --only=da or --only=da,en)
  --force             Regenerate even if public/audio/<id>.mp3 and .json already exist
  --sync-manifest     Rebuild src/data/recordings.generated.json from public/audio/*
  --voice=<voiceId>   Override ElevenLabs voice ID (default: ${DEFAULT_VOICE_ID})
  --model=<modelId>   Override ElevenLabs model ID (default: ${DEFAULT_MODEL_ID})
  --format=<codec>    Override output_format query param (default: ${DEFAULT_OUTPUT_FORMAT})
  --help, -h          Show this help text
`);
}

function getOrderedLines(prayer) {
  return SEGMENTS.filter((s) => Boolean(prayer.lines[s.id]?.trim())).map((s) => ({
    segment: s.id,
    text: String(prayer.lines[s.id]).trim(),
  }));
}

function hasValidExistingRecording(id) {
  const mp3 = resolve(audioDir, `${id}.mp3`);
  const json = resolve(audioDir, `${id}.json`);
  if (!existsSync(mp3) || !existsSync(json)) return false;
  try {
    if (statSync(mp3).size <= 0) return false;
    const parsed = JSON.parse(readFileSync(json, 'utf8'));
    return (
      parsed &&
      parsed.id === id &&
      (parsed.review === 'needs-review' || parsed.review === 'reviewed') &&
      Array.isArray(parsed.lines) &&
      parsed.lines.length > 0
    );
  } catch {
    return false;
  }
}

function syncManifest() {
  const manifest = {};
  for (const prayer of PRAYERS) {
    if (ELEVENLABS_UNSUPPORTED_IDS.has(prayer.id)) continue;
    if (!hasValidExistingRecording(prayer.id)) continue;
    const json = JSON.parse(readFileSync(resolve(audioDir, `${prayer.id}.json`), 'utf8'));
    manifest[prayer.id] = {
      review: json.review === 'reviewed' ? 'reviewed' : 'needs-review',
    };
  }
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithTimestamps({ apiKey, voiceId, modelId, outputFormat, languageCode, text }) {
  const url = `${API_BASE}/${encodeURIComponent(voiceId)}/with-timestamps?output_format=${encodeURIComponent(outputFormat)}`;
  const body = {
    text,
    model_id: modelId,
    // `eleven_multilingual_v2` rejects `language_code`; `eleven_v4` / `eleven_v3` / `flash_v2_5` support it.
    ...(languageCode && !modelId.includes('multilingual_v2') ? { language_code: languageCode } : {}),
    voice_settings: {
      stability: 0.65,
      similarity_boost: 0.75,
    },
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
      return await res.json();
    }

    const detail = (await res.text().catch(() => '')).slice(0, 400);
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
          `Prayer "${id}" (${p?.english ?? id}) is not supported by ElevenLabs Eleven v4 and stays on browser speech.`,
        );
      }
    }
  }

  const skippedPrayers = PRAYERS.filter((p) => ELEVENLABS_UNSUPPORTED_IDS.has(p.id));
  const onlySet = opts.only ? new Set(opts.only) : null;
  const targets = PRAYERS.filter((p) => !ELEVENLABS_UNSUPPORTED_IDS.has(p.id) && (!onlySet || onlySet.has(p.id)));

  const plan = targets.map((prayer) => {
    const lines = getOrderedLines(prayer);
    const { text } = buildRecordingPrompt(lines);
    const chars = Array.from(text).length;
    const languageCode = resolveElevenLabsLanguageCode(prayer);
    if (!languageCode) {
      throw new Error(`Could not resolve ElevenLabs language_code for prayer "${prayer.id}" (${prayer.lang}).`);
    }
    const exists = hasValidExistingRecording(prayer.id);
    const willGenerate = opts.force || !exists;
    return { prayer, lines, text, chars, languageCode, exists, willGenerate };
  });

  const totalCharsAll = plan.reduce((sum, item) => sum + item.chars, 0);
  const pending = plan.filter((item) => item.willGenerate);
  const pendingChars = pending.reduce((sum, item) => sum + item.chars, 0);

  if (opts.dryRun) {
    console.log(`ElevenLabs recording dry run (model: ${opts.modelId}, voice: ${opts.voiceId}, format: ${opts.outputFormat})`);
    console.log(
      `Skipping ${skippedPrayers.length} unsupported ElevenLabs prayer(s): ${skippedPrayers.map((p) => `${p.id} (${p.english})`).join(', ')}\n`,
    );
    for (const item of plan) {
      const status = item.exists && !opts.force ? 'skip (exists)' : item.exists ? 'regenerate (--force)' : 'pending';
      console.log(
        `  ${item.prayer.id.padEnd(8)} el=${item.languageCode.padEnd(4)} lines=${String(item.lines.length).padStart(2)} chars=${String(item.chars).padStart(4)}  [${status}]  ${item.prayer.english}`,
      );
    }
    const lowUsd = ((pendingChars / 1000) * 0.12).toFixed(2);
    const highUsd = ((pendingChars / 1000) * 0.3).toFixed(2);
    console.log(`\nSelected prayers:   ${plan.length} (${pending.length} to generate, ${plan.length - pending.length} already on disk)`);
    console.log(`Total characters:   ${totalCharsAll} (${pendingChars} to send now, = ${pendingChars} credits on ${opts.modelId})`);
    console.log(
      `Estimated API cost: $${lowUsd}–$${highUsd} USD equivalent (fits comfortably inside Starter 30k–40k credits).`,
    );
    return;
  }

  if (pending.length === 0) {
    const manifest = syncManifest();
    console.log(
      `All ${plan.length} target recording(s) already exist in public/audio/. Pass --force to regenerate. Manifest has ${Object.keys(manifest).length} recording(s).`,
    );
    return;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY_RAW?.trim() || process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'Missing ELEVENLABS_API_KEY (or ELEVENLABS_API_KEY_RAW). Set it in your environment and run again:\n  ELEVENLABS_API_KEY=... bun scripts/make-recordings.mjs\n(Or run with --dry-run to preview character counts and cost without a key.)',
    );
    process.exit(1);
  }

  mkdirSync(audioDir, { recursive: true });

  let generated = 0;
  for (const item of pending) {
    const { prayer, lines, text, languageCode, chars } = item;
    process.stdout.write(`Generating ${prayer.id} (${prayer.english}, lang=${languageCode}, ${chars} chars)... `);

    const response = await fetchWithTimestamps({
      apiKey,
      voiceId: opts.voiceId,
      modelId: opts.modelId,
      outputFormat: opts.outputFormat,
      languageCode,
      text,
    });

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

    const alignedLines = alignPrayerLines(lines, rawAlignment);

    const metadata = {
      id: prayer.id,
      lang: prayer.lang,
      voiceId: opts.voiceId,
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
    console.log(`done (${(audioBuffer.length / 1024).toFixed(1)} KB, ${duration.toFixed(2)}s).`);
  }

  const finalManifest = syncManifest();
  console.log(`\nGenerated ${generated} recording(s). Manifest now lists ${Object.keys(finalManifest).length} recording(s).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
