import type { ReviewStatus } from '../data/prayers';
import type { SegmentId } from '../data/segments';

export interface PrayerSegmentLine {
  segment: SegmentId;
  text: string;
}

export interface CharacterAlignment {
  characters: readonly string[];
  character_start_times_seconds: readonly number[];
  character_end_times_seconds: readonly number[];
}

export interface RecordedLineTiming {
  segment: SegmentId;
  start: number;
  end: number;
}

export type RecordingKind = 'human' | 'ai';

export interface RecordingMetadata {
  id: string;
  lang: string;
  kind?: RecordingKind;
  voiceId?: string;
  modelId?: string;
  speaker?: string;
  source?: string;
  license?: string;
  review: ReviewStatus;
  generatedAt: string;
  lines: RecordedLineTiming[];
}

export interface PromptLineSpan {
  segment: SegmentId;
  text: string;
  /** Inclusive Unicode code-point start offset in the joined prompt. */
  codePointStart: number;
  /** Exclusive Unicode code-point end offset in the joined prompt. */
  codePointEnd: number;
}

/**
 * Prayers absent from ElevenLabs Eleven v4's supported TTS language list;
 * these skip AI voice generation and fall back honestly to browser Web Speech:
 * - `la`  (Latin)
 * - `ht`  (Haitian Creole)
 * - `ig`  (Igbo)
 * - `tpi` (Tok Pisin)
 * - `xh`  (Xhosa — distinct click consonants unsupported in Eleven v4)
 * - `st`  (Sesotho)
 * - `rn`  (Kirundi)
 * - `sq`  (Albanian)
 * - `sm`  (Samoan)
 * - `to`  (Tongan)
 * - `fj`  (Fijian)
 */
export const ELEVENLABS_UNSUPPORTED_IDS: ReadonlySet<string> = new Set([
  'la',
  'ht',
  'ig',
  'tpi',
  'xh',
  'st',
  'rn',
  'sq',
  'sm',
  'to',
  'fj',
]);

/**
 * Explicit BCP 47 / prayer ID → ElevenLabs `language_code` overrides verified
 * against ElevenLabs Eleven v4 language documentation:
 * - Filipino/Tagalog (`tl` / `fil-PH`) uses ISO 639-3 `'fil'`
 * - Norwegian Bokmål (`nb` / `nb-NO`) uses ISO 639-1 `'no'`
 * - Simplified & Traditional Mandarin (`zh-Hans`, `zh-Hant`) use `'zh'`
 */
const LANGUAGE_CODE_OVERRIDES: Readonly<Record<string, string>> = {
  tl: 'fil',
  fil: 'fil',
  nb: 'no',
  nn: 'no',
  no: 'no',
  zh: 'zh',
};

/**
 * Maps a `PrayerText` entry to its verified ElevenLabs `language_code`,
 * or returns `null` if unsupported (such as Latin `la`).
 */
export function resolveElevenLabsLanguageCode(prayer: { id: string; lang: string }): string | null {
  if (ELEVENLABS_UNSUPPORTED_IDS.has(prayer.id)) return null;
  if (LANGUAGE_CODE_OVERRIDES[prayer.id]) return LANGUAGE_CODE_OVERRIDES[prayer.id];
  const primary = prayer.lang.toLowerCase().replace('_', '-').split('-')[0];
  if (!primary || ELEVENLABS_UNSUPPORTED_IDS.has(primary)) return null;
  return LANGUAGE_CODE_OVERRIDES[primary] ?? primary;
}

export const DEFAULT_PRAYER_AUDIO_TAG = '[softly, reverently]';

export interface PromptOptions {
  lineBreak?: string;
  /**
   * Optional ElevenLabs v4 expressive audio tag placed before line 1
   * (e.g. `[calmly, reverently, unhurried]`).
   */
  audioTag?: string;
}

/**
 * Joins ordered prayer segment lines with newlines (`\n` by default, or `\n\n`
 * for contemplative breathing pauses) and an optional leading Eleven v4 `[audio tag]`
 * while preserving deterministic Unicode code-point spans for each spoken line.
 */
export function buildRecordingPrompt(
  lines: readonly PrayerSegmentLine[],
  options?: PromptOptions,
): {
  text: string;
  spans: PromptLineSpan[];
} {
  if (lines.length === 0) {
    throw new Error('Cannot build a recording prompt from zero prayer lines.');
  }
  const lineBreak = options?.lineBreak ?? '\n';
  const breakLen = Array.from(lineBreak).length;
  const cleanTag = options?.audioTag?.trim() ?? '';

  const parts: string[] = [];
  const spans: PromptLineSpan[] = [];
  let offset = 0;

  if (cleanTag) {
    parts.push(cleanTag, lineBreak);
    offset += Array.from(cleanTag).length + breakLen;
  }

  lines.forEach((entry, idx) => {
    const clean = entry.text.replace(/\s*\n+\s*/g, ' ').trim();
    if (!clean) {
      throw new Error(`Segment "${entry.segment}" has empty text.`);
    }
    if (idx > 0) {
      parts.push(lineBreak);
      offset += breakLen;
    }
    const len = Array.from(clean).length;
    spans.push({
      segment: entry.segment,
      text: clean,
      codePointStart: offset,
      codePointEnd: offset + len,
    });
    parts.push(clean);
    offset += len;
  });

  return { text: parts.join(''), spans };
}

const roundMs = (seconds: number): number => Math.max(0, Math.round(seconds * 1000) / 1000);

const isWhitespace = (ch: string): boolean => /^\s+$/.test(ch);

/** Fold a character to a loose comparable token for fallback alignment. */
function foldChar(ch: string): string {
  if (isWhitespace(ch)) return ' ';
  if (ch === '’' || ch === '‘' || ch === 'ʼ') return "'";
  if (ch === '“' || ch === '”') return '"';
  // Strip combining marks after NFKD decomposition so Arabic tashkeel / Greek polytonic still match.
  const base = ch.normalize('NFKD').replace(/\p{M}+/gu, '');
  return (base || ch).toLowerCase();
}

interface TimedChar {
  ch: string;
  start: number;
  end: number;
}

function toTimedChars(alignment: CharacterAlignment): TimedChar[] {
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment;
  if (!Array.isArray(characters) || !Array.isArray(starts) || !Array.isArray(ends)) {
    throw new Error('Invalid ElevenLabs alignment: missing character arrays.');
  }
  if (characters.length === 0) {
    throw new Error('Invalid ElevenLabs alignment: empty characters array.');
  }
  if (characters.length !== starts.length || characters.length !== ends.length) {
    throw new Error(
      `Invalid ElevenLabs alignment: length mismatch (characters=${characters.length}, starts=${starts.length}, ends=${ends.length}).`,
    );
  }

  // Expand any multi-code-point strings gracefully while preserving their start/end window.
  const out: TimedChar[] = [];
  for (let i = 0; i < characters.length; i++) {
    const rawStart = Number(starts[i]);
    const rawEnd = Number(ends[i]);
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) {
      throw new Error(`Invalid ElevenLabs alignment: non-finite timestamp at index ${i}.`);
    }
    const start = Math.max(0, rawStart);
    const end = Math.max(start, rawEnd);
    const rawCh: string = characters[i] ?? '';
    const cps: string[] = [...rawCh];
    if (cps.length <= 1) {
      out.push({ ch: rawCh, start, end });
    } else {
      const step = (end - start) / cps.length;
      cps.forEach((cp, k) => {
        out.push({
          ch: cp,
          start: start + step * k,
          end: k === cps.length - 1 ? end : start + step * (k + 1),
        });
      });
    }
  }
  return out;
}

function sliceTiming(bucket: readonly TimedChar[], prevEnd: number): { start: number; end: number } {
  const spoken = bucket.filter((c) => c.ch.length > 0 && !isWhitespace(c.ch));
  const active = spoken.length > 0 ? spoken : bucket;
  if (active.length === 0) {
    const t = roundMs(prevEnd);
    return { start: t, end: t };
  }
  const rawStart = active[0].start;
  let rawEnd = active[active.length - 1].end;
  for (const item of active) {
    if (item.end > rawEnd) rawEnd = item.end;
  }
  const start = roundMs(Math.max(prevEnd, rawStart));
  const end = roundMs(Math.max(start, rawEnd));
  return { start, end };
}

/**
 * Strips an optional leading Eleven v4 `[audio tag]` (and following whitespace/newlines)
 * from character-level alignment tokens. Handles both ElevenLabs response modes:
 * - `alignment` where `[calmly, reverently, unhurried]\n\n` is included in `characters`
 * - `normalized_alignment` where the bracketed tag was already stripped before line 1.
 */
function stripLeadingAudioTag(timed: readonly TimedChar[], audioTag?: string): TimedChar[] {
  const cleanTag = audioTag?.trim();
  if (!cleanTag) return [...timed];

  let startIdx = 0;
  while (startIdx < timed.length && isWhitespace(timed[startIdx].ch)) {
    startIdx++;
  }

  if (startIdx < timed.length && timed[startIdx].ch === '[') {
    const maxLook = Math.min(timed.length, startIdx + Array.from(cleanTag).length + 16);
    let closeIdx = -1;
    for (let i = startIdx + 1; i < maxLook; i++) {
      if (timed[i].ch === ']') {
        closeIdx = i;
        break;
      }
    }
    if (closeIdx !== -1) {
      const candidate = timed
        .slice(startIdx, closeIdx + 1)
        .map((t) => t.ch)
        .join('')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const expected = cleanTag.replace(/\s+/g, ' ').toLowerCase();
      if (candidate === expected) {
        startIdx = closeIdx + 1;
        while (startIdx < timed.length && isWhitespace(timed[startIdx].ch)) {
          startIdx++;
        }
      }
    }
  }

  return timed.slice(startIdx);
}

/**
 * Aligns ordered prayer lines against ElevenLabs character-level timestamps.
 *
 * Handles three real-world ElevenLabs response patterns cleanly (with or without
 * a leading Eleven v4 `[audio tag]` prefix):
 * 1. Newline-delimited buckets (immune to NFC/NFD, Arabic diacritics, or quote normalization inside a line).
 * 2. Exact Unicode code-point span match against `buildRecordingPrompt(lines).text`.
 * 3. Monotonic normalized character matching when ElevenLabs returns normalized text without newline delimiters.
 */
export function alignPrayerLines(
  lines: readonly PrayerSegmentLine[],
  alignment: CharacterAlignment,
  options?: PromptOptions,
): RecordedLineTiming[] {
  // Build spoken spans without the non-spoken `[audioTag]` prefix, and strip any
  // leading `[audioTag]\n\n` from `timed` so both tag-kept and tag-stripped API
  // payloads align identically to line 1..N.
  const { text: promptText, spans } = buildRecordingPrompt(lines, { lineBreak: options?.lineBreak });
  const timed = stripLeadingAudioTag(toTimedChars(alignment), options?.audioTag);

  let buckets: TimedChar[][] | null = null;

  // Strategy 1: Split directly on '\n' line separators (collapsing consecutive '\n\n' pauses).
  const newlineSplit: TimedChar[][] = [[]];
  for (const item of timed) {
    if (item.ch === '\n') {
      if (newlineSplit[newlineSplit.length - 1].length > 0) {
        newlineSplit.push([]);
      }
    } else if (item.ch !== '\r') {
      newlineSplit[newlineSplit.length - 1].push(item);
    }
  }
  if (newlineSplit.length > 1 && newlineSplit[newlineSplit.length - 1].length === 0) {
    newlineSplit.pop();
  }
  if (newlineSplit.length === spans.length && newlineSplit.every((b) => b.length > 0)) {
    buckets = newlineSplit;
  }

  // Strategy 2: Exact Unicode code-point match against promptText.
  if (!buckets) {
    const joined = timed.map((t) => t.ch).join('');
    if (joined === promptText && timed.length >= spans[spans.length - 1].codePointEnd) {
      buckets = spans.map((sp) => timed.slice(sp.codePointStart, sp.codePointEnd));
    }
  }

  // Strategy 3: Sequential normalized character cursor across `timed`.
  if (!buckets) {
    const foldedTimed = timed
      .map((item, idx) => ({ idx, token: foldChar(item.ch) }))
      .filter((x) => x.token !== ' ');

    const matchedBuckets: TimedChar[][] = [];
    let cursor = 0;

    for (let lineIdx = 0; lineIdx < spans.length; lineIdx++) {
      const targetTokens = Array.from(spans[lineIdx].text)
        .map(foldChar)
        .filter((tok) => tok !== ' ');

      if (targetTokens.length === 0 || cursor >= foldedTimed.length) {
        matchedBuckets.push([]);
        continue;
      }

      // Anchor first token within a bounded lookahead so stray normalized symbols don't derail alignment.
      let firstMatch = cursor;
      const maxSearch = Math.min(foldedTimed.length - 1, cursor + 8);
      for (let k = cursor; k <= maxSearch; k++) {
        if (foldedTimed[k].token === targetTokens[0]) {
          firstMatch = k;
          break;
        }
      }

      let pos = firstMatch;
      let lastMatchedPos = firstMatch;
      for (let tIdx = 0; tIdx < targetTokens.length && pos < foldedTimed.length; tIdx++) {
        const want = targetTokens[tIdx];
        const lookLimit = Math.min(foldedTimed.length - 1, pos + 4);
        let found = -1;
        for (let k = pos; k <= lookLimit; k++) {
          if (foldedTimed[k].token === want) {
            found = k;
            break;
          }
        }
        if (found !== -1) {
          lastMatchedPos = found;
          pos = found + 1;
        } else {
          // Character was normalized differently (e.g., expanded number/symbol); advance one position if last line hasn't been reached.
          lastMatchedPos = pos;
          pos += 1;
        }
      }

      const startOrig = foldedTimed[firstMatch].idx;
      const endOrig =
        lineIdx === spans.length - 1
          ? timed.length - 1
          : foldedTimed[Math.min(lastMatchedPos, foldedTimed.length - 1)].idx;

      matchedBuckets.push(timed.slice(startOrig, endOrig + 1));
      cursor = Math.min(foldedTimed.length, lastMatchedPos + 1);
    }

    if (matchedBuckets.some((b) => b.length > 0)) {
      buckets = matchedBuckets;
    }
  }

  if (!buckets) {
    throw new Error('Could not align ElevenLabs character timestamps to prayer segments.');
  }

  const timings: RecordedLineTiming[] = [];
  let prevEnd = 0;
  for (let i = 0; i < spans.length; i++) {
    const { start, end } = sliceTiming(buckets[i], prevEnd);
    timings.push({
      segment: spans[i].segment,
      start,
      end,
    });
    prevEnd = end;
  }

  return timings;
}

/**
 * Returns the active 0-based line index for `currentTime` (in seconds) during
 * recorded audio playback. Keeps the current line highlighted across brief
 * breath pauses between lines so the gold highlight never flickers.
 */
export function findActiveLineIndex(timings: readonly RecordedLineTiming[], currentTime: number): number | null {
  if (timings.length === 0 || !Number.isFinite(currentTime) || currentTime < 0) return null;
  for (let i = timings.length - 1; i >= 0; i--) {
    if (currentTime >= timings[i].start) return i;
  }
  return 0;
}
