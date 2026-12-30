import type { PrayerSegmentLine, RecordedLineTiming, RecordingMetadata } from './recording-alignment';

export const HUMAN_AUDIO_DB_NAME = 'pn.human-audio.v1';
export const HUMAN_AUDIO_STORE_NAME = 'recordings';
const HUMAN_AUDIO_DB_VERSION = 1;

export type AudioFileExtension = 'webm' | 'm4a' | 'ogg';

export interface UserVoiceRecording {
  prayerId: string;
  lang: string;
  mimeType: string;
  blob: Blob;
  durationSec: number;
  createdAt: string;
  lines: RecordedLineTiming[];
}

const CANDIDATE_MIME_TYPES: readonly { mimeType: string; ext: AudioFileExtension }[] = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/mp4', ext: 'm4a' },
  { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
];

export function canRecordHumanVoice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    typeof indexedDB !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
  );
}

export function extensionForMimeType(mimeType: string): AudioFileExtension {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('aac') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  return 'webm';
}

export function pickSupportedRecordingMimeType(
  isTypeSupported?: (mime: string) => boolean,
): { mimeType: string; ext: AudioFileExtension } {
  const check =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? (m: string) => MediaRecorder.isTypeSupported(m)
      : undefined);

  if (check) {
    for (const candidate of CANDIDATE_MIME_TYPES) {
      try {
        if (check(candidate.mimeType)) return candidate;
      } catch {
        // Ignore browser quirks on unsupported codec strings.
      }
    }
  }
  return { mimeType: '', ext: 'webm' };
}

const roundMs = (sec: number): number => Math.max(0, Math.round(sec * 1000) / 1000);

/**
 * Converts live user "Tap next line" timestamps into strictly monotonic
 * `{ segment, start, end }` timings across all prayer lines.
 *
 * - Every line explicitly tapped during recording keeps its real human timestamp.
 * - Any remaining untapped lines share the remaining duration proportionally
 *   by character length, so even a zero-tap prayerful reading highlights smoothly.
 */
export function finalizeTapLineTimings(
  lines: readonly PrayerSegmentLine[],
  tapStartsSec: readonly number[],
  totalDurationSec: number,
): RecordedLineTiming[] {
  if (lines.length === 0) {
    throw new Error('Cannot compute human voice timings for zero prayer lines.');
  }

  const n = lines.length;
  const minTotal = n * 0.05;
  const duration = Math.max(minTotal, Number.isFinite(totalDurationSec) ? totalDurationSec : minTotal);

  if (n === 1) {
    return [{ segment: lines[0].segment, start: 0, end: roundMs(duration) }];
  }

  // Sanitize tapped start times: line 0 always anchors at 0s so playback highlights immediately.
  const rawTapped = tapStartsSec
    .slice(0, n)
    .map((t) => (Number.isFinite(t) && t >= 0 ? t : 0));

  const tappedCount = Math.max(1, Math.min(n, rawTapped.length));
  const starts = new Array<number>(n).fill(0);
  starts[0] = 0;

  for (let i = 1; i < tappedCount; i++) {
    const remainingSlots = n - i;
    const maxAllowed = Math.max(starts[i - 1] + 0.02, duration - remainingSlots * 0.04);
    const clamped = Math.min(maxAllowed, Math.max(starts[i - 1] + 0.02, rawTapped[i]));
    starts[i] = clamped;
  }

  // Distribute `[starts[tappedCount - 1], duration]` proportionally across `[tappedCount - 1 .. n - 1]`.
  if (tappedCount < n) {
    const anchorIdx = tappedCount - 1;
    const anchorTime = starts[anchorIdx];
    const spanSec = Math.max((n - anchorIdx) * 0.04, duration - anchorTime);
    const weights = lines
      .slice(anchorIdx)
      .map((l) => Math.max(1, Array.from(l.text.trim()).length));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    let accWeight = 0;
    for (let offset = 0; offset < weights.length - 1; offset++) {
      accWeight += weights[offset];
      const nextIdx = anchorIdx + offset + 1;
      const target = anchorTime + (spanSec * accWeight) / totalWeight;
      starts[nextIdx] = Math.max(starts[nextIdx - 1] + 0.02, target);
    }
  }

  return lines.map((line, i) => {
    const start = roundMs(i === 0 ? 0 : starts[i]);
    const rawEnd = i === n - 1 ? duration : starts[i + 1];
    const end = roundMs(Math.max(start + 0.01, rawEnd));
    return {
      segment: line.segment,
      start,
      end,
    };
  });
}

export function buildUserRecordingMetadata(record: UserVoiceRecording): RecordingMetadata {
  return {
    id: record.prayerId,
    lang: record.lang,
    kind: 'human',
    speaker: 'Community human voice',
    review: 'needs-review',
    generatedAt: record.createdAt,
    lines: record.lines,
  };
}

// Fallback memory store used only when IndexedDB is unavailable (e.g. unit tests or strict private mode).
const memoryStore = new Map<string, UserVoiceRecording>();

export function clearMemoryUserRecordingsForTests(): void {
  memoryStore.clear();
}

function openHumanAudioDb(idb: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = idb.open(HUMAN_AUDIO_DB_NAME, HUMAN_AUDIO_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HUMAN_AUDIO_STORE_NAME)) {
        db.createObjectStore(HUMAN_AUDIO_STORE_NAME, { keyPath: 'prayerId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB for human voice recordings.'));
  });
}

const HAS_HUMAN_AUDIO_FLAG = 'pn.has-human-audio.v1';

function hasSavedAudioFlag(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(HAS_HUMAN_AUDIO_FLAG) === '1';
  } catch {
    return true;
  }
}

function markSavedAudioFlag(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(HAS_HUMAN_AUDIO_FLAG, '1');
  } catch {
    // Ignore storage restrictions.
  }
}

export async function getUserRecording(
  prayerId: string,
  idb?: IDBFactory,
): Promise<UserVoiceRecording | null> {
  const customIdb = idb !== undefined;
  const resolvedIdb = customIdb ? idb : typeof indexedDB !== 'undefined' ? indexedDB : undefined;
  if (!resolvedIdb) {
    return memoryStore.get(prayerId) ?? null;
  }
  // Fast path: avoid opening IndexedDB on cold page load if this device has never saved a recording.
  if (!customIdb && !memoryStore.has(prayerId) && !hasSavedAudioFlag()) {
    return null;
  }
  try {
    const db = await openHumanAudioDb(resolvedIdb);
    return await new Promise<UserVoiceRecording | null>((resolve, reject) => {
      const tx = db.transaction(HUMAN_AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(HUMAN_AUDIO_STORE_NAME).get(prayerId);
      req.onsuccess = () => {
        const val = req.result as UserVoiceRecording | undefined;
        resolve(val && val.blob ? val : null);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed reading human voice recording.'));
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    });
  } catch {
    return memoryStore.get(prayerId) ?? null;
  }
}

export async function saveUserRecording(
  record: UserVoiceRecording,
  idb: IDBFactory | undefined = typeof indexedDB !== 'undefined' ? indexedDB : undefined,
): Promise<void> {
  memoryStore.set(record.prayerId, record);
  markSavedAudioFlag();
  if (!idb) return;
  try {
    const db = await openHumanAudioDb(idb);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HUMAN_AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(HUMAN_AUDIO_STORE_NAME).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        const err = tx.error ?? new Error('Failed saving human voice recording.');
        db.close();
        reject(err);
      };
    });
  } catch {
    // Kept safely in `memoryStore` for the current session if storage quota / private mode rejects IndexedDB.
  }
}

export async function deleteUserRecording(
  prayerId: string,
  idb: IDBFactory | undefined = typeof indexedDB !== 'undefined' ? indexedDB : undefined,
): Promise<void> {
  memoryStore.delete(prayerId);
  if (!idb) return;
  try {
    const db = await openHumanAudioDb(idb);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HUMAN_AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(HUMAN_AUDIO_STORE_NAME).delete(prayerId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        const err = tx.error ?? new Error('Failed deleting human voice recording.');
        db.close();
        reject(err);
      };
    });
  } catch {
    // Already removed from `memoryStore`.
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Downloads both the recorded human voice audio file (`<id>.webm` or `<id>.m4a`)
 * and its synced line-by-line timings file (`<id>.json`) so pastors, choirs,
 * or native speakers can share their recording directly.
 */
export function downloadUserRecordingFiles(record: UserVoiceRecording): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const ext = extensionForMimeType(record.mimeType || record.blob.type || 'audio/webm');
  triggerBlobDownload(record.blob, `${record.prayerId}.${ext}`);

  const metadataJson = JSON.stringify(buildUserRecordingMetadata(record), null, 2) + '\n';
  const jsonBlob = new Blob([metadataJson], { type: 'application/json' });
  window.setTimeout(() => {
    triggerBlobDownload(jsonBlob, `${record.prayerId}.json`);
  }, 160);
}
