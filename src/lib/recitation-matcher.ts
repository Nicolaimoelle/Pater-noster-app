import { SEGMENTS, type SegmentId } from '../data/segments';
import { getSpeakingGuideLine } from './pronunciation';

export interface ScribeWordTimestamp {
  text: string;
  start?: number;
  end?: number;
  type?: 'word' | 'spacing' | 'audio_event' | string;
}

export interface SingingCadenceStats {
  /** Total elapsed recording duration in seconds. */
  durationSec: number;
  /** Seconds where voice energy exceeded silence floor. */
  voicedSec: number;
  /** Detected syllable-envelope peaks across voiced audio. */
  syllablePeaks: number;
  /** Distinct breath-separated phrase groups (pauses >= 220ms). */
  phraseGroups: number;
}

export interface RecitationTargetLine {
  segment: SegmentId;
  text: string;
  required?: boolean;
}

export interface LineMatchScore {
  segment: SegmentId;
  required: boolean;
  /** Per-line token match coverage in `[0, 1]`. */
  coverage: number;
  /** True when the petition is sufficiently heard to count as prayed. */
  matched: boolean;
  matchedTokens: number;
  totalTokens: number;
}

export interface RecitationEvaluationInput {
  lines: readonly RecitationTargetLine[];
  langId: string;
  transcript?: string;
  words?: readonly ScribeWordTimestamp[];
  cadence?: SingingCadenceStats;
  /**
   * When true and STT produces little/no text (e.g. singing or chanting in a
   * rare language unsupported by on-device STT), falls back to verifying full-prayer
   * voiced duration and syllable/phrase cadence.
   */
  allowCadenceFallback?: boolean;
}

export interface RecitationEvaluationResult {
  completenessPct: number;
  lineScores: LineMatchScore[];
  spokenLineIds: SegmentId[];
  missingLineIds: SegmentId[];
  isComplete: boolean;
  mode: 'transcript' | 'singing-cadence';
}

const REQUIRED_BY_SEGMENT = new Map<SegmentId, boolean>(SEGMENTS.map((s) => [s.id, s.required]));

const SPECIAL_LETTER_FOLDS: Readonly<Record<string, string>> = {
  ø: 'o',
  Ø: 'o',
  æ: 'ae',
  Æ: 'ae',
  œ: 'oe',
  Œ: 'oe',
  ß: 'ss',
  ð: 'd',
  Ð: 'd',
  þ: 'th',
  Þ: 'th',
  đ: 'd',
  Đ: 'd',
  ł: 'l',
  Ł: 'l',
  ħ: 'h',
  Ħ: 'h',
  ı: 'i',
  İ: 'i',
};

const CJK_CHAR_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const UNSPACED_SEA_RE = /[\p{Script=Thai}\p{Script=Myanmar}]/u;

function katakanaToHiragana(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= 0x30a1 && cp <= 0x30f6 ? String.fromCodePoint(cp - 0x60) : ch;
}

/**
 * Normalizes a string with Unicode `NFKD`, folds special Latin letters (`ø`, `æ`, `ß`, `ð`, `þ`, `ł`, `ħ`),
 * strips combining diacritics/niqqud/tashkeel/tones (`\p{M}+`), and lowercases.
 */
export function normalizeForMatching(raw: string): string {
  let pre = '';
  for (const ch of raw) {
    if (SPECIAL_LETTER_FOLDS[ch] !== undefined) {
      pre += SPECIAL_LETTER_FOLDS[ch];
    } else if (CJK_CHAR_RE.test(ch)) {
      pre += katakanaToHiragana(ch);
    } else {
      pre += ch;
    }
  }
  return pre
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase();
}

/**
 * Tokenizes prayer lines or transcripts into normalized comparable tokens.
 * - Space-delimited scripts split on non-letter/number boundaries.
 * - CJK (`zh`, `ja`) emits individual normalized Han/Kana characters so unspaced
 *   transcripts align cleanly character-by-character.
 * - Unspaced Southeast Asian scripts (`th`, `my`) emit 2-letter base chunks so
 *   unspaced native script aligns regardless of STT spacing.
 */
export function tokenizeForMatching(raw: string, _langId?: string): string[] {
  const norm = normalizeForMatching(raw);
  if (!norm.trim()) return [];

  const tokens: string[] = [];
  let latinOrAlphaBuf = '';
  let seaBuf = '';

  const flushAlpha = () => {
    if (latinOrAlphaBuf) {
      tokens.push(latinOrAlphaBuf);
      latinOrAlphaBuf = '';
    }
  };

  const flushSea = () => {
    if (!seaBuf) return;
    const chars = Array.from(seaBuf);
    for (let i = 0; i < chars.length; i += 2) {
      tokens.push(chars.slice(i, i + 2).join(''));
    }
    seaBuf = '';
  };

  for (const ch of norm) {
    if (ch === 'ー') {
      continue;
    }
    if (CJK_CHAR_RE.test(ch)) {
      flushAlpha();
      flushSea();
      tokens.push(ch);
    } else if (UNSPACED_SEA_RE.test(ch)) {
      flushAlpha();
      if (/\p{L}/u.test(ch)) {
        seaBuf += ch;
      }
    } else if (/[\p{L}\p{N}]/u.test(ch)) {
      flushSea();
      latinOrAlphaBuf += ch;
    } else if (ch === "'" || ch === '’' || ch === 'ʼ' || ch === 'ʻ') {
      // Keep word-internal apostrophes unified inside a word (e.g. "don't", "n'eluigwe" -> split or join?
      // Splitting apostrophe prefixes like `nʼeluigwe` or `d'aujourd'hui` vs `khata’einu`:
      // keep internal apostrophe out so `khata’einu` === `khataeinu`!).
      continue;
    } else {
      flushAlpha();
      flushSea();
    }
  }
  flushAlpha();
  flushSea();

  return tokens;
}

/** Collapse stretched sung vowels/letters (`"aaameeen"` -> `"amen"`). */
function collapseSungRepeats(s: string): string {
  return s.replace(/(.)\1{2,}/gu, '$1').replace(/([aeiouy])\1+/gu, '$1');
}

/** Fold common liturgical Latin/Romance phonetic equivalences (`quotidianum` <-> `cotidianum`, `caelis` <-> `celis`). */
function foldLiturgicalSpelling(s: string): string {
  return s
    .replace(/^qu/g, 'c')
    .replace(/ae/g, 'e')
    .replace(/oe/g, 'e')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/kh/g, 'k');
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const al = Array.from(a);
  const bl = Array.from(b);
  const m = al.length;
  const n = bl.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = al[i - 1] === bl[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Computes fuzzy similarity `[0, 1]` between a target prayer word and a spoken/sung word.
 * Tolerates sung stretched vowels, liturgical spelling variations, and gentle accent shifts.
 */
export function tokenSimilarity(target: string, spoken: string): number {
  if (!target || !spoken) return 0;
  if (target === spoken) return 1;

  const tLen = Array.from(target).length;
  const sLen = Array.from(spoken).length;

  // Single-character tokens (e.g. CJK characters) require exact character match.
  if (tLen === 1 && sLen === 1) return 0;

  const tCollapsed = collapseSungRepeats(target);
  const sCollapsed = collapseSungRepeats(spoken);
  if (tCollapsed === sCollapsed && tCollapsed.length >= 2) return 0.96;

  const tFold = foldLiturgicalSpelling(tCollapsed);
  const sFold = foldLiturgicalSpelling(sCollapsed);
  if (tFold === sFold && tFold.length >= 2) return 0.94;

  const maxLen = Math.max(tLen, sLen);
  if (Math.abs(tLen - sLen) > Math.ceil(maxLen * 0.4)) return 0;

  // Prefix match for longer inflected words (`trespass` vs `trespasses`)
  if (Math.min(tLen, sLen) >= 4 && (target.startsWith(spoken) || spoken.startsWith(target))) {
    return Math.min(tLen, sLen) / maxLen;
  }

  const dist = Math.min(levenshteinDistance(target, spoken), levenshteinDistance(tFold, sFold));
  return Math.max(0, 1 - dist / maxLen);
}

function tokenMatchThreshold(token: string): number {
  const len = Array.from(token).length;
  if (len <= 2) return 0.94;
  if (len === 3) return 0.78;
  return 0.72;
}

/**
 * Matches an ordered list of target line token arrays against a pool of spoken
 * transcript tokens, consuming matched transcript tokens so a word spoken only
 * in line 1 cannot falsely credit later unspoken petitions.
 */
function scoreLinesAgainstPool(
  targetLineTokenSets: readonly (readonly string[])[],
  spokenPool: readonly string[],
): { matchedTokens: number; totalTokens: number; coverage: number }[] {
  const used = new Uint8Array(spokenPool.length);
  let anchor = 0;

  return targetLineTokenSets.map((lineTokens) => {
    const total = lineTokens.length;
    if (total === 0) {
      return { matchedTokens: 0, totalTokens: 0, coverage: 1 };
    }
    if (spokenPool.length === 0) {
      return { matchedTokens: 0, totalTokens: total, coverage: 0 };
    }

    let matchedScoreSum = 0;
    let matchedCount = 0;

    for (const targetTok of lineTokens) {
      const minSim = tokenMatchThreshold(targetTok);
      let bestIdx = -1;
      let bestRank = -1;
      let bestSim = 0;

      for (let j = 0; j < spokenPool.length; j++) {
        if (used[j]) continue;
        const sim = tokenSimilarity(targetTok, spokenPool[j]);
        if (sim < minSim) continue;

        // Slight proximity preference near current forward cursor `anchor`
        const distancePenalty = Math.min(0.08, Math.abs(j - anchor) * 0.002);
        const rank = sim - distancePenalty;
        if (rank > bestRank) {
          bestRank = rank;
          bestSim = sim;
          bestIdx = j;
          if (sim === 1 && j >= anchor && j <= anchor + 4) break;
        }
      }

      // Also check joining two adjacent short spoken tokens (`mi` + `na` == `mina` or vice versa)
      if (bestIdx === -1 && Array.from(targetTok).length >= 4) {
        for (let j = 0; j < spokenPool.length - 1; j++) {
          if (used[j] || used[j + 1]) continue;
          const combined = spokenPool[j] + spokenPool[j + 1];
          const sim = tokenSimilarity(targetTok, combined);
          if (sim >= minSim) {
            used[j] = 1;
            used[j + 1] = 1;
            anchor = j + 2;
            matchedCount += 1;
            matchedScoreSum += Math.min(1, sim);
            bestIdx = -2;
            break;
          }
        }
      }

      if (bestIdx >= 0) {
        used[bestIdx] = 1;
        if (bestIdx >= anchor) {
          anchor = bestIdx + 1;
        }
        matchedCount += 1;
        matchedScoreSum += Math.min(1, bestSim >= 0.85 ? 1 : bestSim);
      }
    }

    const rawCoverage = matchedScoreSum / total;
    const coverage = Math.max(0, Math.min(1, Math.round(rawCoverage * 1000) / 1000));
    return {
      matchedTokens: matchedCount,
      totalTokens: total,
      coverage,
    };
  });
}

/** Estimates expected syllable count for a prayer's lines across scripts. */
export function estimateExpectedSyllables(lines: readonly { text: string }[], langId: string): number {
  let total = 0;
  for (const line of lines) {
    const guide = getSpeakingGuideLine(line.text, langId);
    const latinBasis = normalizeForMatching(guide ?? line.text);
    const vowelGroups = latinBasis.match(/[aeiouy]+/g);
    if (vowelGroups && vowelGroups.length > 0) {
      total += vowelGroups.length;
    } else {
      const chars = Array.from(line.text.replace(/\s+/g, '')).length;
      total += Math.max(1, Math.round(chars * 0.6));
    }
  }
  return Math.max(12, total);
}

/** Derives approximate cadence statistics from ElevenLabs Scribe word timestamps. */
export function deriveCadenceFromWords(words: readonly ScribeWordTimestamp[]): SingingCadenceStats | undefined {
  const valid = words.filter(
    (w) =>
      w &&
      w.type !== 'spacing' &&
      w.type !== 'audio_event' &&
      typeof w.text === 'string' &&
      w.text.trim().length > 0 &&
      Number.isFinite(w.start) &&
      Number.isFinite(w.end),
  );
  if (valid.length === 0) return undefined;

  let voicedSec = 0;
  let phraseGroups = 1;
  let syllablePeaks = 0;
  const firstStart = valid[0].start ?? 0;
  let prevEnd = firstStart;

  for (let i = 0; i < valid.length; i++) {
    const s = Math.max(0, valid[i].start ?? 0);
    const e = Math.max(s, valid[i].end ?? s);
    voicedSec += Math.min(4, e - s);
    if (i > 0 && s - prevEnd >= 0.22) {
      phraseGroups++;
    }
    prevEnd = Math.max(prevEnd, e);

    const norm = normalizeForMatching(valid[i].text);
    const vowels = norm.match(/[aeiouy]+/g);
    syllablePeaks += vowels ? vowels.length : Math.max(1, Array.from(norm).length);
  }

  return {
    durationSec: Math.max(voicedSec, prevEnd - firstStart),
    voicedSec,
    syllablePeaks,
    phraseGroups,
  };
}

function isLineConsideredMatched(coverage: number, totalTokens: number): boolean {
  if (totalTokens <= 1) return coverage >= 0.72;
  if (totalTokens === 2) return coverage >= 0.5;
  return coverage >= 0.55;
}

/**
 * Evaluates full-prayer spoken or sung completeness across 72+ languages,
 * supporting native-script transcripts, phonetic/Latin-script transcripts,
 * and a dignified singing-cadence fallback for rare languages unsupported by STT.
 */
export function evaluateRecitation(input: RecitationEvaluationInput): RecitationEvaluationResult {
  const { lines, langId, allowCadenceFallback = false } = input;
  if (lines.length === 0) {
    return {
      completenessPct: 0,
      lineScores: [],
      spokenLineIds: [],
      missingLineIds: [],
      isComplete: false,
      mode: 'transcript',
    };
  }

  // Build full transcript from `input.transcript` or `input.words`
  const wordsTranscript =
    !input.transcript && input.words
      ? input.words
          .filter((w) => w.type !== 'audio_event')
          .map((w) => w.text)
          .join(' ')
      : '';
  const effectiveTranscript = (input.transcript ?? wordsTranscript).trim();

  // Score against native script tokens
  const spokenNativePool = tokenizeForMatching(effectiveTranscript, langId);
  const nativeTargetSets = lines.map((l) => tokenizeForMatching(l.text, langId));
  const nativeScores = scoreLinesAgainstPool(nativeTargetSets, spokenNativePool);

  // Also score against phonetic speaking-guide tokens (in case STT outputs Latin/transliterated words)
  const guideLines = lines.map((l) => getSpeakingGuideLine(l.text, langId));
  const hasAnyGuide = guideLines.some((g) => g !== null);
  const spokenLatinPool = hasAnyGuide ? tokenizeForMatching(effectiveTranscript, 'en') : [];
  const guideTargetSets = guideLines.map((g, idx) =>
    g ? tokenizeForMatching(g, 'en') : nativeTargetSets[idx],
  );
  const guideScores = hasAnyGuide ? scoreLinesAgainstPool(guideTargetSets, spokenLatinPool) : nativeScores;

  const lineScores: LineMatchScore[] = lines.map((line, idx) => {
    const required = line.required ?? REQUIRED_BY_SEGMENT.get(line.segment) ?? true;
    const nScore = nativeScores[idx];
    const gScore = guideScores[idx];
    const best = gScore.coverage > nScore.coverage ? gScore : nScore;
    const matched = isLineConsideredMatched(best.coverage, best.totalTokens);
    return {
      segment: line.segment,
      required,
      coverage: best.coverage,
      matched,
      matchedTokens: best.matchedTokens,
      totalTokens: best.totalTokens,
    };
  });

  const computeSummary = (scores: LineMatchScore[], mode: 'transcript' | 'singing-cadence'): RecitationEvaluationResult => {
    const requiredScores = scores.filter((s) => s.required);
    const activeRequired = requiredScores.length > 0 ? requiredScores : scores;
    const optionalMatched = scores.filter((s) => !s.required && s.matched);

    // Average across all required petitions (+ any optional petition the speaker chose to pray)
    const denomPool = [...activeRequired, ...optionalMatched];
    const avgCoverage =
      denomPool.reduce((acc, s) => acc + (s.matched ? Math.max(s.coverage, 0.88) : s.coverage), 0) /
      denomPool.length;

    const matchedReqCount = activeRequired.filter((s) => s.matched).length;
    const reqRatio = matchedReqCount / activeRequired.length;
    const completenessPct =
      matchedReqCount === activeRequired.length && avgCoverage >= 0.92
        ? Math.round(avgCoverage * 100)
        : Math.min(100, Math.max(0, Math.round(((avgCoverage * 0.65 + reqRatio * 0.35) * 100))));

    const spokenLineIds = scores.filter((s) => s.matched).map((s) => s.segment);
    const missingLineIds = activeRequired.filter((s) => !s.matched).map((s) => s.segment);
    const isComplete = reqRatio >= 0.8 || completenessPct >= 80;

    return {
      completenessPct,
      lineScores: scores,
      spokenLineIds,
      missingLineIds,
      isComplete,
      mode,
    };
  };

  const transcriptResult = computeSummary(lineScores, 'transcript');

  // Pure singing / chanting cadence fallback when STT yields little/no recognized words
  const effectiveCadence = input.cadence ?? (input.words ? deriveCadenceFromWords(input.words) : undefined);
  if (allowCadenceFallback && transcriptResult.completenessPct < 35 && effectiveCadence) {
    const requiredLines = lines.filter((l) => (l.required ?? REQUIRED_BY_SEGMENT.get(l.segment) ?? true));
    const activeLines = requiredLines.length > 0 ? requiredLines : lines;
    const expectedSyllables = estimateExpectedSyllables(activeLines, langId);
    const expectedVoicedSec = Math.max(7.5, expectedSyllables * 0.135);
    const expectedPhrases = Math.max(3, Math.round(activeLines.length * 0.6));

    const voicedRatio = Math.min(1.05, effectiveCadence.voicedSec / expectedVoicedSec);
    const syllableRatio = Math.min(1.05, effectiveCadence.syllablePeaks / Math.max(10, expectedSyllables * 0.72));
    const phraseRatio = Math.min(1.05, effectiveCadence.phraseGroups / expectedPhrases);

    const cadenceScore = Math.min(1, voicedRatio * 0.45 + syllableRatio * 0.35 + phraseRatio * 0.2);

    if (cadenceScore >= 0.75 && effectiveCadence.voicedSec >= Math.min(7, expectedVoicedSec * 0.68)) {
      const creditedCount = Math.max(
        Math.ceil(lines.length * 0.8),
        Math.min(lines.length, Math.round(cadenceScore * lines.length)),
      );
      const cadenceScores: LineMatchScore[] = lineScores.map((prev, idx) => {
        const credited = idx < creditedCount;
        const cov = credited ? Math.max(prev.coverage, Math.round(cadenceScore * 100) / 100) : prev.coverage;
        return {
          ...prev,
          coverage: cov,
          matched: prev.matched || credited,
        };
      });
      const pct = Math.min(96, Math.max(75, Math.round(cadenceScore * 100)));
      const reqCadence = cadenceScores.filter((s) => s.required);
      const activeReq = reqCadence.length > 0 ? reqCadence : cadenceScores;
      return {
        completenessPct: pct,
        lineScores: cadenceScores,
        spokenLineIds: cadenceScores.filter((s) => s.matched).map((s) => s.segment),
        missingLineIds: activeReq.filter((s) => !s.matched).map((s) => s.segment),
        isComplete: pct >= 75,
        mode: 'singing-cadence',
      };
    }
  }

  return transcriptResult;
}
