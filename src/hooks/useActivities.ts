import { useEffect, useState } from 'react';
import { onSnapshot, orderBy, query } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { userCol } from '../lib/db';
import type { Activity } from '../types';

/** Aktivite tanımları (ada göre). Arşivlenmişler de gelir; filtre sayfada. */
export function useActivities() {
  const { user } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setActivities([]);
      setLoading(false);
      return;
    }
    const q = query(userCol(user.uid, 'activities'), orderBy('name'));
    const unsub = onSnapshot(q, (snap) => {
      setActivities(
        snap.docs.map((d) => {
          const data = d.data() as Omit<Activity, 'id'>;
          return { id: d.id, ...data, metrics: data.metrics ?? [] };
        }),
      );
      setLoading(false);
    });
    return unsub;
  }, [user]);

  return { activities, loading };
}
