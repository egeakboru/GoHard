import { useCallback, useEffect, useRef, useState } from 'react';
import { commitCardio } from '../lib/workout';
import type { ActiveWorkout, SessionEntry } from '../types';

const KEY = 'gohard:activeWorkout';
// Aynı sekmede birden çok bileşen (Spor sayfası, NavBar) aynı taslağı izler.
// `storage` olayı yalnızca DİĞER sekmelerde tetiklendiği için kendi olayımızı da yayıyoruz.
const EVENT = 'gohard:activeWorkout';

function readRaw(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): ActiveWorkout | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as ActiveWorkout;
    if (!p.startedAt || !Array.isArray(p.entries)) return null;
    return p;
  } catch {
    return null;
  }
}

function persist(next: ActiveWorkout | null): void {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama yoksa taslak yalnızca bellekte yaşar */
  }
  window.dispatchEvent(new Event(EVENT));
}

export interface StartWorkoutInput {
  name: string;
  templateId?: string;
  planId?: string;
  entries: SessionEntry[];
}

/**
 * Canlı antrenman taslağı. Her değişiklik anında localStorage'a yazılır:
 * salonda sayfa yenilense ya da telefon kilitlense de girilen setler durur.
 *
 * Güncellemeler state updater içinde değil ref üzerinden yapılır — updater'da
 * olay yaymak, render sırasında başka bileşeni (NavBar) güncellemek demekti.
 */
export function useActiveWorkout() {
  const [active, setActive] = useState<ActiveWorkout | null>(() => parse(readRaw()));
  const ref = useRef<ActiveWorkout | null>(active);

  useEffect(() => {
    const sync = () => {
      const raw = readRaw();
      // Kendi yazdığımız değer geri geldiyse yeniden render etme.
      if (JSON.stringify(ref.current) === (raw ?? 'null')) return;
      const next = parse(raw);
      ref.current = next;
      setActive(next);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const commit = useCallback((next: ActiveWorkout | null) => {
    ref.current = next;
    setActive(next);
    persist(next);
  }, []);

  const start = useCallback(
    (input: StartWorkoutInput) => {
      commit({ ...input, startedAt: Date.now(), cardio: null });
    },
    [commit],
  );

  const setEntries = useCallback(
    (entries: SessionEntry[]) => {
      if (!ref.current) return;
      commit({ ...ref.current, entries });
    },
    [commit],
  );

  /** Kardiyo kronometresi: çalışıyorsa durdur, değilse (öncekini kapatıp) başlat. */
  const toggleCardio = useCallback(
    (key: string) => {
      const cur = ref.current;
      if (!cur) return;
      const wasRunning = cur.cardio?.key === key;
      const committed = commitCardio(cur);
      commit(wasRunning ? committed : { ...committed, cardio: { key, startedAt: Date.now() } });
    },
    [commit],
  );

  /** Bitirirken: çalışan kardiyoyu kapatır ve son hâli döner. */
  const finalize = useCallback((): ActiveWorkout | null => {
    const cur = ref.current;
    if (!cur) return null;
    const next = commitCardio(cur);
    commit(next);
    return next;
  }, [commit]);

  const clear = useCallback(() => commit(null), [commit]);

  return { active, start, setEntries, toggleCardio, finalize, clear };
}
