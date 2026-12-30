import { useCallback, useEffect, useState } from 'react';
import { getCountry, NATION_LANGUAGES } from '../data/nations';
import { getPrayer } from '../data/prayers';

export const LEARNING_STORAGE_KEY = 'pn.learn.v1';
const LEARNING_SYNC_EVENT = 'pn:learn';

export type LearningTaskId = 'echo' | 'recall' | 'speak';

export interface PrayerLearningProgress {
  echoed: boolean;
  recalled: boolean;
  spokenFull: boolean;
  bestPct: number;
  completedAt?: string;
}

export type LearningStore = Readonly<Record<string, PrayerLearningProgress>>;

export const EMPTY_PRAYER_PROGRESS: PrayerLearningProgress = Object.freeze({
  echoed: false,
  recalled: false,
  spokenFull: false,
  bestPct: 0,
});

export const EMPTY_LEARNING_STORE: LearningStore = Object.freeze({});

export function parseLearningStore(raw: string | null): LearningStore {
  if (!raw) return EMPTY_LEARNING_STORE;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return EMPTY_LEARNING_STORE;
    }
    const store: Record<string, PrayerLearningProgress> = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!id || !/^[a-zA-Z0-9-]{2,16}$/.test(id) || !entry || typeof entry !== 'object') continue;
      const rec = entry as Partial<PrayerLearningProgress>;
      const echoed = Boolean(rec.echoed);
      const recalled = Boolean(rec.recalled);
      const spokenFull = Boolean(rec.spokenFull);
      const rawPct = Number(rec.bestPct);
      const bestPct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, Math.round(rawPct))) : 0;
      const completedAt =
        typeof rec.completedAt === 'string' && rec.completedAt.length <= 40 ? rec.completedAt : undefined;

      if (echoed || recalled || spokenFull || bestPct > 0 || completedAt) {
        store[id] = {
          echoed,
          recalled,
          spokenFull,
          bestPct,
          ...(completedAt ? { completedAt } : {}),
        };
      }
    }
    return store;
  } catch {
    return EMPTY_LEARNING_STORE;
  }
}

export function getPrayerProgress(store: LearningStore, prayerId: string): PrayerLearningProgress {
  return store[prayerId] ?? EMPTY_PRAYER_PROGRESS;
}

export function completedTasksForPrayer(progress: PrayerLearningProgress): number {
  return (progress.echoed ? 1 : 0) + (progress.recalled ? 1 : 0) + (progress.spokenFull ? 1 : 0);
}

export function nextTaskForPrayer(progress: PrayerLearningProgress): LearningTaskId | 'done' {
  if (!progress.echoed) return 'echo';
  if (!progress.recalled) return 'recall';
  if (!progress.spokenFull) return 'speak';
  return 'done';
}

function withCompletionTimestamp(
  next: PrayerLearningProgress,
  prev: PrayerLearningProgress,
  nowIso: string,
): PrayerLearningProgress {
  if (prev.completedAt) {
    return { ...next, completedAt: prev.completedAt };
  }
  if (next.echoed && next.recalled && next.spokenFull) {
    return { ...next, completedAt: nowIso };
  }
  return next;
}

export function markEchoComplete(
  store: LearningStore,
  prayerId: string,
  nowIso = new Date().toISOString(),
): LearningStore {
  const prev = getPrayerProgress(store, prayerId);
  const next = withCompletionTimestamp({ ...prev, echoed: true }, prev, nowIso);
  return { ...store, [prayerId]: next };
}

export function markRecallComplete(
  store: LearningStore,
  prayerId: string,
  nowIso = new Date().toISOString(),
): LearningStore {
  const prev = getPrayerProgress(store, prayerId);
  const next = withCompletionTimestamp({ ...prev, recalled: true }, prev, nowIso);
  return { ...store, [prayerId]: next };
}

export function recordRecitationAttempt(
  store: LearningStore,
  prayerId: string,
  completenessPct: number,
  isComplete: boolean,
  nowIso = new Date().toISOString(),
): LearningStore {
  const prev = getPrayerProgress(store, prayerId);
  const clampedPct = Number.isFinite(completenessPct) ? Math.max(0, Math.min(100, Math.round(completenessPct))) : 0;
  const spokenFull = prev.spokenFull || isComplete;
  const bestPct = Math.max(prev.bestPct, clampedPct);
  const draft: PrayerLearningProgress = {
    ...prev,
    spokenFull,
    bestPct,
    ...(spokenFull && !prev.completedAt ? { completedAt: nowIso } : {}),
  };
  const next = withCompletionTimestamp(draft, prev, nowIso);
  return { ...store, [prayerId]: next };
}

export interface LearningSummary {
  startedLanguages: number;
  completedTasks: number;
  completedLanguages: number;
}

export function summarizeLearningProgress(store: LearningStore): LearningSummary {
  let startedLanguages = 0;
  let completedTasks = 0;
  let completedLanguages = 0;

  for (const prog of Object.values(store)) {
    const tasks = completedTasksForPrayer(prog);
    if (tasks > 0 || prog.bestPct > 0) {
      startedLanguages++;
    }
    completedTasks += tasks;
    if (tasks === 3) {
      completedLanguages++;
    }
  }

  return { startedLanguages, completedTasks, completedLanguages };
}

// ---------------------------------------------------------------------------
// Memory Veil Tokenizer (Task 2: veils every second content word cleanly)
// ---------------------------------------------------------------------------

export interface MemoryVeilToken {
  id: string;
  text: string;
  isWord: boolean;
  veiledByDefault: boolean;
}

const UNSPACED_SCRIPT_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Myanmar}]/u;

function splitGraphemeSafeClusters(run: string): string[] {
  const matches = run.match(/\P{M}\p{M}*/gu);
  return matches ?? Array.from(run);
}

/**
 * Splits a prayer line into alternating content words and punctuation/whitespace
 * tokens, veiling every second content word (`Our _____, who ___ in _____,`).
 * Handles unspaced CJK / Thai / Burmese scripts by grouping 2-cluster word units.
 */
export function buildMemoryVeilTokens(lineText: string, lineKey = 'line'): MemoryVeilToken[] {
  // Match runs of letters/marks/numbers/internal-apostrophes vs punctuation/spaces
  const rawParts = lineText.match(/[\p{L}\p{M}\p{N}’'ʼʻ]+|[^\p{L}\p{M}\p{N}’'ʼʻ]+/gu) ?? [];
  const pieces: { text: string; isWord: boolean }[] = [];

  for (const part of rawParts) {
    if (!/[\p{L}\p{N}]/u.test(part)) {
      pieces.push({ text: part, isWord: false });
      continue;
    }

    if (UNSPACED_SCRIPT_RE.test(part)) {
      const clusters = splitGraphemeSafeClusters(part);
      if (clusters.length >= 4) {
        for (let i = 0; i < clusters.length; i += 2) {
          pieces.push({ text: clusters.slice(i, i + 2).join(''), isWord: true });
        }
        continue;
      }
    }

    pieces.push({ text: part, isWord: true });
  }

  const totalWords = pieces.filter((p) => p.isWord).length;
  let wordIdx = 0;

  return pieces.map((piece, idx) => {
    if (!piece.isWord) {
      return {
        id: `${lineKey}-${idx}`,
        text: piece.text,
        isWord: false,
        veiledByDefault: false,
      };
    }
    const currentWordIdx = wordIdx++;
    // Veil every second word (indices 1, 3, 5...); for a single-word line ("Amen."), veil that word.
    const veiledByDefault = totalWords === 1 ? true : currentWordIdx % 2 === 1;
    return {
      id: `${lineKey}-w${currentWordIdx}`,
      text: piece.text,
      isWord: true,
      veiledByDefault,
    };
  });
}

// ---------------------------------------------------------------------------
// Multi-Language Small Tasks ("Learn in More Languages" Pathways)
// ---------------------------------------------------------------------------

export interface PathwayStep {
  countryA2: string;
  countryName: string;
  prayerId: string;
  lang: string;
  endonym: string;
  englishName: string;
  progress: PrayerLearningProgress;
  completedCount: number;
  nextTask: LearningTaskId | 'done';
  nextTaskLabel: string;
}

export interface LearningPathway {
  id: 'home-neighbours' | 'sacred-roots' | 'world-church';
  title: string;
  subtitle: string;
  steps: PathwayStep[];
}

const NEIGHBOUR_PRESETS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  DK: [['DK', 'da'], ['DE', 'de'], ['SE', 'sv'], ['GB', 'en']],
  FO: [['FO', 'da'], ['IS', 'is'], ['NO', 'nb'], ['GB', 'en']],
  GL: [['GL', 'da'], ['IS', 'is'], ['CA', 'en'], ['DK', 'da']],
  SE: [['SE', 'sv'], ['NO', 'nb'], ['DK', 'da'], ['GB', 'en']],
  NO: [['NO', 'nb'], ['SE', 'sv'], ['DK', 'da'], ['GB', 'en']],
  FI: [['FI', 'fi'], ['SE', 'sv'], ['EE', 'et'], ['GB', 'en']],
  IS: [['IS', 'is'], ['DK', 'da'], ['NO', 'nb'], ['GB', 'en']],
  DE: [['DE', 'de'], ['FR', 'fr'], ['NL', 'nl'], ['GB', 'en']],
  AT: [['AT', 'de'], ['IT', 'it'], ['HU', 'hu'], ['GB', 'en']],
  CH: [['CH', 'de'], ['FR', 'fr'], ['IT', 'it'], ['GB', 'en']],
  NL: [['NL', 'nl'], ['DE', 'de'], ['FR', 'fr'], ['GB', 'en']],
  BE: [['BE', 'nl'], ['FR', 'fr'], ['DE', 'de'], ['GB', 'en']],
  FR: [['FR', 'fr'], ['ES', 'es-ES'], ['IT', 'it'], ['GB', 'en']],
  GB: [['GB', 'en'], ['FR', 'fr'], ['DE', 'de'], ['DK', 'da']],
  IE: [['IE', 'en'], ['FR', 'fr'], ['ES', 'es-ES'], ['VA', 'la']],
  US: [['US', 'en'], ['MX', 'es-419'], ['CA', 'fr'], ['BR', 'pt']],
  CA: [['CA', 'en'], ['FR', 'fr'], ['MX', 'es-419'], ['GB', 'en']],
  ES: [['ES', 'es-ES'], ['PT', 'pt'], ['FR', 'fr'], ['IT', 'it']],
  PT: [['PT', 'pt'], ['ES', 'es-ES'], ['FR', 'fr'], ['BR', 'pt']],
  IT: [['IT', 'it'], ['VA', 'la'], ['FR', 'fr'], ['ES', 'es-ES']],
  PL: [['PL', 'pl'], ['CZ', 'cs'], ['DE', 'de'], ['UA', 'uk']],
};

const DEFAULT_HOME_STEPS: ReadonlyArray<readonly [string, string]> = [
  ['DK', 'da'],
  ['DE', 'de'],
  ['SE', 'sv'],
  ['GB', 'en'],
];

const SACRED_ROOTS_STEPS: ReadonlyArray<readonly [string, string]> = [
  ['GR', 'el'],
  ['VA', 'la'],
  ['IL', 'he'],
];

const WORLD_CHURCH_STEPS: ReadonlyArray<readonly [string, string]> = [
  ['KE', 'sw'],
  ['MX', 'es-419'],
  ['BR', 'pt'],
  ['PH', 'tl'],
  ['ET', 'am'],
  ['KR', 'ko'],
];

function labelForNextTask(task: LearningTaskId | 'done'): string {
  switch (task) {
    case 'echo':
      return '1. Slow echo';
    case 'recall':
      return '2. Memory veil';
    case 'speak':
      return '3. Speak or sing';
    case 'done':
      return 'Learned · Pray again';
  }
}

function resolveHomeSteps(homeCountryA2?: string): ReadonlyArray<readonly [string, string]> {
  const upper = homeCountryA2?.toUpperCase();
  if (!upper) return DEFAULT_HOME_STEPS;
  if (NEIGHBOUR_PRESETS[upper]) return NEIGHBOUR_PRESETS[upper];

  const ownLangs = NATION_LANGUAGES[upper];
  if (!ownLangs || ownLangs.length === 0 || !getCountry(upper)) {
    return DEFAULT_HOME_STEPS;
  }

  const primaryPrayerId = ownLangs[0];
  const combined: [string, string][] = [[upper, primaryPrayerId]];
  for (const [a2, pid] of DEFAULT_HOME_STEPS) {
    if (combined.length >= 4) break;
    if (combined.some(([existingA2, existingPid]) => existingA2 === a2 || existingPid === pid)) continue;
    combined.push([a2, pid]);
  }
  return combined;
}

function buildSteps(
  pairs: ReadonlyArray<readonly [string, string]>,
  store: LearningStore,
): PathwayStep[] {
  return pairs.map(([a2, prayerId]) => {
    const country = getCountry(a2);
    const prayer = getPrayer(prayerId);
    const progress = getPrayerProgress(store, prayer.id);
    const completedCount = completedTasksForPrayer(progress);
    const nextTask = nextTaskForPrayer(progress);
    return {
      countryA2: a2,
      countryName: country?.name ?? a2,
      prayerId: prayer.id,
      lang: prayer.lang,
      endonym: prayer.endonym,
      englishName: prayer.english,
      progress,
      completedCount,
      nextTask,
      nextTaskLabel: labelForNextTask(nextTask),
    };
  });
}

export function buildLearningPathways(store: LearningStore, homeCountryA2?: string): LearningPathway[] {
  return [
    {
      id: 'home-neighbours',
      title: 'Home & Neighbours',
      subtitle: 'Begin near home, then pray with neighbouring nations',
      steps: buildSteps(resolveHomeSteps(homeCountryA2), store),
    },
    {
      id: 'sacred-roots',
      title: 'Sacred Roots',
      subtitle: 'Gospel Greek, the Latin Pater Noster, and vocalized Hebrew',
      steps: buildSteps(SACRED_ROOTS_STEPS, store),
    },
    {
      id: 'world-church',
      title: 'World Church Voices',
      subtitle: 'Two-minute steps across Africa, the Americas, and Asia',
      steps: buildSteps(WORLD_CHURCH_STEPS, store),
    },
  ];
}

// ---------------------------------------------------------------------------
// React Hook (syncs safely across tabs & components, handles private browsing)
// ---------------------------------------------------------------------------

function readStoreFromStorage(): LearningStore {
  try {
    if (typeof localStorage === 'undefined') return EMPTY_LEARNING_STORE;
    return parseLearningStore(localStorage.getItem(LEARNING_STORAGE_KEY));
  } catch {
    return EMPTY_LEARNING_STORE;
  }
}

function writeStoreToStorage(next: LearningStore): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Private browsing or full storage: keep state in memory for this session.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LEARNING_SYNC_EVENT));
  }
}

export function useLearningJourney() {
  const [store, setStore] = useState<LearningStore>(readStoreFromStorage);

  useEffect(() => {
    setStore(readStoreFromStorage());
    const sync = () => setStore(readStoreFromStorage());
    window.addEventListener('storage', sync);
    window.addEventListener(LEARNING_SYNC_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(LEARNING_SYNC_EVENT, sync);
    };
  }, []);

  const completeEcho = useCallback((prayerId: string) => {
    setStore((cur) => {
      const base = Object.keys(cur).length > 0 ? cur : readStoreFromStorage();
      const next = markEchoComplete(base, prayerId);
      writeStoreToStorage(next);
      return next;
    });
  }, []);

  const completeRecall = useCallback((prayerId: string) => {
    setStore((cur) => {
      const base = Object.keys(cur).length > 0 ? cur : readStoreFromStorage();
      const next = markRecallComplete(base, prayerId);
      writeStoreToStorage(next);
      return next;
    });
  }, []);

  const saveRecitationResult = useCallback((prayerId: string, completenessPct: number, isComplete: boolean) => {
    setStore((cur) => {
      const base = Object.keys(cur).length > 0 ? cur : readStoreFromStorage();
      const next = recordRecitationAttempt(base, prayerId, completenessPct, isComplete);
      writeStoreToStorage(next);
      return next;
    });
  }, []);

  return {
    store,
    completeEcho,
    completeRecall,
    saveRecitationResult,
  };
}
