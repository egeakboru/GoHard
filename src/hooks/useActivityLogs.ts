import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { ActivityLog } from '../types';

/** Spor & hobi kayıtları, yeniden eskiye. */
export function useActivityLogs() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLogs([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'activityLogs'), orderBy('startedAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setLogs(
        snap.docs.map((d) => {
          const data = d.data() as Omit<ActivityLog, 'id'>;
          return { id: d.id, ...data, values: data.values ?? {} };
        }),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { logs, loading };
}
