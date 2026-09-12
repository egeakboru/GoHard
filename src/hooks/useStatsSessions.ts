import { useMemo } from 'react';
import { useExams } from './useExams';
import { useSessions } from './useSessions';
import { examToSession } from '../lib/exams';
import type { Session } from '../types';

/**
 * İstatistik ve rekorların gördüğü kayıtlar: çalışma oturumları + senkronlu
 * denemeler ("Deneme" dilimi). Deneme tek yerde (exams) tutulur; Deneme
 * sayfasında sonuç girilince ya da deneme silinince buraya kendiliğinden yansır.
 */
export function useStatsSessions() {
  const { sessions, loading: loadingSessions } = useSessions();
  const { exams, loading: loadingExams } = useExams();

  const merged = useMemo(() => {
    const fromExams = exams.map(examToSession).filter((s): s is Session => s !== null);
    if (fromExams.length === 0) return sessions;
    return [...sessions, ...fromExams].sort(
      (a, b) => b.startedAt.toMillis() - a.startedAt.toMillis(),
    );
  }, [sessions, exams]);

  return { sessions: merged, loading: loadingSessions || loadingExams };
}
