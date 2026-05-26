import { useCallback, useEffect, useState } from 'react';
import type { ActiveSession, SessionType } from '../types';

const KEY = 'gohard:activeSession';

function read(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSession;
    if (!parsed.startedAt || !parsed.type) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function useActiveSession() {
  const [active, setActive] = useState<ActiveSession | null>(() => read());
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  // Sync across tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setActive(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const start = useCallback((type: SessionType) => {
    const s: ActiveSession = { type, startedAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(s));
    setActive(s);
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setActive(null);
  }, []);

  const elapsedSec = active ? Math.floor((now - active.startedAt) / 1000) : 0;

  return { active, elapsedSec, start, clear };
}
