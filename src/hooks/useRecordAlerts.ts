import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useStatsSessions } from './useStatsSessions';
import { computeRecords } from '../lib/records';
import {
  detectBrokenRecords,
  dedupeHighestScope,
  type BrokenRecord,
  type RecordsBaseline,
} from '../lib/recordAlerts';

export interface RecordAlert extends BrokenRecord {
  id: number;
}

// Oturumlar değiştikçe genel (toplam) hafta/ay/tüm zamanlar rekorlarını izler;
// yeni bir rekor kırılınca bildirim üretir. Referans localStorage'da tutulur,
// böylece ilk açılışta veya sayfa yenilemede sahte bildirim çıkmaz.
export function useRecordAlerts() {
  const { user } = useAuth();
  const { sessions, loading } = useStatsSessions();
  const [alerts, setAlerts] = useState<RecordAlert[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    if (!user || loading) return;
    const storageKey = `records:baseline:${user.uid}`;

    let prev: RecordsBaseline | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) prev = JSON.parse(raw) as RecordsBaseline;
    } catch {
      prev = null;
    }

    const summary = computeRecords(sessions);
    const { broken, baseline } = detectBrokenRecords(prev, summary);

    try {
      localStorage.setItem(storageKey, JSON.stringify(baseline));
    } catch {
      /* depolama yoksa sessiz geç */
    }

    // prev yoksa ilk kez kuruluyor → bildirim yok.
    if (prev && broken.length > 0) {
      const newAlerts = dedupeHighestScope(broken).map((b) => ({ ...b, id: ++idRef.current }));
      setAlerts((cur) => [...cur, ...newAlerts]);
    }
  }, [user, sessions, loading]);

  const dismiss = (id: number) => setAlerts((cur) => cur.filter((a) => a.id !== id));

  return { alerts, dismiss };
}
