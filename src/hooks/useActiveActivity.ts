import { useCallback, useEffect, useState } from 'react';
import type { ActiveActivity, PauseInterval } from '../types';

// Çalışma oturumu kronometresinin (useActiveSession) spor/hobi karşılığı.
// Ayrı anahtar → ders çalışırken aynı anda spor kronometresi de dönebilir.
const KEY = 'gohard:activeActivity';

function read(): ActiveActivity | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveActivity;
    if (!parsed.startedAt || !parsed.activityId) return null;
    if (!Array.isArray(parsed.pauses)) parsed.pauses = [];
    return parsed;
  } catch {
    return null;
  }
}

function write(s: ActiveActivity): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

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

export function useActiveActivity() {
  const [active, setActive] = useState<ActiveActivity | null>(() => read());
  const [now, setNow] = useState<number>(() => Date.now());

  const paused = active ? isPausedNow(active.pauses ?? []) : false;

  useEffect(() => {
    if (!active || paused) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active, paused]);

  useEffect(() => {
    setNow(Date.now());
  }, [paused, active?.pauses?.length]);

  // Sekmeler arası eşitleme.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setActive(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const start = useCallback((activityId: string) => {
    const s: ActiveActivity = { activityId, startedAt: Date.now(), pauses: [] };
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
      if (isPausedNow(pauses)) return prev;
      pauses.push({ pausedAt: Date.now(), resumedAt: null });
      const next: ActiveActivity = { ...prev, pauses };
      write(next);
      return next;
    });
  }, []);

  const resume = useCallback(() => {
    setActive((prev) => {
      if (!prev) return prev;
      const pauses = prev.pauses ? [...prev.pauses] : [];
      const last = pauses[pauses.length - 1];
      if (!last || last.resumedAt !== null) return prev;
      pauses[pauses.length - 1] = { ...last, resumedAt: Date.now() };
      const next: ActiveActivity = { ...prev, pauses };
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
