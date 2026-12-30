import { useCallback, useEffect, useState } from 'react';

/** Prayer counts kept only on this device. */
export interface Counts {
  total: number;
  byNation: Record<string, number>;
}

const KEY = 'pn.counts.v1';
const EVENT = 'pn:counts';
export const EMPTY: Counts = { total: 0, byNation: {} };

export function parseCounts(raw: string | null): Counts {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<Counts>;
    const byNation: Record<string, number> = {};
    if (v.byNation && typeof v.byNation === 'object') {
      for (const [k, n] of Object.entries(v.byNation)) {
        if (/^[A-Z]{2}$/.test(k) && Number.isFinite(n) && n > 0) byNation[k] = Math.floor(n);
      }
    }
    const sum = Object.values(byNation).reduce((a, b) => a + b, 0);
    const total = Number.isFinite(v.total) && (v.total as number) >= sum ? Math.floor(v.total as number) : sum;
    return { total, byNation };
  } catch {
    return EMPTY;
  }
}

export function addPrayer(c: Counts, a2: string): Counts {
  return { total: c.total + 1, byNation: { ...c.byNation, [a2]: (c.byNation[a2] ?? 0) + 1 } };
}

function read(): Counts {
  try {
    return parseCounts(localStorage.getItem(KEY));
  } catch {
    return EMPTY;
  }
}

export function useCounts() {
  const [counts, setCounts] = useState<Counts>(EMPTY);

  useEffect(() => {
    setCounts(read());
    const sync = () => setCounts(read());
    window.addEventListener('storage', sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const pray = useCallback((a2: string) => {
    const next = addPrayer(read(), a2);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode or full storage: still show the count for this visit.
    }
    setCounts(next);
    window.dispatchEvent(new Event(EVENT));
    return next;
  }, []);

  return { counts, pray };
}

/** "1st", "2nd", "3rd", "4th", "11th", "21st"… */
export function ordinal(n: number): string {
  const s = n % 100;
  if (s >= 11 && s <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}
