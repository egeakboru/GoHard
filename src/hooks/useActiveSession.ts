import { useCallback, useEffect, useState } from 'react';
import type { ActiveSession, PauseInterval, SessionType } from '../types';

const KEY = 'gohard:activeSession';

function read(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSession;
    if (!parsed.startedAt || !parsed.type) return null;
    if (!Array.isArray(parsed.pauses)) parsed.pauses = [];
    return parsed;
  } catch {
    return null;
  }
}

function write(s: ActiveSession): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

// Şimdiye kadar biriken duraklama süresi (ms). Hâlâ duraklatılıyorsa
// içinde bulunulan duraklamayı da `now` referansına göre dahil eder.
function totalPauseMs(pauses: PauseInterval[], now: number): number {
  let sum = 0;
  for (const p of pauses) {
    const end = p.resumedAt ?? now;
    sum += Math.max(0, end - p.pausedAt);
  }
  return sum;
}

function isPausedNow(pauses: PauseInterval[]): boolean {
  const last = pauses[pauses.length - 1];
  return !!last && last.resumedAt === null;
}

export function useActiveSession() {
  const [active, setActive] = useState<ActiveSession | null>(() => read());
  const [now, setNow] = useState<number>(() => Date.now());

  const paused = active ? isPausedNow(active.pauses ?? []) : false;

  useEffect(() => {
    if (!active || paused) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active, paused]);

  // Duraklatma değişince timer'ı tetiklemek için anlık `now` güncellemesi.
  useEffect(() => {
    setNow(Date.now());
  }, [paused, active?.pauses?.length]);

  // Sync across tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setActive(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const start = useCallback((type: SessionType) => {
    const s: ActiveSession = { type, startedAt: Date.now(), pauses: [] };
    write(s);
    setActive(s);
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setActive(null);
  }, []);

  const pause = useCallback(() => {
    setActive((prev) => {
      if (!prev) return prev;
      const pauses = prev.pauses ? [...prev.pauses] : [];
      if (isPausedNow(pauses)) return prev; // zaten duraklatılmış
      pauses.push({ pausedAt: Date.now(), resumedAt: null });
      const next: ActiveSession = { ...prev, pauses };
      write(next);
      return next;
    });
  }, []);

  const resume = useCallback(() => {
    setActive((prev) => {
      if (!prev) return prev;
      const pauses = prev.pauses ? [...prev.pauses] : [];
      const last = pauses[pauses.length - 1];
      if (!last || last.resumedAt !== null) return prev; // duraklatılmış değil
      pauses[pauses.length - 1] = { ...last, resumedAt: Date.now() };
      const next: ActiveSession = { ...prev, pauses };
      write(next);
      return next;
    });
  }, []);

  const pauseMs = active ? totalPauseMs(active.pauses ?? [], now) : 0;
  const elapsedSec = active
    ? Math.max(0, Math.floor((now - active.startedAt - pauseMs) / 1000))
    : 0;

  return { active, elapsedSec, paused, start, clear, pause, resume };
}
