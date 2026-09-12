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

// `clock` anına kadar biriken duraklama süresi (ms). Hâlâ duraklatılıyorsa
// içinde bulunulan duraklamayı da dahil eder.
function totalPauseMs(pauses: PauseInterval[], clock: number): number {
  let sum = 0;
  for (const p of pauses) {
    const start = Math.min(p.pausedAt, clock);
    const end = Math.min(p.resumedAt ?? clock, clock);
    sum += Math.max(0, end - start);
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
  // Bitiş saati geldiyse sayaç durur; süre o anda sabitlenir.
  const ended = !!active?.endsAt && now >= active.endsAt;

  useEffect(() => {
    // Duraklatılmış oturum saymaz; yine de bitiş saati varsa onun gelişi yakalanmalı.
    if (!active || ended || (paused && !active.endsAt)) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active, paused, ended]);

  // Duraklatma, başlangıç ya da bitiş anı değişince timer'ı tetiklemek için anlık `now` güncellemesi.
  useEffect(() => {
    setNow(Date.now());
  }, [paused, active?.pauses?.length, active?.startedAt, active?.endsAt]);

  // Sync across tabs.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setActive(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /**
   * `startedAt` verilmezse hemen başlar. Geçmiş bir an verilirse sayaç oradan
   * itibaren sayar; ileri bir an verilirse o ana kadar bekler (geri sayım).
   * `endsAt` verilirse o an gelince sayaç kendiliğinden durur.
   */
  const start = useCallback(
    (type: SessionType, startedAt: number = Date.now(), endsAt?: number) => {
      const s: ActiveSession = { type, startedAt, pauses: [] };
      if (endsAt && endsAt > startedAt) s.endsAt = endsAt;
      write(s);
      setActive(s);
    },
    [],
  );

  // İleri saate kurulmuş oturumu beklemeden başlatır.
  const startNow = useCallback(() => {
    setActive((prev) => {
      if (!prev || prev.startedAt <= Date.now()) return prev;
      const next: ActiveSession = { ...prev, startedAt: Date.now() };
      write(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(KEY);
    setActive(null);
  }, []);

  const pause = useCallback(() => {
    setActive((prev) => {
      if (!prev) return prev;
      const t = Date.now();
      // Henüz başlamamış ya da süresi dolmuş oturum duraklatılamaz.
      if (prev.startedAt > t || (prev.endsAt && t >= prev.endsAt)) return prev;
      const pauses = prev.pauses ? [...prev.pauses] : [];
      if (isPausedNow(pauses)) return prev; // zaten duraklatılmış
      pauses.push({ pausedAt: t, resumedAt: null });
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

  const clock = active?.endsAt ? Math.min(now, active.endsAt) : now;
  // Başlamasına kalan saniye; 0 ise oturum başlamış demektir.
  const pendingSec =
    active && now < active.startedAt ? Math.ceil((active.startedAt - now) / 1000) : 0;
  const pauseMs = active ? totalPauseMs(active.pauses ?? [], clock) : 0;
  const elapsedSec = active
    ? Math.max(0, Math.floor((clock - active.startedAt - pauseMs) / 1000))
    : 0;

  return { active, elapsedSec, paused, pendingSec, ended, start, startNow, clear, pause, resume };
}
